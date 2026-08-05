/** Bestiary knowledge — permanent per EnemyType unlocks from mage Inspect.
 *  Spec: GDD §5 Inspect (2026-08-05). */
import { ENEMIES, type EnemyDef, type EnemyType } from './enemies';
import { DTYPE_LABEL, type DamageType, type Resists } from '../combat/damage';
import { formatDice } from '../combat/dice';

/** Unlockable rows (name + HP are always visible). */
export type BestiaryField = 'defense' | 'damage' | 'dodge' | 'resists' | 'trait';

export const BESTIARY_FIELDS: BestiaryField[] = [
  'defense',
  'damage',
  'dodge',
  'resists',
  'trait',
];

export type BestiaryKnowledge = Partial<Record<EnemyType, BestiaryField[]>>;

export function unlockedFields(
  knowledge: BestiaryKnowledge,
  type: EnemyType,
): BestiaryField[] {
  return knowledge[type] ?? [];
}

export function isFieldUnlocked(
  knowledge: BestiaryKnowledge,
  type: EnemyType,
  field: BestiaryField,
): boolean {
  return unlockedFields(knowledge, type).includes(field);
}

export function isTypeFullyKnown(
  knowledge: BestiaryKnowledge,
  type: EnemyType,
): boolean {
  const have = new Set(unlockedFields(knowledge, type));
  return BESTIARY_FIELDS.every((f) => have.has(f));
}

export function lockedFields(
  knowledge: BestiaryKnowledge,
  type: EnemyType,
): BestiaryField[] {
  const have = new Set(unlockedFields(knowledge, type));
  return BESTIARY_FIELDS.filter((f) => !have.has(f));
}

/** Any living enemy type in the list still has unknown rows. */
export function canInspectAny(
  knowledge: BestiaryKnowledge,
  types: EnemyType[],
): boolean {
  return types.some((t) => !isTypeFullyKnown(knowledge, t));
}

export function pickRandomLockedField(
  knowledge: BestiaryKnowledge,
  type: EnemyType,
  rng: () => number = Math.random,
): BestiaryField | null {
  const locked = lockedFields(knowledge, type);
  if (locked.length === 0) return null;
  return locked[Math.floor(rng() * locked.length)]!;
}

export function withUnlockedField(
  knowledge: BestiaryKnowledge,
  type: EnemyType,
  field: BestiaryField,
): BestiaryKnowledge {
  const prev = unlockedFields(knowledge, type);
  if (prev.includes(field)) return knowledge;
  return { ...knowledge, [type]: [...prev, field] };
}

function resistWord(pct: number): string {
  if (pct >= 100) return 'иммун';
  if (pct >= 75) return 'сильн. сопр.';
  if (pct > 0) return 'сопр.';
  if (pct <= -50) return 'уязвим';
  if (pct < 0) return 'слаб';
  return 'норма';
}

export function formatResistLine(resists: Resists | undefined): string {
  if (!resists) return 'Обычные';
  const parts: string[] = [];
  for (const [k, v] of Object.entries(resists) as [DamageType, number][]) {
    if (v == null || v === 0) continue;
    parts.push(`${DTYPE_LABEL[k]}: ${resistWord(v)}`);
  }
  return parts.length > 0 ? parts.join(' · ') : 'Обычные';
}

/** Dodge threshold attackers must beat (mirrors combat engine HIT_BASE + DEX/2). */
const HIT_BASE = 7;

export function formatDodgeLine(dex: number): string {
  const dodge = HIT_BASE + Math.floor(dex / 2);
  if (dex >= 16) return `${dodge} · проворный`;
  if (dex <= 8) return `${dodge} · неповоротливый`;
  return `${dodge} · обычный`;
}

export function formatDamageLine(def: EnemyDef): string {
  const dtype = def.meleeType ?? 'physical';
  return `${formatDice(def.damage)} · ${DTYPE_LABEL[dtype]}`;
}

/** One signature trait for the "Особенность" row. */
export function formatTraitLine(def: EnemyDef): string {
  if (def.shell) {
    return `Панцирь (ломается: ${DTYPE_LABEL[def.shell.breakType]})`;
  }
  if (def.regeneration) {
    return `Регенерация (${def.regeneration.amount}/ход)`;
  }
  if (def.lifesteal && def.lifesteal > 0) {
    return `Вампиризм (${Math.round(def.lifesteal * 100)}%)`;
  }
  if (def.manaTax && def.manaTax > 0) {
    return `Налог маны (+${def.manaTax})`;
  }
  if (def.corrosion) {
    return 'Коррозия брони';
  }
  if (def.split) {
    return 'Деление';
  }
  if (def.backRank) {
    return 'Задний ряд';
  }
  const special = def.actions?.find((a) => a.kind !== 'swing');
  if (special?.telegraph) {
    return special.telegraph;
  }
  if (special) {
    return TRAIT_ACTION_LABEL[special.kind] ?? 'Особая атака';
  }
  return 'Нет особых';
}

const TRAIT_ACTION_LABEL: Record<string, string> = {
  stun: 'Оглушение',
  summon: 'Призыв',
  steal: 'Кража',
  venom: 'Яд',
  guard: 'Стойка',
  'heavy-strike': 'Тяжёлый удар',
  charge: 'Натиск',
  curse: 'Проклятие',
  storm: 'Буря',
  fear: 'Ужас',
  'blood-bite': 'Кровавый укус',
};

/** Short hover body for the unlocked trait row. */
export function formatTraitHint(def: EnemyDef): { title: string; body: string } | null {
  const title = formatTraitLine(def);
  if (title === 'Нет особых') {
    return { title, body: 'Обычный противник без особых правил.' };
  }
  if (def.shell) {
    return {
      title,
      body: `Пока панцирь цел — усиленная защита и резисты. Ломается уроном типа «${DTYPE_LABEL[def.shell.breakType]}».`,
    };
  }
  if (def.regeneration) {
    const block = def.regeneration.blockedBy.map((t) => DTYPE_LABEL[t]).join(', ');
    return {
      title,
      body: `В начале хода восстанавливает HP. Останавливается уроном: ${block || '—'}.`,
    };
  }
  if (def.lifesteal && def.lifesteal > 0) {
    return {
      title,
      body: `Часть нанесённого урона возвращается врагу как лечение.`,
    };
  }
  if (def.manaTax && def.manaTax > 0) {
    return {
      title,
      body: `Пока жив — все заклинания партии дороже на ${def.manaTax} маны (берётся наибольший налог).`,
    };
  }
  if (def.corrosion) {
    return {
      title,
      body: `Попадания временно снижают защиту героя.`,
    };
  }
  if (def.split) {
    return {
      title,
      body: `При низком HP может разделиться на меньших тварей.`,
    };
  }
  if (def.backRank) {
    return {
      title,
      body: `Предпочитает задний ряд: бьёт из глубины, пока есть кто прикрыть спереди.`,
    };
  }
  const special = def.actions?.find((a) => a.kind !== 'swing');
  if (special) {
    const bodies: Record<string, string> = {
      stun: 'Может оглушить героя — пропуск хода.',
      summon: 'Призывает союзников в бой.',
      steal: 'Может украсть золото или предмет (вернётся, если убить вора).',
      venom: 'Атака с шансом отравить цель.',
      guard: 'Стойка: выше защита и контрудар на ближний удар.',
      'heavy-strike': 'Тяжёлый удар — часто с телеграфом на ход.',
      charge: 'Мощный натиск; при промахе может потерять равновесие.',
      curse: 'Накладывает штраф к атаке на героя.',
      storm: 'Удар по нескольким героям стихией.',
      fear: 'Вселяет ужас: следующее действие героя станет обороной.',
      'blood-bite': 'Укус с вампиризмом / кровопийством.',
      swing: 'Размашистый удар по партии.',
    };
    return {
      title,
      body: bodies[special.kind] ?? 'Особая атака — смотри телеграф в бою.',
    };
  }
  return { title, body: 'Особая способность этого типа.' };
}

export function fieldLabel(field: BestiaryField): string {
  switch (field) {
    case 'defense':
      return 'Защита';
    case 'damage':
      return 'Урон';
    case 'dodge':
      return 'Уворот';
    case 'resists':
      return 'Сопротивления';
    case 'trait':
      return 'Особенность';
  }
}

export function fieldValue(def: EnemyDef, field: BestiaryField): string {
  switch (field) {
    case 'defense':
      return String(def.defense);
    case 'damage':
      return formatDamageLine(def);
    case 'dodge':
      return formatDodgeLine(def.dex);
    case 'resists':
      return formatResistLine(def.resists);
    case 'trait':
      return formatTraitLine(def);
  }
}

export function enemyDef(type: EnemyType): EnemyDef {
  return ENEMIES[type];
}

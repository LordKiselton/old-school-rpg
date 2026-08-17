/** Bestiary knowledge — permanent per EnemyType unlocks from mage Inspect.
 *  Spec: GDD §5 Inspect (2026-08-05). */
import { ENEMIES, type EnemyAction, type EnemyDef, type EnemyMilestone, type EnemyType } from './enemies';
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
  swing: 'Размах',
};

function usesLabel(maxUses: number | undefined): string | null {
  if (maxUses == null) return null;
  if (maxUses === 1) return 'один раз за бой';
  return `до ${maxUses} раз за бой`;
}

function formatActionTrait(action: EnemyAction): string {
  const name = action.telegraph ?? TRAIT_ACTION_LABEL[action.kind] ?? 'Особая атака';
  const uses = usesLabel(action.maxUses);
  switch (action.kind) {
    case 'steal':
      return uses
        ? `${name}: крадёт золото или предмет (${uses}; вернётся, если убить вора).`
        : `${name}: крадёт золото или предмет; может повторять. Украденное вернётся, если убить вора.`;
    case 'venom':
      return action.statusChance != null && action.statusChance < 1
        ? `${name}: с шансом ${Math.round(action.statusChance * 100)}% отравить при попадании.`
        : `${name}: накладывает яд при попадании.`;
    case 'stun': {
      const chance =
        action.statusChance != null && action.statusChance < 1
          ? ` (шанс ${Math.round(action.statusChance * 100)}%)`
          : '';
      return `${name}: может оглушить — пропуск хода${chance}.`;
    }
    case 'summon':
      return `${name}: призывает союзников.`;
    case 'guard':
      return `${name}: выше защита и контрудар на ближний удар.`;
    case 'heavy-strike':
      return `${name}: тяжёлый удар с телеграфом на ход.`;
    case 'charge':
      return `${name}: мощный удар; потеря равновесия при промахе или ударе в щит.`;
    case 'curse':
      return `${name}: штраф к атаке. Ослабляет благословение, не снимает его целиком.`;
    case 'storm':
      return `${name}: удар по нескольким героям стихией.`;
    case 'fear':
      return uses
        ? `${name}: герой пропускает следующий ход (${uses}).`
        : `${name}: герой пропускает следующий ход.`;
    case 'blood-bite':
      return `${name}: укус с вампиризмом.`;
    case 'swing':
      return `${name}: размашистый удар по всей партии.`;
  }
}

function formatMilestoneTrait(m: EnemyMilestone): string {
  const at = `${Math.round(m.hpRatio * 100)}% HP`;
  if (m.thirst) {
    return `Жажда (${at}): вампиризм усиливается до ${Math.round(m.thirst.lifesteal * 100)}%.`;
  }
  if (m.summon) {
    return `Призыв (${at}): зовёт подмогу.`;
  }
  if (m.phase?.stormEvery) {
    return `Смена фазы (${at}): панцирь слабеет, затем буря каждые ${m.phase.stormEvery} хода.`;
  }
  if (m.phase) {
    return `Смена фазы (${at}): меняет защиту и резисты.`;
  }
  return `Событие (${at}).`;
}

function collectTraitLines(def: EnemyDef): string[] {
  const lines: string[] = [];
  if (def.shell) {
    lines.push(
      `Панцирь: пока цел — выше защита и резисты. Ломается уроном «${DTYPE_LABEL[def.shell.breakType]}».`,
    );
  }
  if (def.regeneration) {
    const block = def.regeneration.blockedBy.map((t) => DTYPE_LABEL[t]).join(', ');
    lines.push(
      `Регенерация ${def.regeneration.amount} HP в начале хода. Останавливается: ${block || '—'}.`,
    );
  }
  if (def.lifesteal && def.lifesteal > 0) {
    lines.push(`Вампиризм: ${Math.round(def.lifesteal * 100)}% нанесённого урона лечит врага.`);
  }
  if (def.manaTax && def.manaTax > 0) {
    lines.push(
      `Налог маны: заклинания партии дороже на ${def.manaTax} (берётся наибольший налог).`,
    );
  }
  if (def.corrosion) {
    lines.push(
      `Коррозия: попадания временно снижают защиту (−${def.corrosion.defensePenalty} на ${def.corrosion.turns} р.).`,
    );
  }
  if (def.split) {
    lines.push('Деление: при низком HP может разделиться на меньших тварей.');
  }
  if (def.backRank) {
    lines.push('Задний ряд: бьёт из глубины, пока есть кто прикрыть спереди.');
  }
  if (def.ignoreDefense) {
    lines.push('Обычные удары игнорируют броню.');
  }
  for (const action of def.actions ?? []) {
    lines.push(formatActionTrait(action));
  }
  for (const milestone of def.milestones ?? []) {
    lines.push(formatMilestoneTrait(milestone));
  }
  return lines;
}

/** Hover body for the unlocked trait row — lists every passive, action and milestone. */
export function formatTraitHint(def: EnemyDef): { title: string; body: string } | null {
  const title = formatTraitLine(def);
  const lines = collectTraitLines(def);
  if (lines.length === 0) {
    return { title, body: 'Обычный противник без особых правил.' };
  }
  return { title, body: lines.map((line) => `• ${line}`).join('\n') };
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

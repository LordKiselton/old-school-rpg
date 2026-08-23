/**
 * Authoring catalog for the in-game sound tool.
 * `id` matches MusicId / SfxId keys used by `src/engine/audio.ts`.
 */
import { ENEMIES, type EnemyActionKind, type EnemyType } from './enemies';
import { SPELLS, type SpellId } from './spells';

export type AudioSlotKind = 'sfx' | 'music';

export interface AudioSlotDef {
  id: string;
  kind: AudioSlotKind;
  label: string;
  /** Destination filename stem without extension (e.g. sfx_ui_click). */
  fileStem: string;
  /** Override install folder (stingers live under music/ but play as SFX). */
  folder?: 'sfx' | 'music';
  /** Allow multiple files as random variants. */
  variants?: boolean;
  group: string;
  /** Listed in brief but not yet called from gameplay code. */
  planned?: boolean;
}

export function monsterCritSfxId(type: EnemyType | string): string {
  return `monster_${type}_crit`;
}

export function monsterAbilitySfxId(type: EnemyType | string): string {
  return `monster_${type}_ability`;
}

/** Per-action special cue — e.g. minotaur swing vs charge. */
export function monsterActionAbilitySfxId(
  type: EnemyType | string,
  actionKind: EnemyActionKind,
): string {
  return `monster_${type}_${actionKind}`;
}

export function monsterAttackSfxId(type: EnemyType | string): string {
  return `monster_${type}_attack`;
}

export function monsterHitSfxId(type: EnemyType | string): string {
  return `monster_${type}_hit`;
}

export function monsterPresenceSfxId(type: EnemyType | string): string {
  return `monster_${type}_presence`;
}

/** One SFX slot per spell (no separate cast/impact). */
export function spellSfxId(spellId: SpellId | string): string {
  return `spell_${spellId}`;
}

function spellAudioSlots(): AudioSlotDef[] {
  return (Object.keys(SPELLS) as SpellId[]).map((id) => {
    const def = SPELLS[id];
    const school = def.school === 'mage' ? 'Маг' : 'Жрец';
    return {
      id: spellSfxId(id),
      kind: 'sfx' as const,
      label: `${def.name} · ${school}`,
      fileStem: `sfx_spell_${id.replace(/-/g, '_')}`,
      group: 'Магия',
    };
  });
}

function monsterAudioSlots(): AudioSlotDef[] {
  return (Object.keys(ENEMIES) as EnemyType[]).flatMap((type) => {
    const name = ENEMIES[type].name;
    const stem = type.replace(/-/g, '_');
    const actions = ENEMIES[type].actions ?? [];
    const base: AudioSlotDef[] = [
      {
        id: monsterAttackSfxId(type),
        kind: 'sfx',
        label: `${name} · атака`,
        fileStem: `sfx_monster_${stem}_attack`,
        group: 'Монстры',
      },
      {
        id: monsterHitSfxId(type),
        kind: 'sfx',
        label: `${name} · попадание`,
        fileStem: `sfx_monster_${stem}_hit`,
        group: 'Монстры',
      },
      {
        id: monsterCritSfxId(type),
        kind: 'sfx',
        label: `${name} · крит (получает)`,
        fileStem: `sfx_monster_${stem}_crit`,
        group: 'Монстры',
      },
      {
        id: monsterAbilitySfxId(type),
        kind: 'sfx',
        label: actions.length > 0
          ? `${name} · способность (запасной)`
          : `${name} · способность`,
        fileStem: `sfx_monster_${stem}_ability`,
        group: 'Монстры',
      },
      {
        id: monsterPresenceSfxId(type),
        kind: 'sfx',
        label: `${name} · рядом (данж)`,
        fileStem: `sfx_monster_${stem}_presence`,
        group: 'Монстры',
      },
    ];
    const actionSlots: AudioSlotDef[] = actions.map((a) => ({
      id: monsterActionAbilitySfxId(type, a.kind),
      kind: 'sfx' as const,
      label: `${name} · ${a.telegraph ?? a.kind}`,
      fileStem: `sfx_monster_${stem}_${a.kind.replace(/-/g, '_')}`,
      group: 'Монстры',
    }));
    return [...base, ...actionSlots];
  });
}

export const AUDIO_SLOTS: AudioSlotDef[] = [
  // Music
  { id: 'menu', kind: 'music', label: 'Меню', fileStem: 'mus_menu', group: 'Музыка' },
  { id: 'dungeon', kind: 'music', label: 'Подземелье', fileStem: 'mus_dungeon_explore', group: 'Музыка' },
  { id: 'combat', kind: 'music', label: 'Бой', fileStem: 'mus_combat_loop', group: 'Музыка' },
  { id: 'campfire', kind: 'music', label: 'Костёр', fileStem: 'mus_campfire', group: 'Музыка' },

  // UI
  { id: 'ui_menu_select', kind: 'sfx', label: 'Пункт главного меню', fileStem: 'sfx_ui_menu_select', group: 'UI' },
  { id: 'ui_click', kind: 'sfx', label: 'Клик UI', fileStem: 'sfx_ui_click', group: 'UI' },
  { id: 'ui_open', kind: 'sfx', label: 'Открытие панели', fileStem: 'sfx_ui_open', group: 'UI' },
  { id: 'ui_close', kind: 'sfx', label: 'Закрытие панели', fileStem: 'sfx_ui_close', group: 'UI', planned: true },
  { id: 'ui_error', kind: 'sfx', label: 'Ошибка / нельзя', fileStem: 'sfx_ui_error', group: 'UI', planned: true },
  { id: 'ui_hover', kind: 'sfx', label: 'Hover (предмет / характеристика)', fileStem: 'sfx_ui_hover', group: 'UI' },
  { id: 'ui_typewriter', kind: 'sfx', label: 'Печать текста (катсцена)', fileStem: 'sfx_ui_typewriter', group: 'UI' },
  { id: 'ui_dialogue_typewriter', kind: 'sfx', label: 'Печать диалога (NPC)', fileStem: 'sfx_ui_dialogue_typewriter', group: 'UI' },
  { id: 'shop_stage', kind: 'sfx', label: 'Торговля: выложить предмет', fileStem: 'sfx_shop_stage', group: 'UI' },
  { id: 'shop_unstage', kind: 'sfx', label: 'Торговля: вернуть предмет', fileStem: 'sfx_shop_unstage', group: 'UI' },
  { id: 'shop_deal', kind: 'sfx', label: 'Торговля: сделка', fileStem: 'sfx_shop_deal', group: 'UI' },
  { id: 'shop_close', kind: 'sfx', label: 'Торговля: закрыть окно', fileStem: 'sfx_shop_close', group: 'UI' },
  { id: 'shop_error', kind: 'sfx', label: 'Торговля: нельзя действие', fileStem: 'sfx_shop_error', group: 'UI', planned: true },

  // World
  { id: 'door_open', kind: 'sfx', label: 'Дверь открылась', fileStem: 'sfx_door_open', group: 'Мир' },
  { id: 'door_locked', kind: 'sfx', label: 'Дверь заперта', fileStem: 'sfx_door_locked', group: 'Мир' },
  { id: 'chest_open', kind: 'sfx', label: 'Сундук', fileStem: 'sfx_chest_open', group: 'Мир' },
  { id: 'step_stone', kind: 'sfx', label: 'Шаг', fileStem: 'sfx_step_stone', group: 'Мир', variants: true },
  { id: 'dungeon_ambient', kind: 'sfx', label: 'Эмбиент подземелья (далёкий)', fileStem: 'sfx_dungeon_ambient', group: 'Мир', variants: true },
  { id: 'bump_wall', kind: 'sfx', label: 'Упор в стену', fileStem: 'sfx_bump_wall', group: 'Мир', planned: true },
  { id: 'campfire_rest', kind: 'sfx', label: 'Отдых у костра', fileStem: 'sfx_campfire_rest', group: 'Мир' },
  { id: 'loot_gain', kind: 'sfx', label: 'Лут / золото', fileStem: 'sfx_loot_gain', group: 'Мир' },
  { id: 'lever_open', kind: 'sfx', label: 'Рычаг — открыть проход', fileStem: 'sfx_lever_open', group: 'Мир' },
  { id: 'lever_close', kind: 'sfx', label: 'Рычаг — закрыть проход', fileStem: 'sfx_lever_close', group: 'Мир' },
  { id: 'save', kind: 'sfx', label: 'Сохранение', fileStem: 'sfx_save', group: 'Мир', planned: true },
  { id: 'level_up', kind: 'sfx', label: 'Уровень вверх', fileStem: 'sfx_level_up', group: 'Мир' },
  { id: 'quest_start', kind: 'sfx', label: 'Старт квеста', fileStem: 'sfx_quest_start', group: 'Мир' },
  { id: 'quest_complete', kind: 'sfx', label: 'Квест выполнен', fileStem: 'sfx_quest_complete', group: 'Мир' },
  { id: 'item_equip', kind: 'sfx', label: 'Надеть предмет', fileStem: 'sfx_item_equip', group: 'Мир' },
  { id: 'item_unequip', kind: 'sfx', label: 'Снять предмет', fileStem: 'sfx_item_unequip', group: 'Мир' },
  { id: 'scroll_learn', kind: 'sfx', label: 'Изучение свитка', fileStem: 'sfx_scroll_learn', group: 'Мир' },

  // Combat
  { id: 'combat_start', kind: 'sfx', label: 'Старт боя', fileStem: 'sfx_combat_start', group: 'Бой', planned: true },
  { id: 'melee_swing', kind: 'sfx', label: 'Замах (одноручное)', fileStem: 'sfx_melee_swing', group: 'Бой' },
  { id: 'melee_swing_twohand', kind: 'sfx', label: 'Замах (двуручное)', fileStem: 'sfx_melee_swing_twohand', group: 'Бой' },
  { id: 'melee_swing_dual', kind: 'sfx', label: 'Замах (два оружия)', fileStem: 'sfx_melee_swing_dual', group: 'Бой' },
  { id: 'melee_swing_staff', kind: 'sfx', label: 'Замах (посох / жезл)', fileStem: 'sfx_melee_swing_staff', group: 'Бой' },
  { id: 'melee_hit', kind: 'sfx', label: 'Попадание', fileStem: 'sfx_melee_hit', group: 'Бой', variants: true },
  { id: 'melee_miss', kind: 'sfx', label: 'Промах', fileStem: 'sfx_melee_miss', group: 'Бой', planned: true },
  { id: 'melee_crit', kind: 'sfx', label: 'Крит (legacy file)', fileStem: 'sfx_melee_crit', group: 'Бой', planned: true },
  { id: 'enemy_hit_m', kind: 'sfx', label: 'Удар по герою (м)', fileStem: 'sfx_enemy_hit_m', group: 'Бой', variants: true },
  { id: 'enemy_hit_f', kind: 'sfx', label: 'Удар по герою (ж)', fileStem: 'sfx_enemy_hit_f', group: 'Бой', variants: true },
  { id: 'enemy_death', kind: 'sfx', label: 'Смерть врага', fileStem: 'sfx_enemy_death', group: 'Бой', planned: true },
  { id: 'hero_ko', kind: 'sfx', label: 'Герой KO', fileStem: 'sfx_hero_ko', group: 'Бой' },
  { id: 'defend', kind: 'sfx', label: 'Защита', fileStem: 'sfx_defend', group: 'Бой', planned: true },

  // Magic — one slot per spell (hit uses melee_hit like weapons)
  ...spellAudioSlots(),

  { id: 'item_potion_drink', kind: 'sfx', label: 'Зелье', fileStem: 'sfx_item_potion_drink', group: 'Бой', variants: true },
  /** HP potion chime (not a spell slot). */
  { id: 'spell_heal', kind: 'sfx', label: 'Лечение зельем', fileStem: 'sfx_spell_heal', group: 'Бой' },

  // Stingers (files under music/, played as one-shot SFX)
  { id: 'stinger_victory', kind: 'sfx', folder: 'music', label: 'Победа', fileStem: 'mus_stinger_victory', group: 'Стингеры' },
  { id: 'stinger_wipe', kind: 'sfx', folder: 'music', label: 'Вайп', fileStem: 'mus_stinger_wipe', group: 'Стингеры' },

  // Per-monster SFX + per-action specials (swing, charge, …) grouped together
  ...monsterAudioSlots(),
];

export function slotById(id: string): AudioSlotDef | undefined {
  return AUDIO_SLOTS.find((s) => s.id === id);
}

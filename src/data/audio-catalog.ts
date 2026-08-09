/**
 * Authoring catalog for the in-game sound tool.
 * `id` matches MusicId / SfxId keys used by `src/engine/audio.ts`.
 */
import { ENEMIES, type EnemyType } from './enemies';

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

export function monsterAttackSfxId(type: EnemyType | string): string {
  return `monster_${type}_attack`;
}

function monsterAudioSlots(): AudioSlotDef[] {
  return (Object.keys(ENEMIES) as EnemyType[]).flatMap((type) => {
    const name = ENEMIES[type].name;
    const stem = type.replace(/-/g, '_');
    return [
      {
        id: monsterAttackSfxId(type),
        kind: 'sfx',
        label: `${name} · атака`,
        fileStem: `sfx_monster_${stem}_attack`,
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
        label: `${name} · способность`,
        fileStem: `sfx_monster_${stem}_ability`,
        group: 'Монстры',
      },
    ];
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

  // World
  { id: 'door_open', kind: 'sfx', label: 'Дверь открылась', fileStem: 'sfx_door_open', group: 'Мир' },
  { id: 'door_locked', kind: 'sfx', label: 'Дверь заперта', fileStem: 'sfx_door_locked', group: 'Мир' },
  { id: 'chest_open', kind: 'sfx', label: 'Сундук', fileStem: 'sfx_chest_open', group: 'Мир' },
  { id: 'step_stone', kind: 'sfx', label: 'Шаг', fileStem: 'sfx_step_stone', group: 'Мир', variants: true },
  { id: 'bump_wall', kind: 'sfx', label: 'Упор в стену', fileStem: 'sfx_bump_wall', group: 'Мир', planned: true },
  { id: 'campfire_rest', kind: 'sfx', label: 'Отдых у костра', fileStem: 'sfx_campfire_rest', group: 'Мир', planned: true },
  { id: 'loot_gain', kind: 'sfx', label: 'Лут / золото', fileStem: 'sfx_loot_gain', group: 'Мир', planned: true },
  { id: 'save', kind: 'sfx', label: 'Сохранение', fileStem: 'sfx_save', group: 'Мир', planned: true },
  { id: 'level_up', kind: 'sfx', label: 'Уровень вверх', fileStem: 'sfx_level_up', group: 'Мир' },
  { id: 'quest_start', kind: 'sfx', label: 'Старт квеста', fileStem: 'sfx_quest_start', group: 'Мир' },
  { id: 'quest_complete', kind: 'sfx', label: 'Квест выполнен', fileStem: 'sfx_quest_complete', group: 'Мир' },
  { id: 'item_equip', kind: 'sfx', label: 'Надеть / снять предмет', fileStem: 'sfx_item_equip', group: 'Мир' },

  // Combat
  { id: 'combat_start', kind: 'sfx', label: 'Старт боя', fileStem: 'sfx_combat_start', group: 'Бой', planned: true },
  { id: 'melee_swing', kind: 'sfx', label: 'Замах', fileStem: 'sfx_melee_swing', group: 'Бой' },
  { id: 'melee_hit', kind: 'sfx', label: 'Попадание', fileStem: 'sfx_melee_hit', group: 'Бой', variants: true },
  { id: 'melee_miss', kind: 'sfx', label: 'Промах', fileStem: 'sfx_melee_miss', group: 'Бой', planned: true },
  { id: 'melee_crit', kind: 'sfx', label: 'Крит (legacy file)', fileStem: 'sfx_melee_crit', group: 'Бой', planned: true },
  { id: 'enemy_hit_m', kind: 'sfx', label: 'Удар по герою (м)', fileStem: 'sfx_enemy_hit_m', group: 'Бой', variants: true },
  { id: 'enemy_hit_f', kind: 'sfx', label: 'Удар по герою (ж)', fileStem: 'sfx_enemy_hit_f', group: 'Бой', variants: true },
  { id: 'enemy_death', kind: 'sfx', label: 'Смерть врага', fileStem: 'sfx_enemy_death', group: 'Бой', planned: true },
  { id: 'hero_ko', kind: 'sfx', label: 'Герой KO', fileStem: 'sfx_hero_ko', group: 'Бой' },
  { id: 'defend', kind: 'sfx', label: 'Защита', fileStem: 'sfx_defend', group: 'Бой', planned: true },

  // Magic — generic fallbacks + per-element cast/impact
  { id: 'spell_cast', kind: 'sfx', label: 'Каст (общий)', fileStem: 'sfx_spell_cast', group: 'Магия' },
  { id: 'spell_impact', kind: 'sfx', label: 'Удар (общий)', fileStem: 'sfx_spell_impact', group: 'Магия' },
  { id: 'spell_heal', kind: 'sfx', label: 'Лечение', fileStem: 'sfx_spell_heal', group: 'Магия', variants: true },
  { id: 'spell_cast_holy', kind: 'sfx', label: 'Каст · святое (жрец)', fileStem: 'sfx_spell_cast_holy', group: 'Магия', variants: true },
  { id: 'spell_cast_fire', kind: 'sfx', label: 'Каст · огонь', fileStem: 'sfx_spell_cast_fire', group: 'Магия', variants: true },
  { id: 'spell_cast_ice', kind: 'sfx', label: 'Каст · лёд', fileStem: 'sfx_spell_cast_ice', group: 'Магия', variants: true },
  { id: 'spell_cast_lightning', kind: 'sfx', label: 'Каст · молния', fileStem: 'sfx_spell_cast_lightning', group: 'Магия', variants: true },
  { id: 'spell_cast_poison', kind: 'sfx', label: 'Каст · яд', fileStem: 'sfx_spell_cast_poison', group: 'Магия', variants: true },
  { id: 'spell_cast_dark', kind: 'sfx', label: 'Каст · тьма', fileStem: 'sfx_spell_cast_dark', group: 'Магия', variants: true },
  { id: 'spell_cast_light', kind: 'sfx', label: 'Каст · свет', fileStem: 'sfx_spell_cast_light', group: 'Магия', variants: true },
  { id: 'spell_impact_fire', kind: 'sfx', label: 'Удар · огонь', fileStem: 'sfx_spell_impact_fire', group: 'Магия', variants: true },
  { id: 'spell_impact_ice', kind: 'sfx', label: 'Удар · лёд', fileStem: 'sfx_spell_impact_ice', group: 'Магия', variants: true },
  { id: 'spell_impact_lightning', kind: 'sfx', label: 'Удар · молния', fileStem: 'sfx_spell_impact_lightning', group: 'Магия', variants: true },
  { id: 'spell_impact_poison', kind: 'sfx', label: 'Удар · яд', fileStem: 'sfx_spell_impact_poison', group: 'Магия', variants: true },
  { id: 'spell_impact_dark', kind: 'sfx', label: 'Удар · тьма', fileStem: 'sfx_spell_impact_dark', group: 'Магия', variants: true },
  { id: 'spell_impact_light', kind: 'sfx', label: 'Удар · свет', fileStem: 'sfx_spell_impact_light', group: 'Магия', variants: true },
  { id: 'item_potion_drink', kind: 'sfx', label: 'Зелье', fileStem: 'sfx_item_potion_drink', group: 'Бой', variants: true },

  // Stingers (files under music/, played as one-shot SFX)
  { id: 'stinger_victory', kind: 'sfx', folder: 'music', label: 'Победа', fileStem: 'mus_stinger_victory', group: 'Стингеры' },
  { id: 'stinger_wipe', kind: 'sfx', folder: 'music', label: 'Вайп', fileStem: 'mus_stinger_wipe', group: 'Стингеры' },

  // Per-monster crit + ability (one pair each)
  ...monsterAudioSlots(),
];

export function slotById(id: string): AudioSlotDef | undefined {
  return AUDIO_SLOTS.find((s) => s.id === id);
}

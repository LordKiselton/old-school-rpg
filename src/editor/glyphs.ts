/** Glyph palette + labels for the dungeon map editor. */

export type EditorCategory =
  | 'geometry'
  | 'doors'
  | 'decor'
  | 'objects'
  | 'mechanics'
  | 'chests'
  | 'monsters'
  | 'npc';

export interface GlyphDef {
  glyph: string;
  label: string;
  category: EditorCategory;
  /** Cell background in the grid. */
  color: string;
  /** Optional short hint under the button. */
  hint?: string;
}

export const CATEGORY_LABELS: Record<EditorCategory, string> = {
  geometry: 'Геометрия',
  doors: 'Двери',
  decor: 'Украшения',
  objects: 'Объекты',
  mechanics: 'Механика',
  chests: 'Сундуки',
  monsters: 'Монстры',
  npc: 'NPC',
};

export const GLYPHS: GlyphDef[] = [
  // Geometry
  { glyph: '#', label: 'Стена', category: 'geometry', color: '#3a3a42' },
  { glyph: '.', label: 'Пол', category: 'geometry', color: '#1a1a1e' },
  { glyph: 'H', label: 'Высокая стена', category: 'geometry', color: '#4a4058', hint: '2 этажа' },
  { glyph: 'S', label: 'Старт партии', category: 'geometry', color: '#2a5a3a', hint: 'Playtest с этой клетки' },
  // Doors
  { glyph: 'D', label: 'Дверь зоны', category: 'doors', color: '#6b4423', hint: 'Переход — настрой в панели' },
  { glyph: '=', label: 'Запертая', category: 'doors', color: '#5a4a20', hint: 'Серебряный ключ / взлом' },
  { glyph: 'Q', label: 'Квестовая', category: 'doors', color: '#6b2030', hint: 'Ключ Баюна' },
  // Decor (wall twins)
  { glyph: '*', label: 'Факел', category: 'decor', color: '#8a5a20', hint: 'Свет' },
  { glyph: '^', label: 'Знамя', category: 'decor', color: '#4a3040' },
  { glyph: '@', label: 'Череп', category: 'decor', color: '#4a4a40' },
  { glyph: '&', label: 'Цепи', category: 'decor', color: '#3a4048' },
  { glyph: '%', label: 'Арсенал', category: 'decor', color: '#404850' },
  { glyph: '|', label: 'Решётка', category: 'decor', color: '#384048' },
  { glyph: '~', label: 'Древний камень', category: 'decor', color: '#3a4850' },
  { glyph: ':', label: 'Полка', category: 'decor', color: '#404038' },
  // Objects
  { glyph: 'F', label: 'Костёр', category: 'objects', color: '#8a4020' },
  // Mechanics (wall cells — lever ↔ secret wall via meta.levers)
  {
    glyph: '!',
    label: 'Рычаг',
    category: 'mechanics',
    color: '#5a4838',
    hint: 'Связь со стеной — в панели',
  },
  {
    glyph: '_',
    label: 'Тайная стена',
    category: 'mechanics',
    color: '#484858',
    hint: 'Цель рычага · пока обычная стена',
  },
  // Chests (tier = random loot table)
  { glyph: 'C', label: 'Обычный', category: 'chests', color: '#5a4830', hint: 'common · рандом' },
  { glyph: 'L', label: 'Запертый', category: 'chests', color: '#6a5838', hint: 'fine · locked' },
  { glyph: 'T', label: 'С ловушкой', category: 'chests', color: '#6a4030', hint: 'fine · trap' },
  { glyph: 'X', label: 'Клад', category: 'chests', color: '#7a6830', hint: 'great · босс' },
  // Monsters
  { glyph: 'k', label: 'Кобольд', category: 'monsters', color: '#3a5030' },
  { glyph: 'z', label: 'Змеелюд', category: 'monsters', color: '#2a5040' },
  { glyph: 'a', label: 'Гаргулья', category: 'monsters', color: '#405050' },
  { glyph: 's', label: 'Чёрная слизь', category: 'monsters', color: '#203040' },
  { glyph: 'e', label: 'Летающее око', category: 'monsters', color: '#403060' },
  { glyph: 't', label: 'Пещерный тролль', category: 'monsters', color: '#305040' },
  { glyph: 'b', label: 'Чёрный рыцарь', category: 'monsters', color: '#303038' },
  { glyph: 'v', label: 'Ночная леди', category: 'monsters', color: '#402050' },
  { glyph: 'm', label: 'Минотавр', category: 'monsters', color: '#504020' },
  { glyph: 'c', label: 'Багровый колдун', category: 'monsters', color: '#602030' },
  { glyph: 'K', label: 'Скелет', category: 'monsters', color: '#505848' },
  { glyph: 'G', label: 'Голем', category: 'monsters', color: '#485058' },
  { glyph: 'N', label: 'Некромант', category: 'monsters', color: '#403858' },
  { glyph: 'g', label: 'Гоблин', category: 'monsters', color: '#385030' },
  { glyph: 'r', label: 'Крыса', category: 'monsters', color: '#484038' },
  // NPC
  { glyph: 'B', label: 'Кот Баюн', category: 'npc', color: '#6a5030' },
];

export const GLYPH_BY_CHAR: Record<string, GlyphDef> = Object.fromEntries(
  GLYPHS.map((g) => [g.glyph, g]),
);

export const EDITABLE_MAP_IDS = [
  'm1-entry',
  'm1-scales',
  'm1-bayun',
  'm1-garrison',
  'm1-minotaur',
  'm1-crimson',
  'test-room',
] as const;

export type EditableMapId = (typeof EDITABLE_MAP_IDS)[number];

export const MAP_LABELS: Record<EditableMapId, string> = {
  'm1-entry': 'Катакомбы',
  'm1-scales': 'Залы Чешуйчатых',
  'm1-bayun': 'Логово Баюна',
  'm1-garrison': 'Казематы Низвержения',
  'm1-minotaur': 'Яма Минотавра',
  'm1-crimson': 'Чертог Колдуна Маски',
  'test-room': 'Тестовая комната',
};

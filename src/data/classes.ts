export type ClassId = 'knight' | 'mage' | 'rogue' | 'cleric';
export type Attribute = 'str' | 'int' | 'dex' | 'con' | 'luck';

export interface ClassDef {
  id: ClassId;
  name: string;
  glyph: string;
  color: string;
  baseHp: number;
  hpPerCon: number;
  baseMana: number;
  manaPerInt: number;
  baseAttack: number;
  baseDefense: number;
  primaryAttr: Attribute;
  hint: string;
  skill: { name: string; description: string };
}

export const CLASSES: Record<ClassId, ClassDef> = {
  knight: {
    id: 'knight',
    name: 'Рыцарь',
    glyph: '⚔',
    color: '#7c8aa6',
    baseHp: 28,
    hpPerCon: 2,
    baseMana: 0,
    manaPerInt: 0,
    baseAttack: 5,
    baseDefense: 4,
    primaryAttr: 'str',
    hint: 'Танк передней линии. Лучшая защита и HP.',
    skill: { name: 'Атлетика', description: 'Сила вышибает запертые двери, плавание, лазание' },
  },
  mage: {
    id: 'mage',
    name: 'Маг',
    glyph: '✦',
    color: '#9b6dd1',
    baseHp: 12,
    hpPerCon: 1,
    baseMana: 8,
    manaPerInt: 3,
    baseAttack: 7,
    baseDefense: 1,
    primaryAttr: 'int',
    hint: 'Высокий урон с дистанции, хрупкий. Задний ряд.',
    skill: { name: 'Знание', description: 'Идентифицирует магические предметы и слабости врагов' },
  },
  rogue: {
    id: 'rogue',
    name: 'Плут',
    glyph: '♠',
    color: '#5c8d6a',
    baseHp: 18,
    hpPerCon: 1.5,
    baseMana: 0,
    manaPerInt: 0,
    baseAttack: 6,
    baseDefense: 2,
    primaryAttr: 'dex',
    hint: 'Высокая инициатива, средний урон, открывает запертое.',
    skill: { name: 'Замки и ловушки', description: 'Открывает замки, обезвреживает ловушки' },
  },
  cleric: {
    id: 'cleric',
    name: 'Жрец',
    glyph: '✚',
    color: '#c8a64a',
    baseHp: 22,
    hpPerCon: 1.5,
    baseMana: 6,
    manaPerInt: 2,
    baseAttack: 4,
    baseDefense: 3,
    primaryAttr: 'int',
    hint: 'Поддержка, лечение. Передний ряд.',
    skill: { name: 'Лечение', description: 'Ускоренное восстановление HP, диагностика болезней' },
  },
};

export const ATTRIBUTE_LABEL: Record<Attribute, string> = {
  str: 'Сила',
  int: 'Интеллект',
  dex: 'Ловкость',
  con: 'Выносливость',
  luck: 'Удача',
};

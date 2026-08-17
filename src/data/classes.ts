import type { SkillId } from './character-skills';

export type ClassId = 'knight' | 'mage' | 'rogue' | 'cleric';
export type Attribute = 'str' | 'int' | 'dex' | 'con' | 'faith';

/** Mirror of WeaponCategory from items.ts (kept as string union to avoid a
 *  circular import — items.ts already imports from classes.ts). */
export type WeaponCategoryId =
  | 'martial' | 'blunt' | 'finesse' | 'staff' | 'wand' | 'tome' | 'shield';

export interface ClassCombatRules {
  /** Hand-item categories this class is allowed to equip. */
  categories: WeaponCategoryId[];
  /** May wield two-handed weapons (greataxe, staff). */
  twoHand: boolean;
  /** Gains a second (off-hand) attack when holding two LIGHT weapons. */
  dualWield: boolean;
}

export interface ClassDef {
  id: ClassId;
  name: string;
  glyph: string;
  color: string;
  baseHp: number;
  hpPerCon: number;
  baseMana: number;
  /** Mana per point of the class's casting attribute (castStat). */
  manaPerCast: number;
  baseAttack: number;
  baseDefense: number;
  /** Primary characteristic — auto-grows most often on level-up. */
  primaryAttr: Attribute;
  /** Secondary characteristic — auto-grows on a slower cadence. */
  secondaryAttr: Attribute;
  /** Skills the class starts with. */
  startingSkills: SkillId[];
  /** Default melee scaling stat when no weapon dictates otherwise. */
  meleeStat: Attribute;
  /** Attribute that powers this class's spells & mana pool. */
  castStat: Attribute;
  /** What weapons / off-hand items this class may use. */
  combat: ClassCombatRules;
  hint: string;
  skill: { name: string; description: string };
}

export const CLASSES: Record<ClassId, ClassDef> = {
  knight: {
    id: 'knight',
    name: 'Рыцарь',
    glyph: '⚔',
    color: '#7c8aa6',
    baseHp: 20,
    hpPerCon: 1.5,
    baseMana: 0,
    manaPerCast: 0,
    baseAttack: 5,
    baseDefense: 4,
    primaryAttr: 'str',
    secondaryAttr: 'con',
    startingSkills: ['heavy-weapons'],
    meleeStat: 'str',
    castStat: 'str',
    combat: { categories: ['martial', 'blunt', 'shield'], twoHand: true, dualWield: false },
    hint: 'Танк передней линии. Лучшая защита и HP. Носит двуручное оружие и щиты.',
    skill: { name: 'Защита', description: 'В бою принимает удар вместо выбранного союзника.' },
  },
  mage: {
    id: 'mage',
    name: 'Маг',
    glyph: '✦',
    color: '#9b6dd1',
    baseHp: 9,
    hpPerCon: 1,
    baseMana: 8,
    manaPerCast: 2,
    baseAttack: 7,
    baseDefense: 1,
    primaryAttr: 'int',
    secondaryAttr: 'dex',
    startingSkills: ['arcana'],
    meleeStat: 'str',
    castStat: 'int',
    combat: { categories: ['staff', 'wand', 'tome'], twoHand: true, dualWield: false },
    hint: 'Высокий урон с дистанции, хрупкий. Задний ряд. Посохи, жезлы, книги.',
    skill: { name: 'Изучить', description: 'За ход открывает строку бестиария у выбранного врага.' },
  },
  rogue: {
    id: 'rogue',
    name: 'Плут',
    glyph: '♠',
    color: '#5c8d6a',
    baseHp: 13,
    hpPerCon: 1.25,
    baseMana: 0,
    manaPerCast: 0,
    baseAttack: 6,
    baseDefense: 2,
    primaryAttr: 'dex',
    secondaryAttr: 'con',
    startingSkills: ['dual-blades'],
    meleeStat: 'dex',
    castStat: 'dex',
    combat: { categories: ['finesse', 'martial'], twoHand: false, dualWield: true },
    hint: 'Высокая инициатива, парные клинки (2 атаки), открывает запертое.',
    skill: { name: 'Метка', description: 'Помечает врага: партия легче попадает и бьёт сильнее (2 раунда). Вне боя открывает замки и ловушки.' },
  },
  cleric: {
    id: 'cleric',
    name: 'Жрец',
    glyph: '✚',
    color: '#c8a64a',
    baseHp: 16,
    hpPerCon: 1.25,
    baseMana: 6,
    manaPerCast: 2,
    baseAttack: 4,
    baseDefense: 3,
    primaryAttr: 'faith',
    secondaryAttr: 'con',
    startingSkills: ['divine'],
    meleeStat: 'str',
    castStat: 'faith',
    combat: { categories: ['blunt', 'shield', 'staff', 'wand', 'tome'], twoHand: true, dualWield: false },
    hint: 'Поддержка, лечение. Булава+щит или посох/жезл/книга.',
    skill: { name: 'Молитва', description: 'Снимает яд, оглушение, ужас и ослабления с союзника (ход, без маны).' },
  },
};

export const ATTRIBUTE_LABEL: Record<Attribute, string> = {
  str: 'Сила',
  int: 'Интеллект',
  dex: 'Ловкость',
  con: 'Телосложение',
  faith: 'Вера',
};

/** Short one-line description of what each characteristic does in play. */
export const ATTRIBUTE_HINT: Record<Attribute, string> = {
  str: 'Урон/точность/крит силового оружия; силовые проверки (двери, сундуки)',
  int: 'Сила и запас маны мага; чутьё на ловушки и секреты',
  dex: 'Урон/точность/крит лёгкого оружия; уклонение и инициатива (всем)',
  con: 'Запас HP, физ. сопротивление, стойкость к ядам и оглушению (всем)',
  faith: 'Сила и запас маны жреца; сопротивление магии и стихиям (всем)',
};

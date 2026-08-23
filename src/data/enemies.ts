import type { ItemId } from './items';
import { filterStarterSpellScrolls } from './items';
import type { Resists, DamageType } from '../combat/damage';
import { RESIST, STRONG_RESIST, WEAK, IMMUNE } from '../combat/damage';
import type { Dice } from '../combat/dice';

export type EnemyType =
  | 'kobold-scavenger'
  | 'snake-man'
  | 'gargoyle'
  | 'black-slime'
  | 'black-slime-small'
  | 'flying-eye'
  | 'cave-troll'
  | 'black-knight'
  | 'night-lady'
  | 'labyrinth-minotaur'
  | 'crimson-sorcerer'
  | 'skeleton'
  | 'golem'
  | 'necromancer'
  | 'goblin'
  | 'rat';
export type EnemyState = 'idle' | 'hit' | 'attack';

/** Special-attack kinds an enemy can mix into its turn (beyond plain melee). */
export type EnemyActionKind =
  | 'swing'
  | 'stun'
  | 'summon'
  | 'steal'
  | 'venom'
  | 'guard'
  | 'heavy-strike'
  | 'charge'
  | 'curse'
  | 'storm'
  | 'fear'
  | 'blood-bite';

/** Engine-evaluated eligibility guards for an action (state the data can't see). */
export type EnemyActionGuard = 'summon-space' | 'has-loot';

/** One special action in an enemy's repertoire. The engine walks `actions` in
 *  order each turn: for each, if its guard passes and `chance` rolls, that
 *  action is used; otherwise it falls through to a plain melee attack. Adding
 *  a new enemy with specials is now DATA, not engine edits. */
export interface EnemyAction {
  kind: EnemyActionKind;
  /** Probability to use this action this turn (independent, checked in order). */
  chance: number;
  /** Own-turn cooldown. `2` guarantees at least one ordinary turn between uses. */
  cooldown?: number;
  /** Maximum activations in one fight (used by one-shot utility actions). */
  maxUses?: number;
  /** Damage multiplier for attack-based specials. */
  damageMult?: number;
  /** Override dice for this action (e.g. minotaur charge). */
  damageOverride?: Dice;
  /** Override damage type for this action. */
  damageType?: DamageType;
  /** Skip physical defense subtraction (elemental bolts). */
  ignoreDefense?: boolean;
  /** Chance for the action's status rider after a landed hit. */
  statusChance?: number;
  /** Status duration, reduced by the target's toughness where applicable. */
  statusTurns?: number;
  /** Per-turn poison damage (venom only). */
  statusPower?: number;
  /** Temporary defense while a guard action is active. */
  defenseBonus?: number;
  /** Immediate retaliation multiplier for the first melee hit into guard. */
  counterDamageMult?: number;
  /** Flat attack penalty applied to a hero (curse); stored via atkBuff. */
  atkDebuff?: number;
  /** Defense lost until the attacker's next turn after a charge miss
   *  or a charge that hits a defending hero. */
  offBalancePenalty?: number;
  /** Minion type for summon actions. */
  summonType?: EnemyType;
  /** How many minions to try to place (capped by free staging tiles). */
  summonCount?: number;
  /** Eligibility guard resolved by the engine (e.g. needs free summon tiles). */
  requires?: EnemyActionGuard;
  /** Banner / windup text. */
  telegraph?: string;
  /** "Heavy" action — selected actions can spend one turn winding up before
   *  the strike so the party gets a counterplay window. */
  heavy?: boolean;
  /** Fraction of HP damage dealt that heals this attacker (0–1). */
  lifesteal?: number;
}

/** One-shot HP thresholds that fire when the enemy first drops below the ratio. */
export interface EnemyMilestone {
  /** Fire when current HP / hpMax first falls to this ratio or below. */
  hpRatio: number;
  banner: string;
  log: string;
  summon?: { type: EnemyType; count: number };
  phase?: {
    defense: number;
    resists?: Resists;
    damage?: Dice;
    /** Every N own turns in this phase, replace the turn with a dark storm. */
    stormEvery?: number;
    stormDamage?: Dice;
    stormType?: DamageType;
    stormTelegraph?: string;
  };
  /** Vampire thirst — raises lifesteal / accuracy for the rest of the fight. */
  thirst?: {
    lifesteal: number;
    accuracyBonus?: number;
  };
}

export interface LootEntry {
  itemId: ItemId;
  count: number;
  chance: number; // 0-1
}

export interface EnemyDef {
  type: EnemyType;
  name: string;
  hpMax: number;
  /** Melee damage dice (XdY+Z). */
  damage: Dice;
  defense: number;
  dex: number;
  /** Flat to-hit bonus, on top of DEX. Lets a slow, low-DEX bruiser still
   *  land blows reliably (so enemies feel threatening, not stormtrooper-y)
   *  without making it harder for heroes to hit IT (DEX governs both sides;
   *  accuracy only adds to the attack roll). */
  accuracy: number;
  /** Sight radius (tiles). Within this + line-of-sight the enemy aggros and
   *  starts hunting the party. */
  vision: number;
  /** Steps the enemy waits between moves (1 = every party step, 2 = every
   *  other → a slow, lumbering golem). */
  moveEvery: number;
  goldDrop: [number, number];
  xpReward: number;
  lootTable?: LootEntry[];
  /** Guaranteed one random pick on kill (demo elites / bosses). */
  uniqueLootPool?: ItemId[];
  spritePaths: Record<EnemyState, string>;
  /** Billboard multiplier over one world unit. */
  spriteScale?: number;
  /** Max upward bob in world units (0 at rest … amp at peak). Living flyers only. */
  hoverAmp?: number;
  /** Optional second idle pose (breathing / fidget). Cycles when state is `idle`. */
  idle2?: string;
  /** Damage-type resistances (%). +ve reduces, −ve = vulnerability. */
  resists?: Resists;
  /** Physical sub-type this enemy's melee deals (slashing/piercing/bludgeoning).
   *  Lets hero resist-gear matter against specific foes. Default 'physical'. */
  meleeType?: DamageType;
  /** Skip physical defense on ordinary strikes (elemental casters). */
  ignoreDefense?: boolean;
  /** Cap on stun duration applied to this enemy. */
  maxStunTurns?: number;
  /** Special-attack repertoire (see EnemyAction). Absent = plain melee only. */
  actions?: EnemyAction[];
  /** Optional physical shell that can be broken by the specified damage type. */
  shell?: {
    breakType: DamageType;
    defenseAfterBreak: number;
    resistsWhileIntact: Resists;
    breakText: string;
  };
  /** Start-of-turn healing that specified damage types can suppress. */
  regeneration?: {
    amount: number;
    blockedBy: DamageType[];
    blockTurns: number;
  };
  /** Ordered HP thresholds. Each fires at most once per fight. */
  milestones?: EnemyMilestone[];
  /** A back-line caster: prefers to hang back, only taking a front slot when
   *  there aren't enough other enemies to fill the line. */
  backRank?: boolean;
  /** Extra mana cost on all hero spells while this enemy lives. Non-stacking
   *  (highest tax among living foes wins). */
  manaTax?: number;
  /** On any landed hit, refresh a flat defense penalty on the hero. */
  corrosion?: { defensePenalty: number; turns: number };
  /** Fraction of HP-damage dealt that heals this enemy on a landed hit. */
  lifesteal?: number;
  /** One-shot split when HP first falls to `hpRatio` or below. */
  split?: {
    hpRatio: number;
    offspringType: EnemyType;
    count: number;
    /** Current HP lost per successfully spawned offspring. */
    parentHpCost: number;
    banner: string;
    log: string;
  };
}

export const ENEMIES: Record<EnemyType, EnemyDef> = {
  'kobold-scavenger': {
    type: 'kobold-scavenger',
    name: 'Кобольд-падальщик',
    hpMax: 20,
    // Raw must clear early armor (knight ~6 def) — old 1d6+2 often floored at 1.
    damage: { n: 2, d: 6, bonus: 4 },
    defense: 1,
    dex: 14,
    accuracy: 4,
    vision: 8,
    moveEvery: 1,
    goldDrop: [3, 8],
    xpReward: 12,
    lootTable: [
      { itemId: 'rations', count: 1, chance: 0.08 },
      { itemId: 'potion-health', count: 1, chance: 0.05 },
      { itemId: 'curio-antique-coin', count: 1, chance: 0.07 },
      { itemId: 'scroll-fireball', count: 1, chance: 0.03 },
      { itemId: 'silver-key', count: 1, chance: 0.02 },
    ],
    spritePaths: {
      idle: '/sprites/monsters/kobold-scavenger-idle.png',
      hit: '/sprites/monsters/kobold-scavenger-hit.png',
      attack: '/sprites/monsters/kobold-scavenger-attack.png',
    },
    idle2: '/sprites/monsters/kobold-scavenger-idle2.png',
    spriteScale: 1.3,
    meleeType: 'piercing',
    actions: [
      {
        kind: 'steal',
        chance: 0.4,
        maxUses: 1,
        requires: 'has-loot',
        telegraph: 'КРАЖА',
      },
    ],
  },
  'snake-man': {
    type: 'snake-man',
    name: 'Змеелюд',
    hpMax: 32,
    damage: { n: 2, d: 6, bonus: 4 },
    defense: 3,
    dex: 13,
    accuracy: 4,
    vision: 9,
    moveEvery: 1,
    goldDrop: [5, 12],
    xpReward: 22,
    lootTable: [
      { itemId: 'potion-health', count: 1, chance: 0.09 },
      { itemId: 'kris-knife', count: 1, chance: 0.08 },
      { itemId: 'shadow-dagger', count: 1, chance: 0.06 },
      { itemId: 'curio-carved-idol', count: 1, chance: 0.07 },
      { itemId: 'scroll-venom-bolt', count: 1, chance: 0.08 },
    ],
    spritePaths: {
      idle: '/sprites/monsters/snake-man-idle.png',
      hit: '/sprites/monsters/snake-man-hit.png',
      attack: '/sprites/monsters/snake-man-attack.png',
    },
    idle2: '/sprites/monsters/snake-man-idle2.png',
    spriteScale: 1.08,
    meleeType: 'slashing',
    resists: { poison: STRONG_RESIST, ice: WEAK },
    actions: [
      {
        kind: 'venom',
        chance: 0.3,
        cooldown: 2,
        damageMult: 0.75,
        statusChance: 1,
        statusTurns: 2,
        statusPower: 2,
        telegraph: 'ЯДОВИТЫЙ УКУС',
      },
    ],
  },
  gargoyle: {
    type: 'gargoyle',
    name: 'Гаргулья',
    hpMax: 52,
    damage: { n: 2, d: 8, bonus: 5 },
    defense: 6,
    dex: 10,
    accuracy: 4,
    vision: 7,
    moveEvery: 1,
    goldDrop: [0, 4],
    xpReward: 37,
    lootTable: [
      { itemId: 'potion-mana', count: 1, chance: 0.1 },
      { itemId: 'potion-mana-greater', count: 1, chance: 0.05 },
      { itemId: 'amulet-of-vigor', count: 1, chance: 0.06 },
      { itemId: 'iron-shield', count: 1, chance: 0.06 },
      { itemId: 'scroll-shield-of-faith', count: 1, chance: 0.05 },
    ],
    spritePaths: {
      idle: '/sprites/monsters/gargoyle-idle.png',
      hit: '/sprites/monsters/gargoyle-hit.png',
      attack: '/sprites/monsters/gargoyle-attack.png',
    },
    idle2: '/sprites/monsters/gargoyle-idle2.png',
    spriteScale: 1.18,
    meleeType: 'slashing',
    resists: { poison: IMMUNE },
    shell: {
      breakType: 'bludgeoning',
      defenseAfterBreak: 3,
      resistsWhileIntact: { slashing: RESIST, piercing: RESIST },
      breakText: 'КАМЕНЬ РАСКОЛОТ',
    },
    actions: [
      {
        kind: 'stun',
        chance: 0.2,
        cooldown: 2,
        damageMult: 1,
        statusChance: 0.3,
        statusTurns: 1,
        telegraph: 'КАМЕННЫЙ ЗАХВАТ',
      },
    ],
  },
  'black-slime': {
    type: 'black-slime',
    name: 'Чёрная слизь',
    hpMax: 40,
    damage: { n: 1, d: 8, bonus: 4 },
    defense: 2,
    dex: 8,
    accuracy: 4,
    vision: 6,
    moveEvery: 1,
    goldDrop: [2, 10],
    xpReward: 24,
    lootTable: [
      { itemId: 'potion-health', count: 1, chance: 0.1 },
      { itemId: 'scroll-venom-bolt', count: 1, chance: 0.06 },
      { itemId: 'curio-rune-tablet', count: 1, chance: 0.08 },
    ],
    spritePaths: {
      idle: '/sprites/monsters/black-slime-idle.png',
      hit: '/sprites/monsters/black-slime-hit.png',
      attack: '/sprites/monsters/black-slime-attack.png',
    },
    idle2: '/sprites/monsters/black-slime-idle2.png',
    spriteScale: 0.95,
    meleeType: 'poison',
    ignoreDefense: true,
    resists: {
      slashing: RESIST,
      piercing: STRONG_RESIST,
      poison: IMMUNE,
      fire: WEAK,
    },
    corrosion: { defensePenalty: 2, turns: 2 },
    split: {
      hpRatio: 0.5,
      offspringType: 'black-slime-small',
      count: 2,
      parentHpCost: 12,
      banner: 'ДЕЛЕНИЕ',
      log: 'Чёрная слизь делится!',
    },
  },
  'black-slime-small': {
    type: 'black-slime-small',
    name: 'Малая слизь',
    hpMax: 12,
    damage: { n: 1, d: 6, bonus: 3 },
    defense: 1,
    dex: 9,
    accuracy: 3,
    vision: 5,
    moveEvery: 1,
    goldDrop: [0, 2],
    xpReward: 8,
    spritePaths: {
      idle: '/sprites/monsters/black-slime-idle.png',
      hit: '/sprites/monsters/black-slime-hit.png',
      attack: '/sprites/monsters/black-slime-attack.png',
    },
    idle2: '/sprites/monsters/black-slime-idle2.png',
    spriteScale: 0.65,
    meleeType: 'poison',
    ignoreDefense: true,
    resists: {
      slashing: RESIST,
      piercing: STRONG_RESIST,
      poison: IMMUNE,
      fire: WEAK,
    },
    corrosion: { defensePenalty: 2, turns: 2 },
  },
  'flying-eye': {
    type: 'flying-eye',
    name: 'Летающее око',
    hpMax: 24,
    damage: { n: 1, d: 8, bonus: 4 },
    defense: 0,
    dex: 15,
    accuracy: 5,
    vision: 10,
    moveEvery: 1,
    goldDrop: [6, 14],
    xpReward: 26,
    backRank: true,
    manaTax: 2,
    ignoreDefense: true,
    lootTable: [
      { itemId: 'potion-mana', count: 1, chance: 0.12 },
      { itemId: 'scroll-lightning', count: 1, chance: 0.07 },
      { itemId: 'scroll-frost-shard', count: 1, chance: 0.05 },
      { itemId: 'crystal-wand', count: 1, chance: 0.06 },
    ],
    spritePaths: {
      idle: '/sprites/monsters/flying-eye-idle.png',
      hit: '/sprites/monsters/flying-eye-hit.png',
      attack: '/sprites/monsters/flying-eye-attack.png',
    },
    idle2: '/sprites/monsters/flying-eye-idle2.png',
    spriteScale: 0.9,
    /** Subtle upward bob; UI stays put (sprite-only zOffset). */
    hoverAmp: 0.06,
    meleeType: 'dark',
    resists: { dark: RESIST, light: WEAK },
    actions: [
      {
        kind: 'fear',
        chance: 0.2,
        maxUses: 1,
        telegraph: 'УЖАС',
      },
    ],
  },
  'cave-troll': {
    type: 'cave-troll',
    name: 'Пещерный тролль',
    hpMax: 88,
    damage: { n: 3, d: 8, bonus: 4 },
    defense: 4,
    dex: 8,
    accuracy: 5,
    vision: 8,
    moveEvery: 1,
    goldDrop: [8, 18],
    xpReward: 68,
    lootTable: [
      { itemId: 'potion-health', count: 1, chance: 0.24 },
      { itemId: 'potion-health-greater', count: 1, chance: 0.13 },
      { itemId: 'warhammer', count: 1, chance: 0.12 },
      { itemId: 'greatsword', count: 1, chance: 0.09 },
      { itemId: 'curio-silver-chalice', count: 1, chance: 0.1 },
    ],
    spritePaths: {
      idle: '/sprites/monsters/cave-troll-idle.png',
      hit: '/sprites/monsters/cave-troll-hit.png',
      attack: '/sprites/monsters/cave-troll-attack.png',
    },
    idle2: '/sprites/monsters/cave-troll-idle2.png',
    spriteScale: 1.18,
    meleeType: 'bludgeoning',
    resists: { poison: RESIST, fire: WEAK },
    regeneration: {
      amount: 6,
      blockedBy: ['fire'],
      blockTurns: 2,
    },
    actions: [
      {
        kind: 'swing',
        chance: 0.25,
        cooldown: 2,
        damageMult: 0.5,
        telegraph: 'РАЗМАШИСТЫЙ УДАР',
      },
    ],
  },
  'black-knight': {
    type: 'black-knight',
    name: 'Чёрный рыцарь',
    hpMax: 72,
    damage: { n: 3, d: 8, bonus: 4 },
    defense: 7,
    dex: 11,
    accuracy: 5,
    vision: 9,
    moveEvery: 1,
    goldDrop: [20, 35],
    xpReward: 64,
    uniqueLootPool: ['bloodletter', 'dawnbreaker'],
    lootTable: [
      { itemId: 'potion-health', count: 1, chance: 0.1 },
      { itemId: 'potion-health-greater', count: 1, chance: 0.1 },
      { itemId: 'chainmail', count: 1, chance: 0.12 },
      { itemId: 'steel-sword', count: 1, chance: 0.1 },
      { itemId: 'iron-flail', count: 1, chance: 0.09 },
      { itemId: 'scroll-shield-of-faith', count: 1, chance: 0.08 },
    ],
    spritePaths: {
      idle: '/sprites/monsters/black-knight-idle.png',
      hit: '/sprites/monsters/black-knight-hit.png',
      attack: '/sprites/monsters/black-knight-attack.png',
    },
    idle2: '/sprites/monsters/black-knight-idle2.png',
    spriteScale: 1.1,
    meleeType: 'slashing',
    resists: { dark: RESIST, slashing: 25, lightning: WEAK },
    actions: [
      {
        kind: 'guard',
        chance: 0.25,
        cooldown: 2,
        defenseBonus: 4,
        counterDamageMult: 0.5,
        telegraph: 'ЧЁРНАЯ СТОЙКА',
      },
      {
        kind: 'heavy-strike',
        chance: 0.2,
        cooldown: 2,
        damageMult: 1.5,
        heavy: true,
        telegraph: 'КАЗНЯЩИЙ УДАР',
      },
    ],
  },

  'night-lady': {
    type: 'night-lady',
    name: 'Ночная леди',
    hpMax: 72,
    damage: { n: 2, d: 8, bonus: 6 },
    defense: 4,
    dex: 14,
    accuracy: 6,
    vision: 9,
    moveEvery: 1,
    goldDrop: [18, 32],
    xpReward: 58,
    lifesteal: 0.55,
    uniqueLootPool: ['serpent-fang', 'bloodletter'],
    lootTable: [
      { itemId: 'potion-mana', count: 1, chance: 0.1 },
      { itemId: 'potion-mana-greater', count: 1, chance: 0.1 },
      { itemId: 'cloak-of-evasion', count: 1, chance: 0.12 },
      { itemId: 'scroll-holy-bolt', count: 1, chance: 0.08 },
      { itemId: 'scroll-prayer-of-healing', count: 1, chance: 0.08 },
    ],
    spritePaths: {
      idle: '/sprites/monsters/night-lady-idle.png',
      hit: '/sprites/monsters/night-lady-hit.png',
      attack: '/sprites/monsters/night-lady-attack.png',
    },
    idle2: '/sprites/monsters/night-lady-idle2.png',
    spriteScale: 1.05,
    meleeType: 'piercing',
    resists: { dark: RESIST, poison: RESIST, light: WEAK },
    actions: [
      {
        kind: 'blood-bite',
        chance: 0.3,
        cooldown: 2,
        damageOverride: { n: 2, d: 8, bonus: 7 },
        damageType: 'piercing',
        lifesteal: 1,
        telegraph: 'КРОВАВЫЙ УКУС',
      },
    ],
    milestones: [
      {
        hpRatio: 0.5,
        banner: 'ЖАЖДА',
        log: 'Ночная леди впадает в жажду — вампиризм усиливается!',
        thirst: { lifesteal: 0.85, accuracyBonus: 1 },
      },
    ],
  },
  'labyrinth-minotaur': {
    type: 'labyrinth-minotaur',
    name: 'Минотавр Лабиринта',
    hpMax: 118,
    damage: { n: 3, d: 8, bonus: 6 },
    defense: 6,
    dex: 10,
    accuracy: 5,
    vision: 9,
    moveEvery: 1,
    goldDrop: [40, 70],
    xpReward: 100,
    maxStunTurns: 1,
    uniqueLootPool: ['bone-crusher', 'bloodletter', 'dawnbreaker'],
    lootTable: [
      { itemId: 'potion-health', count: 1, chance: 0.22 },
      { itemId: 'potion-health-greater', count: 1, chance: 0.16 },
      { itemId: 'warhammer', count: 1, chance: 0.15 },
      { itemId: 'ring-of-might', count: 1, chance: 0.11 },
      { itemId: 'curio-emerald-cluster', count: 1, chance: 0.11 },
    ],
    spritePaths: {
      idle: '/sprites/monsters/labyrinth-minotaur-idle.png',
      hit: '/sprites/monsters/labyrinth-minotaur-hit.png',
      attack: '/sprites/monsters/labyrinth-minotaur-attack.png',
    },
    idle2: '/sprites/monsters/labyrinth-minotaur-idle2.png',
    spriteScale: 1.1,
    meleeType: 'slashing',
    actions: [
      {
        kind: 'swing',
        chance: 0.27,
        cooldown: 2,
        damageMult: 0.48,
        telegraph: 'КРУГОВОЙ УДАР',
      },
      {
        kind: 'charge',
        chance: 0.31,
        cooldown: 2,
        heavy: true,
        damageOverride: { n: 3, d: 8, bonus: 8 },
        damageType: 'bludgeoning',
        ignoreDefense: false,
        offBalancePenalty: 3,
        telegraph: 'РАЗБЕГ',
      },
    ],
  },
  'crimson-sorcerer': {
    type: 'crimson-sorcerer',
    name: 'Багровый колдун',
    hpMax: 120,
    damage: { n: 2, d: 8, bonus: 4 },
    defense: 5,
    dex: 12,
    accuracy: 5,
    vision: 10,
    moveEvery: 1,
    goldDrop: [60, 100],
    xpReward: 125,
    backRank: true,
    ignoreDefense: true,
    lootTable: [
      { itemId: 'potion-mana', count: 2, chance: 0.55 },
      { itemId: 'archmage-staff', count: 1, chance: 0.2 },
      { itemId: 'void-staff', count: 1, chance: 0.24 },
      { itemId: 'circlet-of-intellect', count: 1, chance: 0.15 },
      { itemId: 'scroll-disintegrate', count: 1, chance: 0.16 },
    ],
    spritePaths: {
      idle: '/sprites/monsters/crimson-sorcerer-idle.png',
      hit: '/sprites/monsters/crimson-sorcerer-hit.png',
      attack: '/sprites/monsters/crimson-sorcerer-attack.png',
    },
    idle2: '/sprites/monsters/crimson-sorcerer-idle2.png',
    spriteScale: 1.05,
    meleeType: 'lightning',
    resists: { dark: RESIST, poison: STRONG_RESIST },
    actions: [
      {
        kind: 'curse',
        chance: 0.22,
        cooldown: 3,
        atkDebuff: 3,
        statusTurns: 2,
        telegraph: 'ПЕЧАТЬ СЛАБОСТИ',
      },
    ],
    milestones: [
      {
        hpRatio: 0.7,
        banner: 'ПРИЗЫВ ПАДАЛЬЩИКОВ',
        log: 'Багровый колдун призывает падальщиков!',
        summon: { type: 'kobold-scavenger', count: 2 },
      },
      {
        hpRatio: 0.5,
        banner: 'ПАНЦИРЬ РАСКРЫТ',
        log: 'Золотая маска раскрывается — панцирь открыт!',
        phase: {
          defense: 2,
          resists: { dark: RESIST, poison: STRONG_RESIST, light: WEAK },
          damage: { n: 2, d: 8, bonus: 5 },
          stormEvery: 3,
          stormDamage: { n: 2, d: 6, bonus: 3 },
          stormType: 'dark',
          stormTelegraph: 'БАГРОВАЯ БУРЯ',
        },
      },
    ],
  },
  skeleton: {
    type: 'skeleton',
    name: 'Скелет',
    hpMax: 22,
    damage: { n: 2, d: 6, bonus: 3 },
    defense: 2,
    dex: 8,
    accuracy: 4,
    vision: 9,
    moveEvery: 1,
    goldDrop: [4, 10],
    xpReward: 14,
    lootTable: [
      { itemId: 'rations', count: 1, chance: 0.14 },
      { itemId: 'potion-health', count: 1, chance: 0.16 },
      { itemId: 'potion-mana', count: 1, chance: 0.11 },
      { itemId: 'potion-health-greater', count: 1, chance: 0.05 },
      { itemId: 'silver-key', count: 1, chance: 0.08 },
      { itemId: 'scroll-smite', count: 1, chance: 0.05 },
      { itemId: 'curio-antique-coin', count: 1, chance: 0.08 },
    ],
    spritePaths: {
      idle: '/sprites/skeleton-idle.png',
      hit: '/sprites/skeleton-hit.png',
      attack: '/sprites/skeleton-attack.png',
    },
    // Bones: arrows slip between ribs (resist piercing), shatter under blunt
    // force (weak to bludgeoning); undead → immune to poison, seared by light.
    resists: { piercing: RESIST, bludgeoning: WEAK, poison: IMMUNE, light: WEAK },
    meleeType: 'slashing', // rusty blade
  },
  golem: {
    type: 'golem',
    name: 'Железный Голем',
    hpMax: 135,
    damage: { n: 3, d: 8, bonus: 6 },
    defense: 7,
    dex: 8,
    accuracy: 5,
    vision: 10,
    moveEvery: 1,
    goldDrop: [40, 80],
    xpReward: 90,
    lootTable: [
      { itemId: 'potion-health', count: 2, chance: 0.4 },
      { itemId: 'potion-health-greater', count: 1, chance: 0.18 },
      { itemId: 'iron-shield', count: 1, chance: 0.24 },
      { itemId: 'plate-armor', count: 1, chance: 0.13 },
      { itemId: 'bone-crusher', count: 1, chance: 0.2 },
      { itemId: 'amulet-of-vigor', count: 1, chance: 0.13 },
      { itemId: 'scroll-disintegrate', count: 1, chance: 0.1 },
      { itemId: 'scroll-resurrection', count: 1, chance: 0.09 },
    ],
    spritePaths: {
      idle: '/sprites/golem-idle.png',
      hit: '/sprites/golem-hit.png',
      attack: '/sprites/golem-attack.png',
    },
    // Iron hide turns blades aside (resist slashing/piercing), but conducts a
    // shock (weak to lightning); a construct → immune to poison.
    resists: { slashing: RESIST, piercing: RESIST, lightning: WEAK, poison: IMMUNE },
    meleeType: 'bludgeoning', // massive iron fists
    actions: [
      { kind: 'swing', chance: 0.35, damageMult: 0.5, telegraph: 'РАЗМАХ' },
      { kind: 'stun', chance: 0.23, statusChance: 0.3, statusTurns: 1, telegraph: 'ОГЛУШАЮЩИЙ УДАР' },
    ],
  },
  necromancer: {
    type: 'necromancer',
    name: 'Некромант',
    hpMax: 84,
    damage: { n: 2, d: 8, bonus: 4 },
    defense: 4,
    dex: 12,
    accuracy: 6,
    vision: 9,
    moveEvery: 1,
    goldDrop: [30, 55],
    xpReward: 80,
    backRank: true,
    lootTable: [
      { itemId: 'potion-mana', count: 1, chance: 0.28 },
      { itemId: 'potion-mana-greater', count: 1, chance: 0.14 },
      { itemId: 'potion-health', count: 1, chance: 0.18 },
      { itemId: 'runed-staff', count: 1, chance: 0.14 },
      { itemId: 'dawnbreaker', count: 1, chance: 0.1 },
      { itemId: 'scroll-arcane-blast', count: 1, chance: 0.1 },
      { itemId: 'scroll-chain-lightning', count: 1, chance: 0.09 },
      { itemId: 'silver-key', count: 1, chance: 0.08 },
    ],
    spritePaths: {
      idle: '/sprites/necromancer-idle.png',
      hit: '/sprites/necromancer-hit.png',
      attack: '/sprites/necromancer-attack.png',
    },
    // Steeped in death magic — shrugs off the dark, scorched by the light.
    resists: { dark: RESIST, light: WEAK, poison: STRONG_RESIST },
    actions: [
      { kind: 'summon', chance: 0.5, requires: 'summon-space', summonType: 'skeleton', summonCount: 2, telegraph: 'ПРИЗЫВ' },
    ],
  },
  goblin: {
    type: 'goblin',
    name: 'Гоблин',
    hpMax: 18,
    damage: { n: 2, d: 6, bonus: 3 },
    defense: 1,
    dex: 16,        // high DEX → wins initiative and dodges a lot
    accuracy: 4,
    vision: 9,
    moveEvery: 1,
    goldDrop: [6, 16],
    xpReward: 16,
    lootTable: [
      { itemId: 'silver-key', count: 1, chance: 0.1 },
      { itemId: 'potion-health', count: 1, chance: 0.16 },
      { itemId: 'kris-knife', count: 1, chance: 0.08 },
      { itemId: 'curio-rune-tablet', count: 1, chance: 0.07 },
    ],
    spritePaths: {
      idle: '/sprites/goblin-idle.png',
      hit: '/sprites/goblin-hit.png',
      attack: '/sprites/goblin-attack.png',
    },
    meleeType: 'piercing', // kris knife
    actions: [
      { kind: 'steal', chance: 0.4, requires: 'has-loot', telegraph: 'КРАЖА' },
    ],
  },
  rat: {
    type: 'rat',
    name: 'Крыса-бандит',
    hpMax: 12,
    damage: { n: 2, d: 4, bonus: 3 },
    defense: 0,
    dex: 14,
    accuracy: 3,
    vision: 6,
    moveEvery: 1,
    goldDrop: [1, 6],
    xpReward: 8,
    lootTable: [
      { itemId: 'rations', count: 1, chance: 0.14 },
      { itemId: 'curio-antique-coin', count: 1, chance: 0.05 },
      { itemId: 'scroll-venom-bolt', count: 1, chance: 0.03 },
    ],
    spritePaths: {
      idle: '/sprites/ratgangster_idle.png',
      hit: '/sprites/ratgangster_hit.png',
      attack: '/sprites/ratgangster_attack.png',
    },
    idle2: '/sprites/ratgangster_idle_2.png',
    meleeType: 'piercing',
    resists: { bludgeoning: WEAK },
  },
};

const IDLE2_CYCLE_MS = 2400;

function hashEnemyId(id: string): number {
  let h = 0;
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) | 0;
  return Math.abs(h);
}

/** Pick the billboard URL for a living/dead enemy at `now`. */
export function enemySpriteUrl(
  def: EnemyDef,
  state: EnemyState,
  opts: { dead: boolean; enemyId: string; now: number },
): string {
  if (opts.dead) return def.spritePaths.hit;
  if (state !== 'idle' || !def.idle2) return def.spritePaths[state];
  const phase = (opts.now + hashEnemyId(opts.enemyId) * 400) % IDLE2_CYCLE_MS;
  return phase < IDLE2_CYCLE_MS / 2 ? def.spritePaths.idle : def.idle2;
}

export function rollEnemyLoot(def: EnemyDef): { itemId: ItemId; count: number }[] {
  const drops: { itemId: ItemId; count: number }[] = [];
  if (def.uniqueLootPool?.length) {
    const pick = def.uniqueLootPool[Math.floor(Math.random() * def.uniqueLootPool.length)];
    drops.push({ itemId: pick, count: 1 });
  }
  if (!def.lootTable) return drops;
  for (const entry of def.lootTable) {
    if (Math.random() < entry.chance) {
      drops.push({ itemId: entry.itemId, count: entry.count });
    }
  }
  return filterStarterSpellScrolls(drops);
}

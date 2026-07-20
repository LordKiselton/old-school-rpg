import type { ItemId } from './items';
import type { Resists, DamageType } from '../combat/damage';
import { RESIST, STRONG_RESIST, WEAK, IMMUNE } from '../combat/damage';
import type { Dice } from '../combat/dice';

export type EnemyType = 'skeleton' | 'golem' | 'necromancer' | 'goblin' | 'rat';
export type EnemyState = 'idle' | 'hit' | 'attack';

/** Special-attack kinds an enemy can mix into its turn (beyond plain melee). */
export type EnemyActionKind = 'swing' | 'stun' | 'summon' | 'steal';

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
  /** Eligibility guard resolved by the engine (e.g. needs free summon tiles). */
  requires?: EnemyActionGuard;
  /** Banner / windup text. */
  telegraph?: string;
  /** "Heavy" action — becomes a 2-turn windup→strike when the telegraph
   *  mechanic is enabled. DORMANT for now (see ENEMY_TELEGRAPH in state). */
  heavy?: boolean;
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
  spritePaths: Record<EnemyState, string>;
  /** Optional second idle pose (breathing / fidget). Cycles when state is `idle`. */
  idle2?: string;
  /** Damage-type resistances (%). +ve reduces, −ve = vulnerability. */
  resists?: Resists;
  /** Physical sub-type this enemy's melee deals (slashing/piercing/bludgeoning).
   *  Lets hero resist-gear matter against specific foes. Default 'physical'. */
  meleeType?: DamageType;
  /** Special-attack repertoire (see EnemyAction). Absent = plain melee only. */
  actions?: EnemyAction[];
  /** A back-line caster: prefers to hang back, only taking a front slot when
   *  there aren't enough other enemies to fill the line. */
  backRank?: boolean;
}

export const ENEMIES: Record<EnemyType, EnemyDef> = {
  skeleton: {
    type: 'skeleton',
    name: 'Скелет',
    hpMax: 22,
    damage: { n: 2, d: 4, bonus: 2 },
    defense: 2,
    dex: 8,
    accuracy: 4,
    vision: 9,
    moveEvery: 1,
    goldDrop: [4, 10],
    xpReward: 14,
    lootTable: [
      { itemId: 'rations', count: 1, chance: 0.4 },
      { itemId: 'potion-health', count: 1, chance: 0.25 },
      { itemId: 'potion-mana', count: 1, chance: 0.12 },
      { itemId: 'dagger', count: 1, chance: 0.08 },
      { itemId: 'mace', count: 1, chance: 0.06 },
      { itemId: 'leather-armor', count: 1, chance: 0.05 },
      { itemId: 'oak-wand', count: 1, chance: 0.04 },
      { itemId: 'silver-key', count: 1, chance: 0.06 },
      { itemId: 'scroll-smite', count: 1, chance: 0.03 },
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
    damage: { n: 3, d: 6, bonus: 4 },
    defense: 7,
    dex: 8,
    accuracy: 5,
    vision: 10,
    moveEvery: 1,
    goldDrop: [40, 80],
    xpReward: 90,
    lootTable: [
      { itemId: 'potion-health', count: 2, chance: 0.6 },
      { itemId: 'iron-shield', count: 1, chance: 0.3 },
      { itemId: 'warhammer', count: 1, chance: 0.18 },
      { itemId: 'chainmail', count: 1, chance: 0.15 },
      { itemId: 'amulet-of-vigor', count: 1, chance: 0.12 },
      { itemId: 'archmage-staff', count: 1, chance: 0.08 },
      { itemId: 'scroll-disintegrate', count: 1, chance: 0.1 },
      { itemId: 'scroll-resurrection', count: 1, chance: 0.1 },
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
      { kind: 'swing', chance: 0.35, heavy: true, telegraph: 'РАЗМАХ' },
      { kind: 'stun', chance: 0.23, heavy: true, telegraph: 'ОГЛУШАЮЩИЙ УДАР' },
    ],
  },
  necromancer: {
    type: 'necromancer',
    name: 'Некромант',
    hpMax: 84,
    damage: { n: 2, d: 6, bonus: 3 },
    defense: 4,
    dex: 12,
    accuracy: 6,
    vision: 9,
    moveEvery: 1,
    goldDrop: [30, 55],
    xpReward: 80,
    backRank: true,
    lootTable: [
      { itemId: 'potion-mana', count: 1, chance: 0.45 },
      { itemId: 'potion-health', count: 1, chance: 0.3 },
      { itemId: 'oak-wand', count: 1, chance: 0.12 },
      { itemId: 'scroll-venom-bolt', count: 1, chance: 0.18 },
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
      { kind: 'summon', chance: 0.5, requires: 'summon-space', heavy: true, telegraph: 'ПРИЗЫВ' },
    ],
  },
  goblin: {
    type: 'goblin',
    name: 'Гоблин',
    hpMax: 18,
    damage: { n: 1, d: 6, bonus: 1 },
    defense: 1,
    dex: 16,        // high DEX → wins initiative and dodges a lot
    accuracy: 4,
    vision: 9,
    moveEvery: 1,
    goldDrop: [6, 16],
    xpReward: 16,
    lootTable: [
      { itemId: 'silver-key', count: 1, chance: 0.1 },
      { itemId: 'potion-health', count: 1, chance: 0.2 },
      { itemId: 'kris-knife', count: 1, chance: 0.1 },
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
    damage: { n: 1, d: 4, bonus: 0 },
    defense: 0,
    dex: 14,
    accuracy: 3,
    vision: 6,
    moveEvery: 1,
    goldDrop: [1, 6],
    xpReward: 8,
    lootTable: [
      { itemId: 'rations', count: 1, chance: 0.15 },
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
  if (!def.lootTable) return [];
  const drops: { itemId: ItemId; count: number }[] = [];
  for (const entry of def.lootTable) {
    if (Math.random() < entry.chance) {
      drops.push({ itemId: entry.itemId, count: entry.count });
    }
  }
  return drops;
}

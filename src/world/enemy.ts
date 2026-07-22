import type { EnemyActionKind, EnemyState, EnemyType } from '../data/enemies';
import { ENEMIES } from '../data/enemies';
import type { Dice } from '../combat/dice';
import type { Resists } from '../combat/damage';

export interface Enemy {
  id: string;
  type: EnemyType;
  x: number;
  y: number;
  hp: number;
  hpMax: number;
  defense: number;
  dex: number;
  accuracy: number;
  state: EnemyState;
  diedAt: number | null;
  promotedAt: number | null;
  /** True once the enemy has spotted the party and started hunting. */
  aggro: boolean;
  /** When aggro flipped on (for the brief "!" alert tell). */
  aggroAt: number | null;
  /** Enemy-turns counted toward its next move (cadence via moveEvery). */
  moveTick: number;
  /** Active slide tween between tiles (origin + start time), for rendering. */
  move: { fromX: number; fromY: number; t0: number; duration: number } | null;
  /** Transient attack lunge: a world-space delta (toward the party) pulsed
   *  0→peak→0 over `dur`, so the enemy surges forward on its strike and pulls
   *  back. Sprite, HP bar and floating numbers all follow (shared via
   *  enemyVisualPos). Null = not lunging. */
  lunge?: { t0: number; dur: number; dvx: number; dvy: number } | null;
  /** Rounds the enemy is stunned for (skips that many turns). 0 = none.
   *  Combat-transient — mage frost/holy spells set it. */
  stunned: number;
  /** Active poison: ticks `power` damage at the start of its turn for `turns`
   *  more rounds. Null = not poisoned. */
  poison: { turns: number; power: number } | null;
  /** Conjured mid-fight by a necromancer — grants no XP/loot (anti-farm). */
  summoned?: boolean;
  /** Items a goblin has pilfered from the party — returned when it's killed. */
  stolenItems?: { itemId: import('../data/items').ItemId; count: number }[];
  /** Remaining own turns before each special can be selected again. */
  actionCooldowns: Partial<Record<EnemyActionKind, number>>;
  /** Activations in the current fight, for actions with a use cap. */
  actionUses: Partial<Record<EnemyActionKind, number>>;
  /** A breakable defensive shell has been removed for the rest of the fight. */
  shellBroken: boolean;
  /** Own turns of regeneration suppression remaining. */
  regenBlockedTurns: number;
  /** Temporary defense granted by an active guard stance. */
  guardBonus: number;
  /** The next landed hero melee attack triggers an immediate counter. */
  counterReady: boolean;
  /** Heavy action announced on the previous turn, with its locked target. */
  windup: { action: EnemyActionKind; targetId: string } | null;
  /** Temporary defense modifier (e.g. minotaur off-balance). Cleared on own turn. */
  tempDefenseMod: number;
  /** Phase index after milestone transitions (0 = base form). */
  phase: number;
  /** Own turns spent in the current phase (drives storm cadence). */
  phaseTurn: number;
  /** HP ratios of milestones already fired this fight. */
  milestonesFired: number[];
  /** Optional damage override after a phase change. */
  damageOverride: Dice | null;
  /** Optional resist override after a phase change. */
  resistsOverride: Resists | null;
  /** True after the slime split threshold has fired (even if 0 offspring). */
  splitUsed: boolean;
  /** Active lifesteal fraction override (e.g. night-lady thirst). */
  lifestealOverride: number | null;
}

export function makeEnemy(type: EnemyType, x: number, y: number, summoned = false): Enemy {
  const def = ENEMIES[type];
  return {
    id: Math.random().toString(36).slice(2, 10),
    type,
    x,
    y,
    hp: def.hpMax,
    hpMax: def.hpMax,
    defense: def.defense,
    dex: def.dex,
    accuracy: def.accuracy,
    state: 'idle',
    diedAt: null,
    promotedAt: null,
    aggro: false,
    aggroAt: null,
    moveTick: 0,
    move: null,
    stunned: 0,
    poison: null,
    summoned,
    actionCooldowns: {},
    actionUses: {},
    shellBroken: false,
    regenBlockedTurns: 0,
    guardBonus: 0,
    counterReady: false,
    windup: null,
    tempDefenseMod: 0,
    phase: 0,
    phaseTurn: 0,
    milestonesFired: [],
    damageOverride: null,
    resistsOverride: null,
    splitUsed: false,
    lifestealOverride: null,
  };
}

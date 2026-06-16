import type { EnemyState, EnemyType } from '../data/enemies';
import { ENEMIES } from '../data/enemies';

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
  };
}

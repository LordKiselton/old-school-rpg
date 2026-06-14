import type { EnemyState, EnemyType } from '../data/enemies';
import { ENEMIES } from '../data/enemies';

export interface Enemy {
  id: string;
  type: EnemyType;
  x: number;
  y: number;
  hp: number;
  hpMax: number;
  attack: number;
  defense: number;
  dex: number;
  accuracy: number;
  state: EnemyState;
  diedAt: number | null;
  promotedAt: number | null;
}

export function makeEnemy(type: EnemyType, x: number, y: number): Enemy {
  const def = ENEMIES[type];
  return {
    id: Math.random().toString(36).slice(2, 10),
    type,
    x,
    y,
    hp: def.hpMax,
    hpMax: def.hpMax,
    attack: def.attack,
    defense: def.defense,
    dex: def.dex,
    accuracy: def.accuracy,
    state: 'idle',
    diedAt: null,
    promotedAt: null,
  };
}

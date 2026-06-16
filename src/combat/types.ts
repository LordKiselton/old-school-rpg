export type CombatantKind = 'hero' | 'enemy';

export interface CombatantRef {
  kind: CombatantKind;
  id: string;
}

export type HeroAction = 'attack' | 'defend' | 'cast' | 'use-item';

export interface CombatLogEntry {
  text: string;
  kind: 'info' | 'damage' | 'miss' | 'crit' | 'death' | 'round' | 'spell' | 'heal';
}

export interface PendingAction {
  actor: CombatantRef;
  /** Single target (attack, single-target spell, defend = null). */
  target: CombatantRef | null;
  /** Multi-target list for AOE spells (e.g., fireball). */
  targets?: CombatantRef[];
  action: HeroAction;
  /** Spell id when action === 'cast'. */
  spellId?: string;
  /** Enemy attack variant: 'swing' = hits all heroes, 'stun' = may stun the
   *  target, 'summon' = conjure reinforcements (necromancer). Undefined /
   *  'normal' = ordinary single-target strike. */
  attackKind?: 'normal' | 'swing' | 'stun' | 'summon' | 'steal';
  startedAt: number;
  applyAt: number;
  endAt: number;
  resolved: boolean;
}

import type { VfxEffect } from './vfx';
import type { InventoryStack } from '../data/items';

export interface CombatSlot {
  x: number;
  y: number;
  enemyId: string | null;
}

export interface CombatLoot {
  gold: number;
  xp: number;
  items: InventoryStack[];
  promotions: { name: string; level: number }[];
}

export interface CombatState {
  enemyIds: string[];
  turnOrder: CombatantRef[];
  activeIdx: number;
  round: number;
  /** True when this fight began as an ambush (enemies closed in from behind) —
   *  they got an initiative edge; drives the banner / log. */
  surprise: boolean;
  log: CombatLogEntry[];
  pending: PendingAction | null;
  awaitingHero: boolean;
  ended: 'victory' | 'wipe' | null;
  vfx: VfxEffect[];
  frontSlots: CombatSlot[];
  waitingIds: string[];
  startedAt: number;
  loot: CombatLoot;
}

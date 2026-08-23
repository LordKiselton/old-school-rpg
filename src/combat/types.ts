import type { EnemyActionKind } from '../data/enemies';
import type { AttackOutcome } from './engine';

export type CombatantKind = 'hero' | 'enemy';

export interface CombatantRef {
  kind: CombatantKind;
  id: string;
}

export type HeroAction = 'attack' | 'defend' | 'inspect' | 'mark' | 'cleanse' | 'cast' | 'use-item';

/** Multi-phase minotaur charge animation (execution turn only). */
export type ChargePhase = 'pump1' | 'back' | 'strike';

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
  /** Enemy attack variant; undefined / `normal` is the basic strike. */
  attackKind?: 'normal' | EnemyActionKind | 'counter';
  /** Set during labyrinth-minotaur charge execution phases. */
  chargePhase?: ChargePhase;
  startedAt: number;
  applyAt: number;
  endAt: number;
  resolved: boolean;
}

import type { VfxEffect } from './vfx';
import type { InventoryStack } from '../data/items';
import type { Attribute } from '../data/classes';

export interface CombatSlot {
  x: number;
  y: number;
  enemyId: string | null;
}

export interface LevelUpDiff {
  heroId: string;
  name: string;
  fromLevel: number;
  toLevel: number;
  attrDeltas: Partial<Record<Attribute, number>>;
  hpMaxDelta: number;
  manaMaxDelta: number;
  freePointsGained: number;
}

export interface CombatLoot {
  gold: number;
  xp: number;
  items: InventoryStack[];
  /** Combat-log lines only — UI uses levelUps after victory closes. */
  promotions: { name: string; level: number }[];
  levelUps: LevelUpDiff[];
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
  /** Rogue hunter's mark — one foe; party gets hit/damage bonus while active. */
  hunterMark: { enemyId: string; turns: number } | null;
  /** Lab sandbox: no enemy turns / wipe / victory. */
  labMode?: boolean;
  /** Which lab UI — spell free-cast vs enemy showcase. */
  labKind?: 'spell' | 'enemy';
  /** Pre-rolled guard counter — waits for the hero swing to finish, then animates. */
  queuedCounter?: {
    enemyId: string;
    heroId: string;
    outcome: AttackOutcome;
  } | null;
  /** Active counter strike — damage applies on the counter pending's applyAt. */
  counterStrike?: {
    enemyId: string;
    heroId: string;
    outcome: AttackOutcome;
  } | null;
}

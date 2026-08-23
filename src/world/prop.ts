import type { PropType, ChestTier } from '../data/props';
import type { ItemId } from '../data/items';

export interface Prop {
  id: string;
  type: PropType;
  x: number;
  y: number;
  /** Chest lid is open (loot may still be inside until `looted`). */
  opened?: boolean;
  /** Chest loot was taken — show empty open sprite. */
  looted?: boolean;
  // --- Door fields (type === 'door') ---
  /** Normal door is locked — opens with a silver key, lockpicking, or force. */
  doorLocked?: boolean;
  /** A botched lockpick jammed the door lock — no more picking, only force. */
  doorJammed?: boolean;
  /** Quest door — opens ONLY with its specific key (`keyId`); no pick/bash. */
  questDoor?: boolean;
  /** The item that opens this door (the silver key for normal locked doors is
   *  implicit; quest doors name their unique key here). */
  keyId?: ItemId;
  /** Chest is locked — needs a rogue's lockpick (DEX check) to open. */
  locked?: boolean;
  /** Chest is trapped — needs disarming, or it bites when opened. */
  trapped?: boolean;
  /** Trap has been disarmed (or already sprung) — safe to open. */
  disarmed?: boolean;
  /** A botched lockpick jammed the lock — no more picking, but it can still
   *  be smashed open by force (STR check). */
  lockBroken?: boolean;
  /** Reward tier of this chest (drives loot quality). */
  lootTier?: ChestTier;
}

export interface PropInit {
  locked?: boolean;
  trapped?: boolean;
  lootTier?: ChestTier;
  doorLocked?: boolean;
  questDoor?: boolean;
  keyId?: ItemId;
}

export function makeProp(type: PropType, x: number, y: number, init?: PropInit): Prop {
  const isDoor = type === 'door';
  return {
    id: Math.random().toString(36).slice(2, 10),
    type,
    x,
    y,
    opened: type === 'chest' || isDoor ? false : undefined,
    locked: type === 'chest' ? init?.locked : undefined,
    trapped: type === 'chest' ? init?.trapped : undefined,
    lootTier: type === 'chest' ? init?.lootTier ?? 'common' : undefined,
    disarmed: false,
    doorLocked: isDoor ? init?.doorLocked : undefined,
    questDoor: isDoor ? init?.questDoor : undefined,
    keyId: isDoor ? init?.keyId : undefined,
  };
}

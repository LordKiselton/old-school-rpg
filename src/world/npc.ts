import type { NpcId } from '../data/npcs';

/** A world NPC instance — like an enemy (position, can slide, can turn hostile)
 *  but talks instead of fights by default. */
export interface Npc {
  id: string;
  type: NpcId;
  x: number;
  y: number;
  /** Active slide tween between tiles (story NPCs approaching), for rendering. */
  move: { fromX: number; fromY: number; t0: number; duration: number } | null;
  /** Left/vanished after a conversation — no longer rendered or interactive. */
  gone?: boolean;
  /** Turned into an enemy (uses its def's statblock). */
  hostile?: boolean;
  /** Greeted at least once — stops the proximity auto-trigger from re-firing. */
  talkedTo?: boolean;
}

export function makeNpc(type: NpcId, x: number, y: number): Npc {
  return { id: Math.random().toString(36).slice(2, 10), type, x, y, move: null };
}

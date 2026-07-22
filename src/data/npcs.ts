import type { EnemyType } from './enemies';

export type NpcId = 'bayun';

export interface NpcDef {
  id: NpcId;
  name: string;
  /** Billboard sprite (rendered in the world like an enemy/prop). */
  sprite: string;
  /** Optional second idle frame for a 2-frame breathe loop. */
  idle2?: string;
  /** Dialogue graph that opens on interaction. */
  dialogueId: string;
  /** Statblock used if the NPC turns hostile. Omit → can't be fought (yet). */
  enemyType?: EnemyType;
  /** 'approach' = auto-greets on an orthogonal neighbor tile (story/quest NPCs);
   *  'idle' = only reacts to a tap while orthogonally adjacent. */
  behavior: 'idle' | 'approach';
  /** Default fate after a conversation; a dialogue `leave` effect overrides. */
  afterTalk: 'stay' | 'leave';
}

export const NPCS: Record<NpcId, NpcDef> = {
  bayun: {
    id: 'bayun',
    name: 'Кот Баюн',
    sprite: '/sprites/npcs/bayun-idle.png',
    idle2: '/sprites/npcs/bayun-idle2.png',
    dialogueId: 'bayun',
    // No combat sprites yet → no enemyType, so he can't be fought for now.
    behavior: 'approach',
    afterTalk: 'stay',
  },
};

const IDLE2_CYCLE_MS = 2400;

function hashNpcId(id: string): number {
  let h = 0;
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) | 0;
  return Math.abs(h);
}

/** Billboard URL for a living NPC at `now` (idle ↔ idle2 breathe). */
export function npcSpriteUrl(def: NpcDef, opts: { npcId: string; now: number }): string {
  if (!def.idle2) return def.sprite;
  const phase = (opts.now + hashNpcId(opts.npcId) * 400) % IDLE2_CYCLE_MS;
  return phase < IDLE2_CYCLE_MS / 2 ? def.sprite : def.idle2;
}

import type { EnemyType } from './enemies';

export type NpcId = 'bayun';

export interface NpcDef {
  id: NpcId;
  name: string;
  /** Billboard sprite (rendered in the world like an enemy/prop). */
  sprite: string;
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
    sprite: '/sprites/bayun=cat=npc.png',
    dialogueId: 'bayun',
    // No combat sprites yet → no enemyType, so he can't be fought for now.
    behavior: 'approach',
    afterTalk: 'stay',
  },
};

/**
 * Dungeon proximity cues: optional per-type presence SFX for nearby enemies.
 * Plays through walls (soft occlusion), volume by Chebyshev distance, stereo
 * pan by facing — silenced in combat / cutscenes / dialogue.
 */
import { useEffect } from 'react';
import { useGame, angleForFacing } from '../engine/state';
import {
  isSfxBound,
  playMonsterPresenceSfx,
} from '../engine/audio';
import { monsterPresenceSfxId } from '../data/audio-catalog';
import { hasLineOfSight } from '../world/los';

/** Hear radius in tiles (Chebyshev / king-move). */
const PRESENCE_RADIUS = 11;
/** Random gap between cues for one enemy — sparse so the dungeon breathes. */
const INTERVAL_MS: [number, number] = [20000, 40000];
/** Cap overlapping presence one-shots. */
const MAX_VOICES = 1;
const TICK_MS = 320;
/** Soften cues when the foe is behind the party. */
const REAR_ATTEN = 0.55;
/** No LOS (around a corner / through wall) — still audible, but muffled. */
const OCCLUSION_ATTEN = 0.32;

type Sched = { nextAt: number };
const schedules = new Map<string, Sched>();
let activeVoices = 0;
const boundCache = new Map<string, boolean>();

function randInterval(): number {
  const [lo, hi] = INTERVAL_MS;
  return lo + Math.random() * (hi - lo);
}

function chebyshev(ax: number, ay: number, bx: number, by: number): number {
  return Math.max(Math.abs(ax - bx), Math.abs(ay - by));
}

function volumeForDist(dist: number): number {
  if (dist > PRESENCE_RADIUS) return 0;
  const t = (PRESENCE_RADIUS - dist) / PRESENCE_RADIUS;
  // Squared falloff — edge of hearing is a whisper.
  return 0.07 + 0.93 * (t * t);
}

/** Stereo pan (−1 left … +1 right) relative to party facing. */
function panFor(
  partyX: number,
  partyY: number,
  facing: 0 | 1 | 2 | 3,
  enemyX: number,
  enemyY: number,
): { pan: number; rear: boolean } {
  const facingAng = angleForFacing(facing);
  const dx = enemyX - partyX;
  const dy = enemyY - partyY;
  if (dx === 0 && dy === 0) return { pan: 0, rear: false };
  const targetAng = Math.atan2(dy, dx);
  let rel = targetAng - facingAng;
  while (rel > Math.PI) rel -= Math.PI * 2;
  while (rel < -Math.PI) rel += Math.PI * 2;
  return { pan: Math.sin(rel), rear: Math.abs(rel) > Math.PI * 0.5 };
}

function typeBound(type: string): boolean {
  const id = monsterPresenceSfxId(type);
  if (boundCache.get(id) === true) return true;
  const hit = isSfxBound(id);
  // Only cache positives — manifest may still be loading on first ticks.
  if (hit) boundCache.set(id, true);
  return hit;
}

function clearSchedules(): void {
  schedules.clear();
}

export function PresenceDirector() {
  const scene = useGame((s) => s.scene);

  useEffect(() => {
    if (scene !== 'dungeon') {
      clearSchedules();
      return;
    }

    const tick = () => {
      const s = useGame.getState();
      if (s.scene !== 'dungeon') {
        clearSchedules();
        return;
      }
      // Exploration only — combat / talk / cutscene mute presence.
      if (s.combat || s.dialogue || s.pendingCutscene || s.pendingDemoComplete) {
        clearSchedules();
        return;
      }

      const now = performance.now();
      const px = s.logical.x;
      const py = s.logical.y;
      const facing = s.logical.facing;
      const map = s.map;
      const alive = s.enemies.filter((e) => e.hp > 0 && e.diedAt == null);
      const seen = new Set<string>();

      // Closest first so voice budget goes to the scariest tell.
      const candidates = alive
        .map((e) => ({ e, dist: chebyshev(px, py, e.x, e.y) }))
        .filter(({ e, dist }) => dist <= PRESENCE_RADIUS && typeBound(e.type))
        .sort((a, b) => a.dist - b.dist);

      for (const { e, dist } of candidates) {
        seen.add(e.id);
        let sched = schedules.get(e.id);
        if (!sched) {
          // Stagger first cue so a pack doesn't all chirp on the same frame.
          sched = { nextAt: now + randInterval() * (0.35 + Math.random() * 0.4) };
          schedules.set(e.id, sched);
        }
        if (now < sched.nextAt) continue;
        if (activeVoices >= MAX_VOICES) {
          sched.nextAt = now + 600 + Math.random() * 800;
          continue;
        }

        const vol = volumeForDist(dist);
        const { pan, rear } = panFor(px, py, facing, e.x, e.y);
        const occluded = !map || !hasLineOfSight(map, px, py, e.x, e.y);
        const scale = vol
          * (rear ? REAR_ATTEN : 1)
          * (occluded ? OCCLUSION_ATTEN : 1);
        if (playMonsterPresenceSfx(e.type, { volumeScale: scale, pan })) {
          activeVoices += 1;
          window.setTimeout(() => {
            activeVoices = Math.max(0, activeVoices - 1);
          }, 2500);
        }
        sched.nextAt = now + randInterval();
      }

      for (const id of [...schedules.keys()]) {
        if (!seen.has(id)) schedules.delete(id);
      }
    };

    const id = window.setInterval(tick, TICK_MS);
    tick();
    return () => {
      window.clearInterval(id);
      clearSchedules();
    };
  }, [scene]);

  return null;
}

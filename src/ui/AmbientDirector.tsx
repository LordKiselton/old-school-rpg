/**
 * Sparse dungeon ambience one-shots (rat squeak, distant falls, …).
 * Random pan biased to the sides + quiet volume so cues feel far away.
 */
import { useEffect } from 'react';
import { useGame } from '../engine/state';
import { isSfxBound, playSfxSpatial } from '../engine/audio';

const SLOT = 'dungeon_ambient';
/** Long gaps — should not compete with monster presence (20–40s). */
const INTERVAL_MS: [number, number] = [90000, 180000];
const TICK_MS = 1000;

let nextAt = 0;

function randBetween(lo: number, hi: number): number {
  return lo + Math.random() * (hi - lo);
}

/** Prefer hard L/R (|pan| ≥ 0.55) so the cue reads as off to the side. */
function farPan(): number {
  const sign = Math.random() < 0.5 ? -1 : 1;
  return sign * randBetween(0.55, 1);
}

/** Quiet / distant — rarely near full presence volume. */
function farVolume(): number {
  // Bias quiet: mostly 0.12–0.28, occasional 0.35.
  const u = Math.random();
  if (u < 0.75) return randBetween(0.12, 0.26);
  return randBetween(0.26, 0.38);
}

export function AmbientDirector() {
  const scene = useGame((s) => s.scene);

  useEffect(() => {
    if (scene !== 'dungeon') {
      nextAt = 0;
      return;
    }

    // Don't fire immediately on enter — settle into the dungeon first.
    nextAt = performance.now() + randBetween(INTERVAL_MS[0] * 0.4, INTERVAL_MS[1] * 0.6);

    const tick = () => {
      const s = useGame.getState();
      if (s.scene !== 'dungeon') {
        nextAt = 0;
        return;
      }
      if (s.combat || s.dialogue || s.pendingCutscene || s.pendingDemoComplete || s.campfirePromptId || s.restBeatCampfireId) {
        // Push the cue out so it doesn't pile up under a long fight.
        nextAt = Math.max(nextAt, performance.now() + 8000);
        return;
      }
      if (!isSfxBound(SLOT)) return;

      const now = performance.now();
      if (now < nextAt) return;

      playSfxSpatial(SLOT, { volumeScale: farVolume(), pan: farPan() });
      nextAt = now + randBetween(INTERVAL_MS[0], INTERVAL_MS[1]);
    };

    const id = window.setInterval(tick, TICK_MS);
    return () => {
      window.clearInterval(id);
      nextAt = 0;
    };
  }, [scene]);

  return null;
}

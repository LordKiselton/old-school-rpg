/**
 * Orchestrated audio transitions — victory stinger → level up → dungeon BGM,
 * campfire rest → dungeon BGM. Uses tracked SFX in audio.ts.
 */
import {
  cancelPendingMusicResume,
  clearPendingFlowMusic,
  fadeOutSfxTag,
  playSfx,
  playTrackedSfx,
  requestMusicWhenFlowReady,
  setMusicFlowBlocked,
  waitForSfxTagEnd,
  whenSfxEnds,
  type SfxFlowTag,
} from './audio';

export type AudioFlow = 'idle' | 'victory_stinger' | 'level_up' | 'campfire_rest';

const STINGER_FADE_MS = 280;
const REST_DUNGEON_PAUSE_MS = 80;
const LOOT_STAGGER_MS = 120;

let flow: AudioFlow = 'idle';
/** Bumped on interrupt — stale async handlers must not resume dungeon BGM. */
let flowEpoch = 0;

function setFlow(next: AudioFlow) {
  flow = next;
  const blocked = next !== 'idle';
  setMusicFlowBlocked(blocked);
}

function tryFinishFlowMusic(musicId: 'dungeon', epoch: number) {
  if (epoch !== flowEpoch) return;
  setFlow('idle');
  requestMusicWhenFlowReady(musicId);
}

/**
 * Scene changed (new combat, menu, …) — cancel deferred BGM and duck narrated SFX.
 * Does not affect victory/wipe overlays in the same fight (MusicDirector skips this).
 */
export function interruptAudioFlow(opts?: { fadeStingerMs?: number }) {
  flowEpoch += 1;
  cancelPendingMusicResume();
  clearPendingFlowMusic();
  void fadeOutSfxTag('stinger', opts?.fadeStingerMs ?? 120);
  void fadeOutSfxTag('celebration', 80);
  void fadeOutSfxTag('rest', 80);
  if (flow !== 'idle') setFlow('idle');
}

export function getAudioFlow(): AudioFlow {
  return flow;
}

/** Combat victory — stinger replaces combat bed until flow completes. */
export function beginVictoryStinger() {
  cancelPendingMusicResume();
  clearPendingFlowMusic();
  setFlow('victory_stinger');
  playTrackedSfx('stinger_victory', 'stinger');
}

/** Optional loot chime shortly after victory stinger starts. */
export function playVictoryLootGain() {
  window.setTimeout(() => playSfx('loot_gain'), LOOT_STAGGER_MS);
}

/** Party wipe — stinger then dungeon explore. */
export function beginWipeStinger() {
  cancelPendingMusicResume();
  clearPendingFlowMusic();
  setFlow('victory_stinger');
  const epoch = flowEpoch;
  const el = playTrackedSfx('stinger_wipe', 'stinger');
  void (async () => {
    if (el) await whenSfxEnds(el);
    else await waitForSfxTagEnd('stinger', 8000);
    tryFinishFlowMusic('dungeon', epoch);
  })();
}

/** Victory haul dismissed — dungeon music only when no level-up modal follows. */
export function onVictoryHaulDismissed(hasLevelUp: boolean) {
  cancelPendingMusicResume();
  if (hasLevelUp) return;
  const epoch = flowEpoch;
  void (async () => {
    await waitForSfxTagEnd('stinger', 12000);
    tryFinishFlowMusic('dungeon', epoch);
  })();
}

/** Level-up modal enter — duck victory stinger, play level_up, then dungeon bed. */
export async function runLevelUpSound(): Promise<void> {
  cancelPendingMusicResume();
  const epoch = flowEpoch;
  await fadeOutSfxTag('stinger', STINGER_FADE_MS);
  if (epoch !== flowEpoch) return;
  setFlow('level_up');
  const el = playTrackedSfx('level_up', 'celebration');
  if (el) await whenSfxEnds(el);
  if (epoch !== flowEpoch) return;
  tryFinishFlowMusic('dungeon', epoch);
}

/** Campfire rest — keep campfire bed, play rest SFX, then hand off to dungeon. */
export async function runCampfireRestSound(): Promise<void> {
  cancelPendingMusicResume();
  const epoch = flowEpoch;
  setFlow('campfire_rest');
  const el = playTrackedSfx('campfire_rest', 'rest');
  if (el) await whenSfxEnds(el);
  else await waitForSfxTagEnd('rest', 6000);
  if (epoch !== flowEpoch) return;
  await new Promise((r) => window.setTimeout(r, REST_DUNGEON_PAUSE_MS));
  if (epoch !== flowEpoch) return;
  tryFinishFlowMusic('dungeon', epoch);
}

/** Reset flow state (menu / new game). */
export function resetAudioFlow() {
  flowEpoch += 1;
  cancelPendingMusicResume();
  clearPendingFlowMusic();
  void fadeOutSfxTag('stinger', 80);
  void fadeOutSfxTag('celebration', 80);
  void fadeOutSfxTag('rest', 80);
  setFlow('idle');
}

export type { SfxFlowTag };

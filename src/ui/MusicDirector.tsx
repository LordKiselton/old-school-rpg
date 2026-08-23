import { useEffect, useReducer } from 'react';
import { useGame } from '../engine/state';
import { useSettings } from '../engine/settings';
import {
  isMusicFlowBlocked,
  musicTrackForScene,
  setMusic,
  setMusicEnabled,
  setMusicSceneGuard,
  subscribeMusicFlow,
  type MusicId,
} from '../engine/audio';
import { interruptAudioFlow } from '../engine/audio-flow';

/** Keeps the music bus in sync with scene + settings. Mount once at app root. */
export function MusicDirector() {
  const scene = useGame((s) => s.scene);
  const combatEnded = useGame((s) => s.combat?.ended ?? null);
  const campfireOpen = useGame((s) => s.campfirePromptId != null);
  const restBeat = useGame((s) => s.restBeatCampfireId != null);
  const campfireBed = campfireOpen || restBeat;
  const music = useSettings((s) => s.music);
  const [, resync] = useReducer((n: number) => n + 1, 0);

  useEffect(() => {
    setMusicSceneGuard(() => useGame.getState().scene);
  }, []);

  useEffect(() => {
    setMusicEnabled(music);
  }, [music]);

  useEffect(() => subscribeMusicFlow(resync), []);

  useEffect(() => {
    const activeCombat = scene === 'combat' && combatEnded == null;
    const menuLike = scene === 'start' || scene === 'creation' || scene === 'map-editor';

    // New fight or menu — abort stale victory/rest handoffs so they can't
    // override combat/menu beds after the player moved on.
    if (activeCombat) {
      interruptAudioFlow({ fadeStingerMs: 100 });
    } else if (menuLike) {
      interruptAudioFlow({ fadeStingerMs: 60 });
    }

    if (campfireBed && scene === 'dungeon') {
      setMusic('campfire');
      return;
    }

    let track: MusicId | null = musicTrackForScene(scene);

    if (scene === 'combat' && (combatEnded === 'victory' || combatEnded === 'wipe')) {
      track = null;
    }

    if (scene === 'dungeon' && !campfireBed && isMusicFlowBlocked()) {
      return;
    }

    setMusic(track);
  }, [scene, combatEnded, campfireBed, resync]);

  return null;
}

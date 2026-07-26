import { useEffect } from 'react';
import { useGame } from '../engine/state';
import { useSettings } from '../engine/settings';
import { musicTrackForScene, setMusic, setMusicEnabled, type MusicId } from '../engine/audio';

/** Keeps the music bus in sync with scene + settings. Mount once at app root. */
export function MusicDirector() {
  const scene = useGame((s) => s.scene);
  const combatEnded = useGame((s) => s.combat?.ended ?? null);
  const music = useSettings((s) => s.music);

  useEffect(() => {
    setMusicEnabled(music);
  }, [music]);

  useEffect(() => {
    // Victory/wipe modal: fight is over — drop combat bed, resume dungeon.
    let track: MusicId | null = musicTrackForScene(scene);
    if (scene === 'combat' && combatEnded) track = 'dungeon';
    setMusic(track);
  }, [scene, combatEnded]);

  return null;
}

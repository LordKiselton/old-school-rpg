import { useEffect } from 'react';
import { useGame } from '../engine/state';
import { useSettings } from '../engine/settings';
import { musicTrackForScene, scheduleMusicAfterStinger, setMusic, setMusicEnabled, type MusicId } from '../engine/audio';

/** Keeps the music bus in sync with scene + settings. Mount once at app root. */
export function MusicDirector() {
  const scene = useGame((s) => s.scene);
  const combatEnded = useGame((s) => s.combat?.ended ?? null);
  const music = useSettings((s) => s.music);

  useEffect(() => {
    setMusicEnabled(music);
  }, [music]);

  useEffect(() => {
    let track: MusicId | null = musicTrackForScene(scene);
    if (scene === 'combat' && combatEnded === 'victory') {
      // Stinger plays in combat state — silence combat bed, resume dungeon near stinger end.
      track = null;
    } else if (scene === 'combat' && combatEnded === 'wipe') {
      track = 'dungeon';
    }
    setMusic(track);
  }, [scene, combatEnded]);

  useEffect(() => {
    if (scene !== 'combat' || combatEnded !== 'victory') return;
    return scheduleMusicAfterStinger('stinger_victory', 'dungeon');
  }, [scene, combatEnded]);

  return null;
}

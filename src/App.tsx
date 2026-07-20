import { useEffect, useState } from 'react';
import { Viewport } from './ui/Viewport';
import { LoadingScreen } from './ui/LoadingScreen';
import { loadAllAssets } from './engine/assets';
import { Hud } from './ui/Hud';
import { PartyHud } from './ui/PartyHud';
import { CombatHud } from './ui/CombatHud';
import { OverlayLayer } from './ui/OverlayLayer';
import { QuestTracker } from './ui/QuestTracker';
import { ToastHost } from './ui/ToastHost';
import { NavBar } from './ui/NavBar';
import { DoorPrompt } from './ui/DoorPrompt';
import { ChestPrompt } from './ui/ChestPrompt';
import { CampfirePrompt } from './ui/CampfirePrompt';
import { DungeonPicker } from './ui/DungeonPicker';
import { LevelUpModal } from './ui/LevelUpModal';
import { DialogueOverlay } from './ui/DialogueOverlay';
import { DamageOverlay } from './ui/DamageOverlay';
import { FloatersOverlay } from './ui/FloatersOverlay';
import { CutsceneOverlay } from './ui/CutsceneOverlay';
import { ParticleOverlay } from './ui/ParticleOverlay';
import { CharacterCreation } from './ui/CharacterCreation';
import { StartMenu } from './ui/StartMenu';
import { initInput } from './engine/input';
import { useGame } from './engine/state';
import { initDemoRecordMode, isDemoRecordMode } from './demo';

if (isDemoRecordMode()) initDemoRecordMode();

export function App() {
  const scene = useGame((s) => s.scene);
  const [loadProgress, setLoadProgress] = useState(0);
  const [assetsReady, setAssetsReady] = useState(false);

  useEffect(() => {
    let alive = true;
    loadAllAssets((f) => {
      if (alive) setLoadProgress(f);
    }).then(() => {
      if (alive) setAssetsReady(true);
    });
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    if (scene !== 'dungeon' && scene !== 'combat') return;
    return initInput();
  }, [scene]);

  if (!assetsReady) {
    return <LoadingScreen progress={loadProgress} />;
  }

  if (scene === 'start') {
    return <StartMenu />;
  }

  if (scene === 'creation') {
    return <CharacterCreation />;
  }

  return (
    <div className="app">
      <Viewport />
      {/* Layout: party (+ tracked quest) on the LEFT; the RIGHT column —
          minimap on top, combat log + actions (or nav in the dungeon) at the
          bottom — shares one width so nothing jumps. Center stays clear. */}
      <Hud />
      {(scene === 'dungeon' || scene === 'combat') && <QuestTracker />}
      {scene === 'dungeon' && <DungeonPicker />}
      {scene === 'combat' && <CombatHud />}
      <PartyHud />
      <DamageOverlay />
      <FloatersOverlay />
      <ParticleOverlay />
      <ToastHost />
      <OverlayLayer />
      {scene === 'dungeon' && <NavBar />}
      <DoorPrompt />
      <ChestPrompt />
      <DialogueOverlay />
      {scene === 'dungeon' && <LevelUpModal />}
      <CampfirePrompt />
      {scene === 'dungeon' && (
        <div className="help">↑↓/WS — ход · ←→/AD — strafe · Q/E — поворот</div>
      )}
      <CutsceneOverlay />
    </div>
  );
}

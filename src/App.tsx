import { useEffect, useState } from 'react';
import { Viewport } from './ui/Viewport';
import { LoadingScreen } from './ui/LoadingScreen';
import { loadAllAssets } from './engine/assets';
import { Hud } from './ui/Hud';
import { PartyHud } from './ui/PartyHud';
import { CombatHud } from './ui/CombatHud';
import { GoldHud } from './ui/GoldHud';
import { Inventory } from './ui/Inventory';
import { CharacterSheet } from './ui/CharacterSheet';
import { SpellsSheet } from './ui/SpellsSheet';
import { Journal } from './ui/Journal';
import { QuestTracker } from './ui/QuestTracker';
import { ToastHost } from './ui/ToastHost';
import { FullMap } from './ui/FullMap';
import { NavBar } from './ui/NavBar';
import { Settings } from './ui/Settings';
import { DoorPrompt } from './ui/DoorPrompt';
import { ChestPrompt } from './ui/ChestPrompt';
import { CampfirePrompt } from './ui/CampfirePrompt';
import { ChestOverlay } from './ui/ChestOverlay';
import { NpcOverlay } from './ui/NpcOverlay';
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

export function App() {
  const scene = useGame((s) => s.scene);
  const overlay = useGame((s) => s.overlay);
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
      <Hud />
      <div className="hud-bottom-bar" />
      {scene === 'dungeon' && <ChestOverlay />}
      {scene === 'dungeon' && <NpcOverlay />}
      {scene === 'dungeon' && <QuestTracker />}
      {scene === 'combat' && <CombatHud />}
      <PartyHud />
      <DamageOverlay />
      <FloatersOverlay />
      <GoldHud />
      <ParticleOverlay />
      <ToastHost />
      {overlay === 'inventory' && <Inventory />}
      {overlay === 'character' && <CharacterSheet />}
      {overlay === 'spells' && <SpellsSheet />}
      {overlay === 'quests' && <Journal />}
      {overlay === 'settings' && <Settings />}
      {overlay === 'map' && <FullMap />}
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

import { useCallback, useEffect, useRef, useState } from 'react';
import { Viewport } from './ui/Viewport';
import { loadAllAssets } from './engine/assets';
import { Hud } from './ui/Hud';
import { PartyHud } from './ui/PartyHud';
import { CombatHud } from './ui/CombatHud';
import { OverlayLayer } from './ui/OverlayLayer';
import { ToastHost } from './ui/ToastHost';
import { NavBar } from './ui/NavBar';
import { DoorPrompt } from './ui/DoorPrompt';
import { ChestPrompt } from './ui/ChestPrompt';
import { CampfirePrompt } from './ui/CampfirePrompt';
import { RestBeatOverlay } from './ui/RestBeatOverlay';
import { DungeonPicker } from './ui/DungeonPicker';
import { LevelUpModal } from './ui/LevelUpModal';
import { LootHaulModal } from './ui/LootHaulModal';
import { DialogueOverlay } from './ui/DialogueOverlay';
import { ShopOverlay } from './ui/ShopOverlay';
import { DamageOverlay } from './ui/DamageOverlay';
import { FloatersOverlay } from './ui/FloatersOverlay';
import { CutsceneOverlay } from './ui/CutsceneOverlay';
import { DemoCompleteModal } from './ui/DemoCompleteModal';
import { ParticleOverlay } from './ui/ParticleOverlay';
import { MenuSceneTransition } from './ui/MenuSceneTransition';
import { MenuKeyArt } from './ui/MenuKeyArt';
import { MusicDirector } from './ui/MusicDirector';
import { PresenceDirector } from './ui/PresenceDirector';
import { AmbientDirector } from './ui/AmbientDirector';
import { MapEditor } from './ui/MapEditor';
import { SoundTool } from './ui/SoundTool';
import {
  CURTAIN_IN_MS,
  CURTAIN_OUT_MS,
  MenuFlowProvider,
  type CurtainPhase,
} from './ui/menu-flow';
import { initInput } from './engine/input';
import { startBootMusic } from './engine/audio';
import { useGame } from './engine/state';
import { initDemoRecordMode, isDemoRecordMode } from './demo';

if (isDemoRecordMode()) initDemoRecordMode();

export function App() {
  const scene = useGame((s) => s.scene);
  const [curtain, setCurtain] = useState<CurtainPhase>('off');
  const curtainBusy = useRef(false);
  const curtainTimer = useRef(0);

  useEffect(() => {
    try {
      startBootMusic();
    } catch (err) {
      console.warn('[boot] music', err);
    }
    // Warm images in the background; never gate UI on this.
    void loadAllAssets(() => {}).catch((err) => {
      console.warn('[boot] assets', err);
    });
  }, []);

  useEffect(() => {
    if (scene !== 'dungeon' && scene !== 'combat') return;
    return initInput();
  }, [scene]);

  const clearCurtainLater = useCallback(() => {
    window.clearTimeout(curtainTimer.current);
    curtainTimer.current = window.setTimeout(() => {
      setCurtain('off');
      curtainBusy.current = false;
    }, CURTAIN_OUT_MS);
  }, []);

  const holdBlack = useCallback(() => {
    window.clearTimeout(curtainTimer.current);
    curtainBusy.current = true;
    setCurtain('hold');
  }, []);

  const fadeFromBlack = useCallback(() => {
    window.clearTimeout(curtainTimer.current);
    setCurtain('out');
    clearCurtainLater();
  }, [clearCurtainLater]);

  const enterGame = useCallback((action: () => void) => {
    if (curtainBusy.current) return;
    curtainBusy.current = true;
    setCurtain('in');
    window.clearTimeout(curtainTimer.current);
    curtainTimer.current = window.setTimeout(() => {
      try {
        action();
      } catch (err) {
        console.error('[enterGame]', err);
        curtainBusy.current = false;
        setCurtain('off');
        return;
      }
      const next = useGame.getState().scene;
      if (next !== 'dungeon' && next !== 'combat') {
        setCurtain('out');
        clearCurtainLater();
        return;
      }
      // Intro cutscene covers the screen — drop the veil without a second fade.
      // Gameplay reveal from black happens when the cutscene finishes.
      if (useGame.getState().pendingCutscene) {
        setCurtain('off');
        curtainBusy.current = false;
        return;
      }
      setCurtain('out');
      clearCurtainLater();
    }, CURTAIN_IN_MS);
  }, [clearCurtainLater]);

  const onMenu =
    scene === 'map-editor'
    || scene === 'sound-tool'
    || ((scene === 'start' || scene === 'creation') && curtain !== 'out' && curtain !== 'hold');
  const menuScene = scene === 'creation' ? 'creation' : scene === 'map-editor' || scene === 'sound-tool' ? 'map-editor' : 'start';

  if (onMenu) {
    return (
      <MenuFlowProvider value={{ enterGame, holdBlack, fadeFromBlack }}>
        <MusicDirector />
        {scene === 'map-editor' ? (
          <MapEditor />
        ) : scene === 'sound-tool' ? (
          <SoundTool />
        ) : (
          <div className="start-menu">
            <MenuKeyArt />
            <div className="menu-scrim" />
            <div className="start-frame" />
            <div className="boot-menu-layer">
              <MenuSceneTransition scene={menuScene === 'map-editor' ? 'start' : menuScene} />
            </div>
            {curtain === 'in' && <div className="scene-curtain scene-curtain--in" />}
          </div>
        )}
      </MenuFlowProvider>
    );
  }

  return (
    <MenuFlowProvider value={{ enterGame, holdBlack, fadeFromBlack }}>
      <MusicDirector />
      <PresenceDirector />
      <AmbientDirector />
      <div className="app">
        <Viewport />
        <Hud />
        {scene === 'dungeon' && <DungeonPicker />}
        {scene === 'combat' && <CombatHud />}
        <PartyHud />
        <DamageOverlay />
        <FloatersOverlay />
        <ParticleOverlay />
        <ToastHost />
        <OverlayLayer />
        {/* Keep mounted in combat so nav can ui-pop-out; gates itself via usePresence. */}
        {(scene === 'dungeon' || scene === 'combat') && <NavBar />}
        <DoorPrompt />
        <ChestPrompt />
        <DialogueOverlay />
        <ShopOverlay />
        {scene === 'dungeon' && <LootHaulModal />}
        {/* Keep mounted through combat so victory → level-up gets a real pop-in
            (fresh remount on dungeon-only gate can skip the enter beat). */}
        {(scene === 'dungeon' || scene === 'combat') && <LevelUpModal />}
        <CampfirePrompt />
        <RestBeatOverlay />
        {scene === 'dungeon' && (
          <div className="help">↑↓/WS — ход · ←→/AD — strafe · Q/E — поворот</div>
        )}
        <CutsceneOverlay />
        <DemoCompleteModal />
        {(curtain === 'out' || curtain === 'hold') && (
          <div className={`scene-curtain scene-curtain--${curtain}`} />
        )}
      </div>
    </MenuFlowProvider>
  );
}

import { useCallback, useEffect, useRef, useState } from 'react';
import { Viewport } from './ui/Viewport';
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
import { MenuSceneTransition } from './ui/MenuSceneTransition';
import { MenuKeyArt } from './ui/MenuKeyArt';
import { LoadingChrome } from './ui/LoadingChrome';
import { MusicDirector } from './ui/MusicDirector';
import {
  BOOT_CROSSFADE_MS,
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
  const [loadProgress, setLoadProgress] = useState(0);
  const [assetsReady, setAssetsReady] = useState(false);
  const [bootLeaving, setBootLeaving] = useState(false);
  const [bootDone, setBootDone] = useState(false);
  const [curtain, setCurtain] = useState<CurtainPhase>('off');
  const curtainBusy = useRef(false);
  const curtainTimer = useRef(0);

  useEffect(() => {
    startBootMusic();
  }, []);

  useEffect(() => {
    if (assetsReady) startBootMusic();
  }, [assetsReady]);

  useEffect(() => {
    let alive = true;

    // Menu must never wait on preload. Show it immediately; chrome fades out
    // on the normal bootLeaving timer. Warming is cosmetic progress only.
    setAssetsReady(true);

    void loadAllAssets((f) => {
      if (alive) setLoadProgress(f);
    }).catch((err) => {
      console.warn('[boot] loadAllAssets rejected', err);
      if (alive) setLoadProgress(1);
    });

    // Cosmetic: if warming is slow/hung, still fill the bar so it doesn't sit at 0%.
    const failSafe = window.setTimeout(() => {
      if (alive) setLoadProgress(1);
    }, 1200);

    return () => {
      alive = false;
      window.clearTimeout(failSafe);
    };
  }, []);

  useEffect(() => {
    if (!assetsReady || bootDone) return;
    setBootLeaving(true);
    const id = window.setTimeout(() => setBootDone(true), BOOT_CROSSFADE_MS);
    return () => window.clearTimeout(id);
  }, [assetsReady, bootDone]);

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
      action();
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
    (!bootDone || scene === 'start' || scene === 'creation')
    && curtain !== 'out'
    && curtain !== 'hold';
  const menuScene = scene === 'creation' ? 'creation' : 'start';

  if (onMenu) {
    return (
      <MenuFlowProvider value={{ enterGame, holdBlack, fadeFromBlack }}>
        <MusicDirector />
        <div className="start-menu">
          <MenuKeyArt />
          <div className="menu-scrim" />
          <div className="start-frame" />

          {assetsReady && (
            <div className={`boot-menu-layer${!bootDone ? (bootLeaving ? ' is-in' : ' is-wait') : ''}`}>
              <MenuSceneTransition scene={menuScene} />
            </div>
          )}

          {!bootDone && (
            <LoadingChrome progress={loadProgress} leaving={bootLeaving} />
          )}

          {curtain === 'in' && <div className="scene-curtain scene-curtain--in" />}
        </div>
      </MenuFlowProvider>
    );
  }

  return (
    <MenuFlowProvider value={{ enterGame, holdBlack, fadeFromBlack }}>
      <MusicDirector />
      <div className="app">
        <Viewport />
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
        {(curtain === 'out' || curtain === 'hold') && (
          <div className={`scene-curtain scene-curtain--${curtain}`} />
        )}
      </div>
    </MenuFlowProvider>
  );
}

/**
 * UI slice — scene/overlay navigation, active-hero selection, and the
 * last-level-up signal for HUD/toasts. First extracted slice of the store
 * (see SLICES.md for the target map). Pure UI state: its actions only touch
 * their own fields, so it composes by spread with zero coupling.
 */
import type { GameState, Scene, Overlay } from '../state';

type Set = (partial: Partial<GameState> | ((s: GameState) => Partial<GameState>)) => void;
type Get = () => GameState;

export interface UiSlice {
  scene: Scene;
  overlay: Overlay;
  activeHeroIdx: number;
  /** Last level-up signal (drives the HUD toast / level-up modal). */
  lastLevelUpAt: number | null;
  lastLevelUpName: string | null;
  lastLevelUpLevel: number;
  setScene: (scene: Scene) => void;
  setOverlay: (overlay: Overlay) => void;
  setActiveHeroIdx: (idx: number) => void;
  openOverlayForHero: (overlay: Overlay, heroIdx: number) => void;
}

export function createUiSlice(set: Set, _get: Get): UiSlice {
  return {
    scene: 'start',
    overlay: null,
    activeHeroIdx: 0,
    lastLevelUpAt: null,
    lastLevelUpName: null,
    lastLevelUpLevel: 0,
    setScene: (scene) => set({ scene }),
    setOverlay: (overlay) => set({ overlay }),
    setActiveHeroIdx: (idx) => set({ activeHeroIdx: idx }),
    openOverlayForHero: (overlay, heroIdx) => set({ overlay, activeHeroIdx: heroIdx }),
  };
}

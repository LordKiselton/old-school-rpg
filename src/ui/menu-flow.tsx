/**
 * Menu → game transition helper: fade to black, run the scene change, fade out.
 * Also used after cutscenes to reveal the dungeon from black.
 */
import { createContext, useContext, type ReactNode } from 'react';

export const CURTAIN_IN_MS = 450;
export const CURTAIN_OUT_MS = 700;
export const BOOT_CROSSFADE_MS = 520;

export type CurtainPhase = 'off' | 'in' | 'hold' | 'out';

type MenuFlowApi = {
  /** Fade to black, then run `action` (init + setScene), then reveal (or hold if cutscene). */
  enterGame: (action: () => void) => void;
  /** Snap to full black (e.g. end of cutscene, before unmount). */
  holdBlack: () => void;
  /** Fade the black veil out to reveal the game. */
  fadeFromBlack: () => void;
  /** Drop the veil immediately (e.g. outro modal → main menu). */
  releaseCurtain: () => void;
};

const MenuFlowContext = createContext<MenuFlowApi | null>(null);

export function MenuFlowProvider({
  value,
  children,
}: {
  value: MenuFlowApi;
  children: ReactNode;
}) {
  return <MenuFlowContext.Provider value={value}>{children}</MenuFlowContext.Provider>;
}

export function useMenuFlow(): MenuFlowApi {
  const ctx = useContext(MenuFlowContext);
  if (!ctx) {
    return {
      enterGame: (action) => action(),
      holdBlack: () => undefined,
      fadeFromBlack: () => undefined,
      releaseCurtain: () => undefined,
    };
  }
  return ctx;
}

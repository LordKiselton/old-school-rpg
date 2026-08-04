/**
 * Combat UI bridge — ally-target mode shared between CombatHud (cast flyout)
 * and PartyHud (portrait tap-to-confirm). Presentation only; combat resolution
 * still goes through performHeroSpell / Item / Action.
 */
import { create } from 'zustand';
import type { SpellId } from '../data/spells';
import type { ItemId } from '../data/items';
import type { Character } from '../party/character';

/** Who may be confirmed via portrait while this mode is active. */
export type AllyTargetMode =
  | null
  | { kind: 'spell'; spellId: SpellId; allow: 'living' | 'downed' }
  | { kind: 'item'; itemId: ItemId }
  | { kind: 'guard' };

interface CombatUiStore {
  allyTarget: AllyTargetMode;
  setAllyTarget: (mode: AllyTargetMode) => void;
  /** Clear mode + close CombatHud flyout (registered by CombatHud). */
  finishAllyTarget: () => void;
  registerClearCastFlow: (fn: (() => void) | null) => void;
}

let clearCastFlowFn: (() => void) | null = null;

export const useCombatUi = create<CombatUiStore>((set) => ({
  allyTarget: null,
  setAllyTarget: (mode) => set({ allyTarget: mode }),
  finishAllyTarget: () => {
    clearCastFlowFn?.();
    set({ allyTarget: null });
  },
  registerClearCastFlow: (fn) => {
    clearCastFlowFn = fn;
  },
}));

/** Mirrors CombatHud flyout filters: living = not dead; downed = not ok. */
export function isValidAllyPortraitTarget(
  mode: AllyTargetMode,
  status: Character['status'],
): boolean {
  if (!mode) return false;
  if (mode.kind === 'spell' && mode.allow === 'downed') return status !== 'ok';
  return status !== 'dead';
}

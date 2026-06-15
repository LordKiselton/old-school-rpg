/**
 * Player settings — small global, persisted to localStorage so they survive
 * across sessions (separate from the game save). Read by the relevant systems
 * (Viewport shake, DustOverlay, DamageOverlay …). Start minimal; extend freely.
 */
import { create } from 'zustand';

export interface Settings {
  /** Screen shake on combat hits. */
  shake: boolean;
  /** Ambient floating dust motes in the dungeon. */
  dust: boolean;
  /** Floating damage/heal numbers. */
  damageNumbers: boolean;
}

const DEFAULTS: Settings = {
  shake: true,
  dust: true,
  damageNumbers: true,
};

const KEY = 'vk-rpg.settings.v1';

function load(): Settings {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return { ...DEFAULTS, ...JSON.parse(raw) };
  } catch {
    /* ignore corrupt/blocked storage */
  }
  return { ...DEFAULTS };
}

interface SettingsStore extends Settings {
  toggle: (key: keyof Settings) => void;
}

export const useSettings = create<SettingsStore>((set, get) => ({
  ...load(),
  toggle: (key) => {
    set({ [key]: !get()[key] } as Partial<SettingsStore>);
    const { shake, dust, damageNumbers } = get();
    try {
      localStorage.setItem(KEY, JSON.stringify({ shake, dust, damageNumbers }));
    } catch {
      /* ignore */
    }
  },
}));

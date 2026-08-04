/**
 * Player settings — small global, persisted to localStorage so they survive
 * across sessions (separate from the game save). Read by the relevant systems
 * (Viewport shake, DustOverlay, DamageOverlay, i18n …). Start minimal; extend freely.
 */
import { create } from 'zustand';
import type { Lang } from '../i18n';

/** Boolean toggles (driven by `toggle`). */
export interface BoolSettings {
  /** Combat shake + exploration camera feel (wall bump, hit kick). */
  shake: boolean;
  /** Ambient floating dust motes in the dungeon. */
  dust: boolean;
  /** Floating damage/heal numbers. */
  damageNumbers: boolean;
  /** Background music beds (menu / explore / combat). */
  music: boolean;
}

export interface Settings extends BoolSettings {
  /** UI language. */
  lang: Lang;
}

const DEFAULTS: Settings = {
  shake: true,
  dust: true,
  damageNumbers: true,
  music: true,
  lang: 'ru',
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
  toggle: (key: keyof BoolSettings) => void;
  setLang: (lang: Lang) => void;
}

function persist(s: Settings) {
  try {
    localStorage.setItem(KEY, JSON.stringify({
      shake: s.shake,
      dust: s.dust,
      damageNumbers: s.damageNumbers,
      music: s.music,
      lang: s.lang,
    }));
  } catch {
    /* ignore */
  }
}

export const useSettings = create<SettingsStore>((set, get) => ({
  ...load(),
  toggle: (key) => {
    set({ [key]: !get()[key] } as Partial<SettingsStore>);
    persist(get());
  },
  setLang: (lang) => {
    set({ lang });
    persist(get());
  },
}));

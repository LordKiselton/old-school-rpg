import type { Character } from '../party/character';
import type { Enemy } from '../world/enemy';
import type { Npc } from '../world/npc';
import type { Prop } from '../world/prop';
import type { Facing } from './state';
import type { InventoryStack } from '../data/items';
import type { QuestProgress } from '../data/quests';

const STORAGE_KEY = 'vk-rpg:save:v3';
const SCHEMA_VERSION = 3;

/** Per-map world snapshot as stored on disk (visited Set → array). */
export interface SavedMap {
  enemies: Enemy[];
  npcs: Npc[];
  props: Prop[];
  visited: number[];
}

export interface SavedGame {
  version: number;
  savedAt: number;
  party: Character[];
  logical: { x: number; y: number; facing: Facing };
  /** Which map the party rested on (the live room at save time). */
  currentMapId: string;
  /** Snapshots of every visited map (including the current one). */
  maps: Record<string, SavedMap>;
  gold: number;
  inventory: InventoryStack[];
  quests?: Record<string, QuestProgress>;
  /** Persistent world flags (dialogue/events). */
  flags?: string[];
}

export function loadSave(): SavedGame | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as SavedGame;
    if (parsed.version !== SCHEMA_VERSION) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function writeSave(snapshot: Omit<SavedGame, 'version' | 'savedAt'>): void {
  const payload: SavedGame = {
    version: SCHEMA_VERSION,
    savedAt: Date.now(),
    ...snapshot,
  };
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
  } catch (err) {
    console.error('[save] write failed', err);
  }
}

export function clearSave(): void {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    /* ignore */
  }
}

export function hasSave(): boolean {
  return loadSave() != null;
}

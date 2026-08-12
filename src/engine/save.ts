import type { Character } from '../party/character';
import type { Enemy } from '../world/enemy';
import type { Npc } from '../world/npc';
import type { Prop } from '../world/prop';
import type { Facing } from './state';
import type { InventoryStack } from '../data/items';
import type { QuestProgress } from '../data/quests';
import type { ShopOffer } from '../data/shop';

/** Version-agnostic key so a newer build can still READ an older save and
 *  migrate it (the version lives inside the payload, not the key). Old builds
 *  wrote to `vk-rpg:save:v3` — read it once as a fallback so an in-progress
 *  test save isn't silently orphaned by this change. */
const STORAGE_KEY = 'vk-rpg:save';
const LEGACY_KEYS = ['vk-rpg:save:v3'];
const SCHEMA_VERSION = 4;

/** Step migrations: entry `N` upgrades a v`N` payload to v`N+1`. A MISSING entry
 *  for some version below SCHEMA_VERSION = a breaking bump (no path) → the save
 *  is invalidated (best-effort policy). Add one per schema bump, e.g.:
 *    3: (s) => ({ ...s, version: 4, town: { unlocked: false } }),
 */
type Migration = (s: Record<string, unknown>) => Record<string, unknown>;
const MIGRATIONS: Record<number, Migration> = {
  3: (s) => ({ ...s, version: 4, shopRestockCount: 0 }),
};

/** One-shot notice for the UI: a save existed but couldn't be loaded as-is. */
export type SaveNotice = 'outdated' | null;
let pendingNotice: SaveNotice = null;
/** Read & clear the last load notice (StartMenu shows it then forgets it). */
export function consumeSaveNotice(): SaveNotice {
  const n = pendingNotice;
  pendingNotice = null;
  return n;
}

/** Walk a parsed payload up to the current schema, or null if no path exists. */
function migrate(parsed: Record<string, unknown>): SavedGame | null {
  let cur = parsed;
  let guard = 0;
  while ((cur.version as number) < SCHEMA_VERSION) {
    const step = MIGRATIONS[cur.version as number];
    if (!step || guard++ > 64) return null; // breaking / runaway
    cur = step(cur);
  }
  return (cur.version as number) === SCHEMA_VERSION ? (cur as unknown as SavedGame) : null;
}

/** Per-map world snapshot as stored on disk (visited Set → array). */
export interface SavedMap {
  enemies: Enemy[];
  npcs: Npc[];
  props: Prop[];
  visited: number[];
  /** Open secret walls on this map ("x,y"). Optional for older saves. */
  openedSecrets?: string[];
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
  /** Mage Inspect unlocks per enemy type (field ids). Optional — old saves omit. */
  bestiary?: Record<string, string[]>;
  /** Bayun vendor stock snapshot (refreshed on campfire rest). */
  bayunShop?: ShopOffer[];
  shopRestockCount?: number;
}

/** Read the raw save string from the current key, falling back once to any
 *  legacy key (migrating it to the current key on the way out). */
function readRaw(): string | null {
  const cur = localStorage.getItem(STORAGE_KEY);
  if (cur) return cur;
  for (const k of LEGACY_KEYS) {
    const legacy = localStorage.getItem(k);
    if (legacy) {
      localStorage.setItem(STORAGE_KEY, legacy);
      localStorage.removeItem(k);
      return legacy;
    }
  }
  return null;
}

export function loadSave(): SavedGame | null {
  try {
    const raw = readRaw();
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    if (typeof parsed.version !== 'number') return null;
    if (parsed.version === SCHEMA_VERSION) return parsed as unknown as SavedGame;
    // Newer-than-app save (downgrade) — never silently misread it.
    if ((parsed.version as number) > SCHEMA_VERSION) {
      pendingNotice = 'outdated';
      return null;
    }
    const migrated = migrate(parsed);
    if (!migrated) {
      // No migration path — drop the stale save and tell the UI.
      pendingNotice = 'outdated';
      clearSave();
      return null;
    }
    // Persist the upgraded form so we migrate once, not every load.
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(migrated)); } catch { /* ignore */ }
    return migrated;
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
    for (const k of LEGACY_KEYS) localStorage.removeItem(k);
  } catch {
    /* ignore */
  }
}

export function hasSave(): boolean {
  return loadSave() != null;
}

import type { MapId } from './maps';
import { TRIGGERS, type TriggerDef } from '../engine/triggers';

/** Sidecar map metadata: the SEMANTIC layer that the ASCII `.txt` (pure
 *  layout) can't express. Layout stays in the glyph map; meaning lives here.
 *
 *  - `zones`   — named, tinted regions for theming (костяная крипта → …) and
 *                future zone-entry events.
 *  - `triggers`— tile/event scripts (cutscenes, greets) registered into the
 *                global trigger registry at load. Each carries `mapId`, so the
 *                matcher only fires it on the right map.
 *  - `namedSpawns` — SEAM (Этап 4): override a glyph spawn with a specific
 *                composition (e.g. "necromancer + 2 skeletons" instead of a
 *                generic 'N'). Typed now; wired when the long dungeon is built.
 */
export interface MapZone {
  id: string;
  name: string;
  /** Inclusive tile rectangle covered by this zone. */
  rect: { x0: number; y0: number; x1: number; y1: number };
  /** Optional colour wash hint for the renderer (zone theming — later). */
  tint?: string;
}

export interface NamedSpawn {
  /** Tile the named encounter anchors on. */
  at: { x: number; y: number };
  /** Encounter id (resolved by the content layer in Этап 4). */
  encounter: string;
}

export interface MapMeta {
  zones?: MapZone[];
  triggers?: TriggerDef[];
  namedSpawns?: NamedSpawn[];
}

/** Per-map sidecar metadata. Empty for now — content fills it (Лор → Этап 4). */
export const MAP_META: Partial<Record<MapId, MapMeta>> = {
  // Backup monolith — sub-zone labels if someone loads m1-dungeon.
  'm1-dungeon': {
    zones: [
      {
        id: 'entry-crypt',
        name: 'Катакомбы',
        rect: { x0: 0, y0: 0, x1: 40, y1: 13 },
      },
      {
        id: 'bayun-lair',
        name: 'Логово Баюна',
        rect: { x0: 2, y0: 16, x1: 14, y1: 22 },
      },
      {
        id: 'scales-halls',
        name: 'Залы Чешуйчатых',
        rect: { x0: 0, y0: 14, x1: 32, y1: 27 },
      },
      {
        id: 'garrison-depths',
        name: 'Казематы Низвержения',
        rect: { x0: 0, y0: 28, x1: 40, y1: 39 },
      },
    ],
  },
  'm1-entry': {
    zones: [{ id: 'entry', name: 'Катакомбы', rect: { x0: 0, y0: 0, x1: 32, y1: 20 } }],
  },
  'm1-scales': {
    zones: [{ id: 'scales', name: 'Залы Чешуйчатых', rect: { x0: 0, y0: 0, x1: 38, y1: 33 } }],
  },
  'm1-bayun': {
    zones: [{ id: 'bayun', name: 'Логово Баюна', rect: { x0: 0, y0: 0, x1: 32, y1: 24 } }],
  },
  'm1-garrison': {
    zones: [{ id: 'garrison', name: 'Казематы Низвержения', rect: { x0: 0, y0: 0, x1: 38, y1: 37 } }],
  },
  'm1-minotaur': {
    zones: [{ id: 'minotaur-pit', name: 'Яма Минотавра', rect: { x0: 0, y0: 0, x1: 16, y1: 10 } }],
  },
  'm1-crimson': {
    zones: [{ id: 'crimson-hall', name: 'Чертог Колдуна Маски', rect: { x0: 0, y0: 0, x1: 16, y1: 18 } }],
  },
};

/** Zone (if any) covering a tile — for theming / zone-entry logic.
 *  When rectangles overlap, the smallest area wins (e.g. Bayun pocket inside Scales). */
export function zoneAt(mapId: MapId, x: number, y: number): MapZone | null {
  const zones = MAP_META[mapId]?.zones;
  if (!zones) return null;
  let best: MapZone | null = null;
  let bestArea = Infinity;
  for (const z of zones) {
    const { x0, y0, x1, y1 } = z.rect;
    if (x < x0 || x > x1 || y < y0 || y > y1) continue;
    const area = (x1 - x0 + 1) * (y1 - y0 + 1);
    if (area < bestArea) {
      best = z;
      bestArea = area;
    }
  }
  return best;
}

let registered = false;
/** Flatten every map's sidecar triggers into the global registry, once. The
 *  matcher filters by `mapId`, so registering all maps statically is fine. */
export function registerMapTriggers(): void {
  if (registered) return;
  registered = true;
  for (const meta of Object.values(MAP_META)) {
    if (meta?.triggers) TRIGGERS.push(...meta.triggers);
  }
}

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
export const MAP_META: Partial<Record<MapId, MapMeta>> = {};

/** Zone (if any) covering a tile — for theming / zone-entry logic. */
export function zoneAt(mapId: MapId, x: number, y: number): MapZone | null {
  const zones = MAP_META[mapId]?.zones;
  if (!zones) return null;
  for (const z of zones) {
    const { x0, y0, x1, y1 } = z.rect;
    if (x >= x0 && x <= x1 && y >= y0 && y <= y1) return z;
  }
  return null;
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

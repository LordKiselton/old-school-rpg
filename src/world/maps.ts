import m1Text from './maps/m1-test.txt?raw';
import m1EntryText from './maps/m1-entry.txt?raw';
import m1ScalesText from './maps/m1-scales.txt?raw';
import m1BayunText from './maps/m1-bayun.txt?raw';
import m1GarrisonText from './maps/m1-garrison.txt?raw';
import m2Text from './maps/m2-overworld.txt?raw';
import mTestRoomText from './maps/m-test-room.txt?raw';
import mDoorTestText from './maps/m-door-test.txt?raw';
import mGolemText from './maps/m-golem.txt?raw';
import mNecroText from './maps/m-necro.txt?raw';
import mMinotaurText from './maps/m-minotaur.txt?raw';
import mCrimsonText from './maps/m-crimson.txt?raw';
import m1EntryMeta from './maps/m1-entry.meta.json';
import m1ScalesMeta from './maps/m1-scales.meta.json';
import m1BayunMeta from './maps/m1-bayun.meta.json';
import m1GarrisonMeta from './maps/m1-garrison.meta.json';
import mMinotaurMeta from './maps/m-minotaur.meta.json';
import mCrimsonMeta from './maps/m-crimson.meta.json';
import mTestRoomMeta from './maps/m-test-room.meta.json';
import { loadMap, type GameMap, type WallDecalId } from './map';
import { registerMapTriggers } from './map-meta';
import type { Facing } from '../engine/state';
import { metaToDoorOverrides, metaToLeverOverrides, parseMeta, type MapLeverLink } from '../editor/map-meta';

export type { WallDecalId };

export type MapId =
  | 'm1-entry'
  | 'm1-scales'
  | 'm1-bayun'
  | 'm1-garrison'
  | 'm1-dungeon' // backup monolith (m1-test.txt) — kept for rollback
  | 'm2-overworld'
  | 'm2-entry'
  | 'm2-scales'
  | 'm2-bayun'
  | 'm2-garrison'
  | 'm2-minotaur'
  | 'm2-crimson'
  | 'm2-test-room'
  | 'test-room'
  | 'door-test'
  | 'm1-golem'
  | 'm1-necro'
  | 'm1-minotaur'
  | 'm1-crimson';

/** Demo gold-path start map after the zone split. */
export const DEMO_START_MAP: MapId = 'm1-entry';

const MAP_TEXTS: Partial<Record<MapId, string>> = {
  'm1-entry': m1EntryText,
  'm1-scales': m1ScalesText,
  'm1-bayun': m1BayunText,
  'm1-garrison': m1GarrisonText,
  'm1-dungeon': m1Text,
  'm2-overworld': m2Text,
  'test-room': mTestRoomText,
  'door-test': mDoorTestText,
  'm1-golem': mGolemText,
  'm1-necro': mNecroText,
  'm1-minotaur': mMinotaurText,
  'm1-crimson': mCrimsonText,
};

/**
 * Biome registry — wall / floor / door texture paths per map. Lets each
 * area look distinct (stone dungeon vs. grassy outdoor vs. snowy peak)
 * while reusing the same raycaster. Add new biomes by adding entries
 * here + generating tileable wall+floor PNGs (see art/tile-prompt.md).
 *
 * `door` is the wall-mounted door overlay — same image works across
 * biomes for consistency, but could be per-biome if we want stylised
 * doors (iron gate, wooden plank, frosted, etc.).
 */
export interface BiomeTileset {
  wall: string;
  floor: string;
  /** Indoor ceiling texture (dungeons). Rendered per column at the hit-wall
   *  height. Outdoor biomes leave this unset and use `sky` instead. */
  ceiling?: string;
  door: string;
  /** Texture for quest-door tiles (glyph `Q`). Falls back to `door` if unset. */
  doorQuest?: string;
  /** Optional "twin" of the wall texture with a lit torch on it. Tiles marked
   *  as torch walls (glyph `*`) render with this and emit light. */
  wallTorch?: string;
  /** Decorative wall twins (no light) — glyphs `^ @ & % : | ~`. See art/wall-decals.md. */
  wallDecals?: Partial<Record<WallDecalId, string>>;
  /**
   * Optional texture for TALL walls (glyph `H`, height 2). Mapped 1:1 over the
   * wall's full two-storey height — the slot for high features (windows,
   * stained glass, murals) that only make sense on a tall wall. If unset, the
   * base `wall` texture is tiled vertically instead (fine for plain masonry).
   * Native aspect should be ~1:2 (e.g. 64×128) since it covers two tiles tall.
   */
  wallTall?: string;
  /**
   * Optional panoramic skybox PNG. Used for outdoor biomes — the raycaster
   * paints it across the top half of the screen and scrolls it horizontally
   * by the player's view angle (360° wrap). Indoor biomes (dungeons) leave
   * this undefined and fall back to a flat dark ceiling fill.
   *
   * Image must be seamless across the horizontal axis (left edge ==
   * right edge). Vertical does NOT need to tile — height covers exactly
   * the top half of the viewport. Recommended native res 2048×512 or
   * 1536×384 (downscale via nearest-neighbor for the pixel-art look).
   */
  sky?: string;

  /**
   * Optional silhouette band drawn above every wall column — gives the
   * "horizon line" of an outdoor biome a jagged organic edge instead of
   * a flat plank top. Used for treetops in grass/forest biomes, peaked
   * roofs in town biomes, mountain ridges in alpine biomes, etc.
   *
   * The PNG is rendered ABOVE each wall stripe, scaled to
   * `lineHeightF × heightRatio` pixels tall, and sampled horizontally by
   * the same `wallHit` coordinate as the wall — so the silhouette tiles
   * coherently with the wall texture.
   *
   * Texture requirements:
   *   - Tileable horizontally (left edge meets right edge).
   *   - Bottom edge mostly opaque, flush with the top of the wall texture
   *     (no gap between treetop bases and wall top).
   *   - Top edge with strong alpha — irregular silhouette peaks/valleys.
   *     This is what creates the "horizon" line; uniform tops kill it.
   *   - Aspect ~2:1 to ~3:1 horizontal works well (silhouette band is
   *     wider than tall by nature).
   *
   * `heightRatio` is in tile units: 1.0 = same height as the wall,
   * 0.6 = a bit shorter (typical for treetops sitting above a hedge),
   * 1.5 = taller (forest of mature pines towering over the trail).
   */
  wallTopper?: { url: string; heightRatio: number };
}

export const BIOMES: Record<string, BiomeTileset> = {
  stone: {
    wall: '/sprites/tiles/wall-stone.png',
    floor: '/sprites/tiles/floor-stone.png',
    ceiling: '/sprites/tiles/ceiling-stone.png',
    door: '/sprites/props/door-wood-closed.png',
    doorQuest: '/sprites/props/door-monster-closed.png',
    wallTorch: '/sprites/tiles/wall-stone-torch.png',
    wallDecals: {
      banner: '/sprites/tiles/wall-stone-banner.png',
      skull: '/sprites/tiles/wall-stone-skull.png',
      chains: '/sprites/tiles/wall-stone-chains.png',
      weapons: '/sprites/tiles/wall-stone-weapons.png',
      shelf: '/sprites/tiles/wall-stone-shelf.png',
      grille: '/sprites/tiles/wall-stone-grille.png',
      grilleEyes: '/sprites/tiles/wall-stone-grille-eyes.png',
      relief: '/sprites/tiles/wall-stone-relief.png',
      lever: '/sprites/tiles/new-wall-lever-1.png',
      leverOpen: '/sprites/tiles/new-wall-lever-2.png',
    },
  },
  grass: {
    wall: '/sprites/tiles/wall-grass-edge.png',
    floor: '/sprites/tiles/floor-grass.png',
    door: '/sprites/props/door-wood-closed.png',
    // Default daytime sky for the overworld. Time-of-day (morning /
    // evening / night variants) will swap this path based on the
    // game-clock once the day-cycle system lands.
    sky: '/sprites/sky/sky-overworld-day.png',
    // wallTopper architecture is in place (raycaster + preload + prompt
    // in art/tile-prompt.md), but we're holding off on the asset until
    // a clean horizontal silhouette PNG is ready. Re-enable by adding:
    //   wallTopper: { url: '/sprites/tiles/topper-trees.png', heightRatio: 0.7 }
  },
};

export const MAP_BIOMES: Record<MapId, keyof typeof BIOMES> = {
  'm1-entry': 'stone',
  'm1-scales': 'stone',
  'm1-bayun': 'stone',
  'm1-garrison': 'stone',
  'm1-dungeon': 'stone',
  'm2-overworld': 'grass',
  'test-room': 'stone',
  'door-test': 'stone',
  'm1-golem': 'stone',
  'm1-necro': 'stone',
  'm1-minotaur': 'stone',
  'm1-crimson': 'stone',
  'm2-entry': 'stone',
  'm2-scales': 'stone',
  'm2-bayun': 'stone',
  'm2-garrison': 'stone',
  'm2-minotaur': 'stone',
  'm2-crimson': 'stone',
  'm2-test-room': 'stone',
};

/**
 * Door connections between maps. Keyed by `${mapId}|${x},${y}`. Value
 * tells the engine where to drop the party after they step through this
 * door — destination map + tile position + facing.
 */
export interface DoorTarget {
  mapId: MapId;
  exitX: number;
  exitY: number;
  exitFacing: Facing;
}

export const DOOR_LINKS: Record<string, DoorTarget> = {
  // ── Demo zone split — mirrored in *.meta.json (editor source of truth) ──
  // Hub: entry → bayun early; from bayun → scales (sides) / garrison (main) / Q→crimson.
  'm1-entry|31,10': { mapId: 'm1-bayun', exitX: 2, exitY: 8, exitFacing: 1 /* east */ },
  'm1-bayun|1,8': { mapId: 'm1-entry', exitX: 30, exitY: 10, exitFacing: 3 /* west */ },
  'm1-bayun|13,1': { mapId: 'm1-garrison', exitX: 19, exitY: 35, exitFacing: 0 /* north */ },
  'm1-bayun|13,17': { mapId: 'm1-scales', exitX: 2, exitY: 18, exitFacing: 1 /* east */ },
  'm1-bayun|26,8': { mapId: 'm1-crimson', exitX: 8, exitY: 1, exitFacing: 2 /* south */ },
  'm1-scales|1,18': { mapId: 'm1-bayun', exitX: 13, exitY: 16, exitFacing: 0 /* north */ },
  'm1-garrison|19,36': { mapId: 'm1-bayun', exitX: 13, exitY: 2, exitFacing: 1 /* east */ },
  'm1-garrison|37,15': { mapId: 'm1-minotaur', exitX: 1, exitY: 5, exitFacing: 1 /* east */ },
  'm1-minotaur|0,5': { mapId: 'm1-garrison', exitX: 36, exitY: 15, exitFacing: 3 /* west */ },
  'm1-crimson|8,0': { mapId: 'm1-bayun', exitX: 25, exitY: 8, exitFacing: 3 /* west */ },

  // ── Backup monolith (m1-test.txt) — still loadable as m1-dungeon ──
  'm1-dungeon|9,36': { mapId: 'm1-minotaur', exitX: 1, exitY: 5, exitFacing: 1 /* east */ },
  'm1-dungeon|5,25': { mapId: 'm1-crimson', exitX: 1, exitY: 6, exitFacing: 1 /* east */ },

  // ── Legacy arena return stubs (maps still on disk) ──
  'm1-golem|0,4': { mapId: 'm1-garrison', exitX: 24, exitY: 14, exitFacing: 0 },
  'm1-necro|0,4': { mapId: 'm1-bayun', exitX: 13, exitY: 8, exitFacing: 0 },

  // ── Test room doors ──
  'test-room|4,0': { mapId: 'door-test', exitX: 2, exitY: 3, exitFacing: 1 /* east */ },
  'test-room|0,7': { mapId: 'door-test', exitX: 6, exitY: 3, exitFacing: 3 /* west */ },
  'test-room|4,14': { mapId: 'door-test', exitX: 4, exitY: 4, exitFacing: 0 /* north */ },
  'door-test|4,0': { mapId: 'test-room', exitX: 4, exitY: 6, exitFacing: 2 /* south */ },
};

/** Door links from *.meta.json — preferred over DOOR_LINKS for demo zones. */
const META_DOOR_LINKS: Record<string, DoorTarget> = {
  ...metaToDoorOverrides('m1-entry', parseMeta(m1EntryMeta)),
  ...metaToDoorOverrides('m1-scales', parseMeta(m1ScalesMeta)),
  ...metaToDoorOverrides('m1-bayun', parseMeta(m1BayunMeta)),
  ...metaToDoorOverrides('m1-garrison', parseMeta(m1GarrisonMeta)),
  ...metaToDoorOverrides('m1-minotaur', parseMeta(mMinotaurMeta)),
  ...metaToDoorOverrides('m1-crimson', parseMeta(mCrimsonMeta)),
  ...metaToDoorOverrides('test-room', parseMeta(mTestRoomMeta)),
};

const META_LEVER_LINKS: Record<string, MapLeverLink> = {
  ...metaToLeverOverrides('m1-entry', parseMeta(m1EntryMeta)),
  ...metaToLeverOverrides('m1-scales', parseMeta(m1ScalesMeta)),
  ...metaToLeverOverrides('m1-bayun', parseMeta(m1BayunMeta)),
  ...metaToLeverOverrides('m1-garrison', parseMeta(m1GarrisonMeta)),
  ...metaToLeverOverrides('m1-minotaur', parseMeta(mMinotaurMeta)),
  ...metaToLeverOverrides('m1-crimson', parseMeta(mCrimsonMeta)),
  ...metaToLeverOverrides('test-room', parseMeta(mTestRoomMeta)),
};

export function buildMap(id: MapId): GameMap {
  registerMapTriggers(); // idempotent — fold sidecar triggers into the registry
  const text = mapTextOverrides[id] ?? MAP_TEXTS[id];
  if (!text) throw new Error(`Unknown map: ${id}`);
  return loadMap(text);
}

/** Dev map-editor: temporary ASCII overrides (playtest without waiting for HMR). */
const mapTextOverrides: Partial<Record<MapId, string>> = {};
let doorLinkOverrides: Record<string, DoorTarget> = {};
let leverLinkOverrides: Record<string, MapLeverLink> = {};

export function setMapTextOverride(id: MapId, text: string | null) {
  if (text === null) delete mapTextOverrides[id];
  else mapTextOverrides[id] = text;
}

export function setDoorLinkOverrides(links: Record<string, DoorTarget>) {
  doorLinkOverrides = { ...links };
}

export function setLeverLinkOverrides(links: Record<string, MapLeverLink>) {
  leverLinkOverrides = { ...links };
}

export function clearMapEditorOverrides() {
  for (const k of Object.keys(mapTextOverrides) as MapId[]) delete mapTextOverrides[k];
  doorLinkOverrides = {};
  leverLinkOverrides = {};
}

export function doorTargetFor(mapId: MapId, x: number, y: number): DoorTarget | null {
  const key = `${mapId}|${x},${y}`;
  return doorLinkOverrides[key] ?? META_DOOR_LINKS[key] ?? DOOR_LINKS[key] ?? null;
}

export function leverTargetFor(mapId: MapId, x: number, y: number): MapLeverLink | null {
  const key = `${mapId}|${x},${y}`;
  return leverLinkOverrides[key] ?? META_LEVER_LINKS[key] ?? null;
}

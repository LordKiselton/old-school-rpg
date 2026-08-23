import type { GameMap } from '../world/map';
import { getGrilleEyeBlend } from '../world/grille-eyes';
import { getImage, getSpriteAlphaMap, imageHeight, imageReady, imageWidth, type SpriteImage } from './sprites';
import type { LightSource } from './lighting';

const FOV = (75 * Math.PI) / 180;
const MAX_STEPS = 96;
/** Max ceiling-height spans tracked per column (low/high/low… transitions). */
const MAX_CEIL_SPANS = 8;
/** Darkness "fog" brightness, 1 (near) → FOG_MIN (far), via a smoothstep over
 *  [FOG_NEAR, FOG_FAR]. Decouples "how CLOSE the dark starts" (FOG_NEAR) from
 *  "how SOFT the reveal is" (the width FOG_FAR − FOG_NEAR): small near + wide
 *  band = dark closes in early but unveils gently, with no hard edge. FOG_MIN
 *  keeps far surfaces a faint haze, not an absolute black void.
 *  TUNING: dark closes in at ~3-4 tiles so objects loom out of black. */
const FOG_NEAR = 1.0;
const FOG_FAR = 4.0;
const FOG_MIN = 0.04;
function fog(dist: number): number {
  if (dist <= FOG_NEAR) return 1;
  if (dist >= FOG_FAR) return FOG_MIN;
  const t = (dist - FOG_NEAR) / (FOG_FAR - FOG_NEAR);
  const s = t * t * (3 - 2 * t); // smoothstep
  return 1 - (1 - FOG_MIN) * s;
}

/** Vertical (height) light falloff: the party's light sits LOW (floor level),
 *  so brightness is full at the floor (h=0) and fades toward the ceiling. h is
 *  in tile-units. This makes the ceiling darker than the floor, a tall ceiling
 *  darker than a low one, and walls fade bright→dark bottom→top.
 *  TUNING: V_SLOPE = how fast it darkens with height; V_MIN = darkest (ceiling).*/
const V_SLOPE = 0.5;
const V_MIN = 0.12;
function vLight(h: number): number {
  const v = 1 - V_SLOPE * h;
  return v < V_MIN ? V_MIN : v;
}
/** Assumed height (tile-units) of a light source above the floor — used to give
 *  torch/campfire light a vertical falloff up a wall (the base is closer to the
 *  flame than the top). Lower = stronger upward fade. */
const LIGHT_H = 0.4;

/** Lively flame flicker (torch / campfire) — layered HIGH-frequency sines give
 *  a fast, irregular dance instead of a slow pulse. Per-flame phase from (x,y)
 *  desyncs neighbouring lights. Returns ~0.6..1.05. */
function flickerFlame(now: number, x: number, y: number): number {
  const p = x * 12.9898 + y * 78.233;
  // Mostly a slow "breath" with a subtle faster shimmer — alive, not strobing.
  const f =
    Math.sin(now * 0.011 + p) * 0.07 +
    Math.sin(now * 0.023 + p * 1.7) * 0.04 +
    Math.sin(now * 0.043 + p * 2.3) * 0.02;
  return Math.max(0.7, 0.9 + f);
}
/** Base light level of an unlit dungeon (0..1). < 1 keeps even near surfaces
 *  a bit dim, so torch/campfire light reads as bright pools in the dark. */
const AMBIENT = 0.55;
/** Sprites (enemies / props / NPCs) get a stronger PLAYER glow than flat
 *  surfaces — a foe toe-to-toe with the party should read clearly, not murky.
 *  Combined with light-source glow via MAX (not sum), so overlapping the two
 *  doesn't blow a sprite out. */
const SPRITE_GLOW = 0.85;

export interface SpriteRender {
  x: number;
  y: number;
  image: SpriteImage;
  /** Asset URL — used for alpha-map picking after chroma-key processing. */
  spriteUrl?: string;
  feetFrac?: number;
  alpha?: number;
  /** Draw a crisp gold silhouette outline behind the sprite (hover highlight). */
  highlight?: boolean;
  /** Size multiplier for oversized figures (big monsters / large objects).
   *  1 = normal man-height billboard. Feet stay anchored to the floor line;
   *  the figure grows UPWARD. Width scales with it (aspect preserved). */
  scale?: number;
  /** Vertical lift in world units, applied after feet-to-floor anchoring.
   *  Positive values raise flying/hovering billboards above the floor. */
  zOffset?: number;
  /** Minimum self-brightness 0..1 — the sprite never darkens below this. Used
   *  for emissive props (a campfire lights itself, so it isn't a black blob far
   *  from the party). Default 0 (fully subject to distance/ambient darkening). */
  minBright?: number;
  /** If set, this sprite is interactive: it's recorded into the frame's pick
   *  model so `pickSpriteAt` can return this id (alpha-tested, see below). */
  pickId?: string;
  pickKind?: PickKind;
}

export type PickKind = 'enemy' | 'prop' | 'npc';
export interface PickResult { kind: PickKind; id: string; }

export interface RaycastInput {
  map: GameMap;
  /** Current zone id — enables rare grille-eye swaps (see grille-eyes.ts). */
  mapId?: string;
  px: number;
  py: number;
  angle: number;
  width: number;
  height: number;
  sprites: SpriteRender[];
  tileset?: {
    wall?: string;
    floor?: string;
    /** Indoor ceiling texture. When set (and no `sky`), the ceiling is
     *  perspective-textured per column at the height of the wall the column's
     *  ray hits — so one-tier rooms get a low ceiling and two-tier halls a high
     *  one (relies on the level-design rule: each room is uniform height). */
    ceiling?: string;
    door?: string;
    doorQuest?: string;
    wallTorch?: string;
    /** Decorative wall twins keyed by decal id (no light). */
    wallDecals?: Partial<Record<string, string>>;
    /** Texture for tall walls (height > 1), mapped 1:1 over the wall's full
     *  height — the slot for window / stained-glass / mural art on two-storey
     *  walls. If absent, the base `wall` texture is tiled vertically instead. */
    wallTall?: string;
    sky?: string;
    wallTopper?: { url: string; heightRatio: number };
  };
  lights?: LightSource[];
  now?: number;
}

interface TileTexture {
  data: Uint8ClampedArray;
  w: number;
  h: number;
}

const tileTexCache = new Map<string, TileTexture>();

// Decode a tile texture (floor / ceiling) to raw pixels for per-pixel
// perspective sampling. Cached by URL.
function getTileTex(url: string): TileTexture | null {
  const cached = tileTexCache.get(url);
  if (cached) return cached;
  const img = getImage(url);
  if (!imageReady(img)) return null;
  const w = imageWidth(img);
  const h = imageHeight(img);
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const cctx = c.getContext('2d', { willReadFrequently: true });
  if (!cctx) return null;
  cctx.drawImage(img, 0, 0);
  const id = cctx.getImageData(0, 0, w, h);
  const fd: TileTexture = { data: id.data, w, h };
  tileTexCache.set(url, fd);
  return fd;
}

// Vertically-tiled wall textures for tall walls. Stacking the base texture N
// times into one canvas (built once, cached) lets a tall wall render as a
// SINGLE drawImage — so there's no sub-pixel seam between stacked segments
// (adjacent scaled drawImage calls don't tile cleanly on the canvas).
const tiledWallCache = new Map<string, HTMLCanvasElement>();
function getTiledWall(img: HTMLImageElement, units: number): HTMLCanvasElement | null {
  const n = Math.max(1, Math.round(units));
  const key = `${img.src}#${n}`;
  const cached = tiledWallCache.get(key);
  if (cached) return cached;
  if (!imageReady(img)) return null;
  const w = imageWidth(img);
  const h = imageHeight(img);
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h * n;
  const cctx = c.getContext('2d');
  if (!cctx) return null;
  cctx.imageSmoothingEnabled = false;
  for (let k = 0; k < n; k++) cctx.drawImage(img, 0, k * h);
  tiledWallCache.set(key, c);
  return c;
}

let floorBuf: ImageData | null = null;
function getFloorBuf(ctx: CanvasRenderingContext2D, w: number, h: number): ImageData {
  if (!floorBuf || floorBuf.width !== w || floorBuf.height !== h) {
    floorBuf = ctx.createImageData(w, h);
  }
  return floorBuf;
}

let ceilBuf: ImageData | null = null;
function getCeilBuf(ctx: CanvasRenderingContext2D, w: number, h: number): ImageData {
  if (!ceilBuf || ceilBuf.width !== w || ceilBuf.height !== h) {
    ceilBuf = ctx.createImageData(w, h);
  }
  return ceilBuf;
}

// Per-column ceiling occlusion line (screen y): the bottom of the party-room's
// own ceiling. Walls/doors are clipped to not draw above it, so a taller room
// seen through a doorway is occluded by the near ceiling. Filled by
// renderCeiling, read by the wall loop. Reused across frames.
let occlLine: Int32Array | null = null;
function getOcclLine(w: number): Int32Array {
  if (!occlLine || occlLine.length !== w) occlLine = new Int32Array(w);
  return occlLine;
}

// Per-column ray length |rayDir| — converts perpendicular depth to EUCLIDEAN
// distance (euclid = perpDist · rayLen) for radial fog on the floor plane.
let rayLenBuf: Float64Array | null = null;
function getRayLenBuf(w: number): Float64Array {
  if (!rayLenBuf || rayLenBuf.length !== w) rayLenBuf = new Float64Array(w);
  return rayLenBuf;
}

// ─── Sprite picking (alpha-accurate hover / click) ──────────────────────────
// Each frame the renderer records the on-screen geometry of every interactive
// sprite (+ a reference to the frame's zbuffer) into `lastPick`. `pickSpriteAt`
// then mirrors drawSprite's projection and wall-occlusion test and samples the
// sprite's actual alpha, so hovering/clicking follows the figure's silhouette
// and overlapping sprites resolve to the nearest one. Picking runs only on
// pointer events (not per frame), so the cost is negligible.
interface PickEntry {
  id: string;
  kind: PickKind;
  transformY: number;
  drawStartX: number;
  spriteWidth: number;
  drawStartY: number;
  drawEndY: number;
  alpha: Uint8Array;
  aw: number;
  ah: number;
}
interface PickModel { w: number; h: number; zbuffer: number[]; entries: PickEntry[]; }
let lastPick: PickModel | null = null;

const PICK_ALPHA_MIN = 64; // ignore faint anti-aliased edge pixels
/** The topmost interactive sprite whose opaque pixels lie under the given view
 *  fraction (0..1 across the rendered canvas), or null. Reflects the LAST
 *  rendered frame. */
export function pickSpriteAt(fracX: number, fracY: number): PickResult | null {
  const m = lastPick;
  if (!m) return null;
  const lx = fracX * m.w, ly = fracY * m.h;
  const col = Math.floor(lx);
  if (col < 0 || col >= m.w) return null;
  let best: PickEntry | null = null;
  for (const e of m.entries) {
    if (ly < e.drawStartY || ly >= e.drawEndY) continue;
    if (lx < e.drawStartX || lx >= e.drawStartX + e.spriteWidth) continue;
    if (e.transformY >= m.zbuffer[col]) continue;            // occluded by a wall
    if (best && e.transformY >= best.transformY) continue;   // farther than best
    const u = (lx - e.drawStartX) / e.spriteWidth;
    const texX = Math.min(e.aw - 1, Math.floor(u * e.aw));
    const v = (ly - e.drawStartY) / (e.drawEndY - e.drawStartY);
    const texY = Math.min(e.ah - 1, Math.floor(v * e.ah));
    if (e.alpha[texY * e.aw + texX] < PICK_ALPHA_MIN) continue;
    best = e;
  }
  return best ? { kind: best.kind, id: best.id } : null;
}

/** On-screen billboard geometry + alpha for VFX (e.g. silhouette spells).
 *  Coordinates are in the raycaster canvas pixel space from the last frame. */
export interface PickSpriteGeom {
  canvasW: number;
  canvasH: number;
  drawStartX: number;
  spriteWidth: number;
  drawStartY: number;
  drawEndY: number;
  alpha: Uint8Array;
  aw: number;
  ah: number;
}

/** Nearest on-screen enemy/prop pick entry for `id`, or null if off-screen /
 *  not rendered in the last frame. */
export function getPickSpriteGeom(id: string, kind: PickKind = 'enemy'): PickSpriteGeom | null {
  const m = lastPick;
  if (!m) return null;
  let best: PickEntry | null = null;
  for (const e of m.entries) {
    if (e.id !== id || e.kind !== kind) continue;
    if (!best || e.transformY < best.transformY) best = e;
  }
  if (!best) return null;
  return {
    canvasW: m.w,
    canvasH: m.h,
    drawStartX: best.drawStartX,
    spriteWidth: best.spriteWidth,
    drawStartY: best.drawStartY,
    drawEndY: best.drawEndY,
    alpha: best.alpha,
    aw: best.aw,
    ah: best.ah,
  };
}

export function render(ctx: CanvasRenderingContext2D, input: RaycastInput) {
  const { map, mapId, px, py, angle, width, height, sprites, tileset, lights, now = 0 } = input;

  const dirX = Math.cos(angle);
  const dirY = Math.sin(angle);
  // FOV widens with aspect (true widescreen — no horizontal stretch, more world
  // visible on wide screens). Must match projection.ts (BASE_ASPECT 320:200).
  const planeScale = Math.tan(FOV / 2) * ((width / height) / (320 / 200));
  const planeX = -dirY * planeScale;
  const planeY = dirX * planeScale;

  // Ceiling — panoramic skybox if the biome provides one (outdoor maps),
  // otherwise a flat dark fill (dungeons / interiors). The skybox image is
  // a 360° horizontally-seamless panorama; we sample a FOV-wide slice of it
  // based on the player's view angle, which gives a parallax-free far-sky
  // that scrolls smoothly when the party turns.
  const skyImg = tileset?.sky ? getImage(tileset.sky) : null;
  const skyReady = !!skyImg && imageReady(skyImg);
  const halfH = Math.floor(height / 2);

  // Ceiling height of the room the PARTY stands in. The near ceiling is drawn
  // at this height; through a doorway the taller room's ceiling shows below the
  // occlusion line (see renderCeiling). Walls are clipped to that line so the
  // near ceiling occludes the top of a tall far wall — no see-through.
  const roomH = map.ceilingHeights?.[(Math.floor(py) * map.width + Math.floor(px))] ?? 1;
  // Set true once the textured ceiling is drawn; gates the wall occlusion clip.
  let ceilingActive = false;
  const occl = getOcclLine(width);

  if (skyReady) {
    const skyW = imageWidth(skyImg!);
    const skyH = imageHeight(skyImg!);

    // Aspect-preserving sky blit: 1 dst pixel maps to the SAME number of
    // source pixels horizontally and vertically, so circular features
    // (planets, suns, moons) don't get squished into horizontal ovals when
    // the artist supplies a square (or non-extreme-aspect) image instead
    // of a true 8:1 panorama.
    //
    //   scale  = dst-px-per-src-px (uniform on both axes)
    //   sampW  = how many source px we need to span the screen width
    //
    // If sampW > skyW the source tiles horizontally — visually fine for
    // cosmic backdrops (looks like more stars/planets repeating, which is
    // plausible for "distant background"). If sampW < skyW (true wide
    // panorama like 4:1+), only a fraction is visible per frame.
    const scale = halfH / skyH;
    const sampW = width / scale;

    // Player view angle → starting X in source. One full turn (2π) scrolls
    // the source by exactly skyW pixels — i.e. the panorama "wraps" once
    // per full rotation regardless of how many tiles are visible at once.
    const angleNorm = ((angle / (2 * Math.PI)) % 1 + 1) % 1;
    let srcCur = angleNorm * skyW;

    // Cyclic blit: cover [srcCur, srcCur+sampW) modulo skyW. Each
    // contiguous slice ≤ one source-width long is blitted separately so
    // we never read past the right edge in a single drawImage call.
    let dstX = 0;
    let remainSrc = sampW;
    while (remainSrc > 0.01 && dstX < width - 0.01) {
      const srcMod = ((srcCur % skyW) + skyW) % skyW;
      const slice = Math.min(remainSrc, skyW - srcMod);
      const dstPiece = slice * scale;
      ctx.drawImage(skyImg!, srcMod, 0, slice, skyH, dstX, 0, dstPiece, halfH);
      dstX += dstPiece;
      srcCur += slice;
      remainSrc -= slice;
    }
  } else {
    // Indoor ceiling: perspective-textured per column at each column's hit-wall
    // height (low rooms → low ceiling, tall halls → high ceiling). Falls back
    // to a flat dark fill if the ceiling texture isn't ready.
    const ceilTex = tileset?.ceiling ? getTileTex(tileset.ceiling) : null;
    if (ceilTex) {
      const wallTexData = tileset?.wall ? getTileTex(tileset.wall) : null;
      renderCeiling(ctx, ceilTex, wallTexData, map, px, py, dirX, dirY, planeX, planeY, width, height, roomH, occl, lights, now);
      ceilingActive = true;
    } else {
      ctx.fillStyle = '#090910';
      ctx.fillRect(0, 0, width, halfH);
    }
  }

  // Floor
  const floorTex = tileset?.floor ? getTileTex(tileset.floor) : null;
  if (floorTex) {
    renderFloor(ctx, floorTex, px, py, dirX, dirY, planeX, planeY, width, height, lights, now);
  } else {
    ctx.fillStyle = '#2a2018';
    ctx.fillRect(0, height / 2, width, height / 2);
  }

  // Wall + door textures
  const wallImg = tileset?.wall ? getImage(tileset.wall) : null;
  const wallReady = !!wallImg && imageReady(wallImg);
  const torchImg = tileset?.wallTorch ? getImage(tileset.wallTorch) : null;
  const torchReady = !!torchImg && imageReady(torchImg);
  const decalImgs = new Map<string, ReturnType<typeof getImage>>();
  if (tileset?.wallDecals) {
    for (const [id, url] of Object.entries(tileset.wallDecals)) {
      if (!url) continue;
      const img = getImage(url);
      if (imageReady(img)) decalImgs.set(id, img);
    }
  }
  const doorImg = tileset?.door ? getImage(tileset.door) : null;
  const doorReady = !!doorImg && imageReady(doorImg);
  const questDoorImg = tileset?.doorQuest ? getImage(tileset.doorQuest) : null;
  const questDoorReady = !!questDoorImg && imageReady(questDoorImg);

  // Wall-topper silhouette (treetops / roofs / ridges) — drawn above each
  // wall column to break up the otherwise flat horizon line.
  const topperCfg = tileset?.wallTopper;
  const topperImg = topperCfg ? getImage(topperCfg.url) : null;
  const topperReady = !!topperImg && imageReady(topperImg);
  const topperRatio = topperCfg ? topperCfg.heightRatio : 0;

  const zbuffer = new Array<number>(width).fill(Infinity);

  // Draw one 1px-wide column of `img`, sampling its FULL height across the
  // screen band [bandTopF, bandBotF], clipped to the viewport. Shared by the
  // wall (one call per stacked unit-segment for tall walls), the door overlay,
  // and the wall-topper. Defined once here so the per-column loop allocates no
  // closures.
  const drawTexCol = (
    src: CanvasImageSource,
    texX: number,
    texH: number,
    bandTopF: number,
    bandBotF: number,
    sx: number,
    clipTop = 0,
    alpha = 1,
  ) => {
    const projH = bandBotF - bandTopF;
    if (projH <= 0) return;
    // Clip the top at the ceiling occlusion line so a tall far wall seen
    // through a doorway is hidden above where the near low ceiling cuts it off.
    let y0 = bandTopF < 0 ? 0 : Math.floor(bandTopF);
    if (clipTop > y0) y0 = clipTop;
    const y1 = bandBotF > height ? height : Math.floor(bandBotF);
    const h2 = y1 - y0;
    if (h2 <= 0) return;
    const sY = ((y0 - bandTopF) / projH) * texH;
    const sH = ((y1 - y0) / projH) * texH;
    if (sH <= 0) return;
    if (alpha < 1) {
      ctx.save();
      ctx.globalAlpha = alpha;
    }
    ctx.drawImage(src, texX, sY, 1, sH, sx, y0, 1, h2);
    if (alpha < 1) ctx.restore();
  };

  // Tall-wall texture (used 1:1 over the full height of walls taller than 1).
  const tallImg = tileset?.wallTall ? getImage(tileset.wallTall) : null;
  const tallReady = !!tallImg && imageReady(tallImg);

  for (let x = 0; x < width; x++) {
    const cameraX = (2 * x) / width - 1;
    const rayDirX = dirX + planeX * cameraX;
    const rayDirY = dirY + planeY * cameraX;

    let mapX = Math.floor(px);
    let mapY = Math.floor(py);

    const deltaDistX = Math.abs(1 / rayDirX);
    const deltaDistY = Math.abs(1 / rayDirY);

    let stepX: number;
    let stepY: number;
    let sideDistX: number;
    let sideDistY: number;

    if (rayDirX < 0) {
      stepX = -1;
      sideDistX = (px - mapX) * deltaDistX;
    } else {
      stepX = 1;
      sideDistX = (mapX + 1 - px) * deltaDistX;
    }
    if (rayDirY < 0) {
      stepY = -1;
      sideDistY = (py - mapY) * deltaDistY;
    } else {
      stepY = 1;
      sideDistY = (mapY + 1 - py) * deltaDistY;
    }

    let hit = false;
    let side = 0;
    let outOfBounds = false;
    for (let i = 0; i < MAX_STEPS && !hit; i++) {
      if (sideDistX < sideDistY) {
        sideDistX += deltaDistX;
        mapX += stepX;
        side = 0;
      } else {
        sideDistY += deltaDistY;
        mapY += stepY;
        side = 1;
      }
      if (mapX < 0 || mapY < 0 || mapX >= map.width || mapY >= map.height) {
        outOfBounds = true;
        break;
      }
      const tile = map.tiles[mapY * map.width + mapX];
      if (tile === 'wall' || tile === 'door') hit = true;
    }
    // Re-read tile at hit point so we know which texture to use below
    const hitTile = (!outOfBounds && hit) ? map.tiles[mapY * map.width + mapX] : 'wall';

    if (!hit && !outOfBounds) continue;

    const perpDist = side === 0 ? sideDistX - deltaDistX : sideDistY - deltaDistY;
    if (perpDist <= 0.0001) continue;
    zbuffer[x] = perpDist;

    // Per-cell wall height (tile-units; 1 = normal, 2 = tall). The wall bottom
    // is ANCHORED to the floor line and the column extends UPWARD by this
    // factor — so floor/sprite projection is unchanged and a height-1 wall
    // renders exactly as before.
    const hitIdx = mapY * map.width + mapX;
    const wallHeight = map.wallHeights?.[hitIdx] ?? 1;
    const lineHeightF = height / perpDist;        // projected height of ONE unit
    const floorLineF = height / 2 + lineHeightF / 2;       // wall→floor contact
    const wallTopF = floorLineF - lineHeightF * wallHeight; // top of full wall

    // Ceiling occlusion line: the party-room ceiling cuts off everything above
    // it. A tall far wall/ceiling seen through a doorway is hidden above this
    // line by the near low ceiling (drawn in renderCeiling). 0 = no clip.
    const occlTop = ceilingActive ? occl[x] : 0;

    const sideShade = side === 1 ? 0.65 : 1.0;
    // Ambient "light from the party" falls off by EUCLIDEAN distance, not the
    // perpendicular depth used for projection — otherwise a flat wall is lit
    // uniformly and far room corners read as bright as the wall right in front.
    // euclid = perpDist · |rayDir| (rayDir is not normalised). perpDist still
    // drives the height projection above (no fisheye).
    const rayLen = Math.sqrt(rayDirX * rayDirX + rayDirY * rayDirY);
    const fade = fog(perpDist * rayLen);
    const darkness = 1 - fade * sideShade * AMBIENT;

    // Torch walls / decorative twins render with the biome's wall texture twin.
    // Lever overlays keep the base stone face and draw the lever PNG on top
    // (alpha margins — same pattern as doors).
    const rawDecalId = hitTile === 'wall' ? map.wallDecals.get(hitIdx) : undefined;
    const eyeBlend =
      mapId && rawDecalId === 'grille' ? getGrilleEyeBlend(mapId, hitIdx, now) : 0;
    const eyesImg = eyeBlend > 0.01 ? decalImgs.get('grilleEyes') : undefined;
    const decalId = rawDecalId;
    const decalImg = decalId ? decalImgs.get(decalId) : undefined;
    const isLeverOverlay = decalId === 'lever' || decalId === 'leverOpen';
    const isTorchWall =
      hitTile === 'wall' && torchReady && map.torchWalls.has(hitIdx);
    const faceImg = isTorchWall
      ? torchImg!
      : decalImg && !isLeverOverlay
        ? decalImg
        : wallImg;
    const faceReady = isTorchWall || (decalImg && !isLeverOverlay) ? true : wallReady;

    // wallHit = texture U-coord at the hit point. The mirror flag matches the
    // ray side so neighbouring columns sample left↔right coherently.
    let wallHit: number;
    if (side === 0) wallHit = py + perpDist * rayDirY;
    else wallHit = px + perpDist * rayDirX;
    wallHit -= Math.floor(wallHit);
    const mirror = (side === 0 && rayDirX > 0) || (side === 1 && rayDirY < 0);
    const uToTexX = (w: number): number => {
      let tx = Math.floor(wallHit * w);
      if (mirror) tx = w - tx - 1;
      if (tx < 0) tx = 0;
      if (tx >= w) tx = w - 1;
      return tx;
    };

    // Clipped wall band — reused by the fallback fill and the distance shade.
    // Top is clamped to the occlusion line so the near ceiling hides the part
    // of a tall far wall that pokes above it.
    let wallDstY = wallTopF < 0 ? 0 : Math.floor(wallTopF);
    if (occlTop > wallDstY) wallDstY = occlTop;
    const wallDstEnd = floorLineF > height ? height : Math.floor(floorLineF);
    const wallDstH = wallDstEnd - wallDstY;

    if (faceReady && wallDstH > 0) {
      if (wallHeight > 1 && tallReady) {
        // Dedicated tall-wall art mapped 1:1 over the full height (window /
        // stained-glass / mural slot).
        drawTexCol(tallImg!, uToTexX(imageWidth(tallImg!)), imageHeight(tallImg!), wallTopF, floorLineF, x, occlTop);
      } else if (wallHeight > 1) {
        // Tall plain wall: draw the pre-stacked vertically-tiled texture in ONE
        // pass over the full height — no inter-segment seam. Falls back to the
        // base texture if the tiled canvas isn't built yet.
        const tiled = faceImg instanceof HTMLImageElement
          ? getTiledWall(faceImg, wallHeight)
          : null;
        if (tiled) {
          drawTexCol(tiled, uToTexX(tiled.width), tiled.height, wallTopF, floorLineF, x, occlTop);
        } else {
          drawTexCol(faceImg!, uToTexX(imageWidth(faceImg!)), imageHeight(faceImg!), wallTopF, floorLineF, x, occlTop);
        }
      } else {
        // Normal height-1 wall — single texture copy over one unit (identical
        // to the original draw).
        drawTexCol(faceImg!, uToTexX(imageWidth(faceImg!)), imageHeight(faceImg!), wallTopF, floorLineF, x, occlTop);
      }
      if (eyesImg && eyeBlend > 0.01 && wallHeight <= 1) {
        drawTexCol(
          eyesImg,
          uToTexX(imageWidth(eyesImg)),
          imageHeight(eyesImg),
          wallTopF,
          floorLineF,
          x,
          occlTop,
          eyeBlend,
        );
      }
    } else if (wallDstH > 0) {
      // Fallback solid fill when biome wall texture isn't ready yet.
      const noise = ((mapX * 73 + mapY * 41) % 5) * 4;
      const r = Math.floor((110 + noise) * sideShade * fade);
      const g = Math.floor((90 + noise) * sideShade * fade);
      const b = Math.floor((65 + noise) * sideShade * fade);
      ctx.fillStyle = `rgb(${r},${g},${b})`;
      ctx.fillRect(x, wallDstY, 1, wallDstH);
    }

    // Door overlay — runs regardless of wallReady so doors stay visible
    // even before the biome's wall texture lands. Door art covers the BOTTOM
    // unit; taller door-cells (high halls) keep wall texture on the storeys
    // above so there is no black void under the ceiling. The PNG has
    // transparent margins so the wall shows through around the frame.
    if (hitTile === 'door' && wallDstH > 0) {
      // Quest doors wear the monster-door texture; everything else the plain
      // door. Each falls back to the other if its image hasn't loaded yet.
      const isQuestDoor = map.questDoors?.has(hitIdx);
      const useQuest = isQuestDoor && questDoorReady;
      const img = useQuest ? questDoorImg! : doorReady ? doorImg! : questDoorReady ? questDoorImg! : null;
      if (img) {
        drawTexCol(img, uToTexX(imageWidth(img)), imageHeight(img), floorLineF - lineHeightF, floorLineF, x, occlTop);
      }
    }

    // Lever overlay — full wall-face UV like other wall art; plate position is
    // authored in the PNG (new-wall-lever-1 / -2). Transparent margins show stone.
    if (isLeverOverlay && decalImg && wallDstH > 0) {
      drawTexCol(
        decalImg,
        uToTexX(imageWidth(decalImg)),
        imageHeight(decalImg),
        wallTopF,
        floorLineF,
        x,
        occlTop,
      );
    }

    // Wall-topper silhouette — drawn ABOVE the wall column, sampled with the
    // same wallHit U-coord so it tiles coherently with the wall. (Outdoor
    // biomes only; indoor dungeons leave wallTopper undefined.)
    let shadeTopF = wallTopF;
    if (topperReady && topperRatio > 0) {
      const topperBandTop = wallTopF - lineHeightF * topperRatio;
      drawTexCol(topperImg!, uToTexX(imageWidth(topperImg!)), imageHeight(topperImg!), topperBandTop, wallTopF, x, occlTop);
      shadeTopF = topperBandTop;
    }

    // Distance/side darkness shade — applied last so it tints wall, door
    // overlay, and topper uniformly. Spans the visible wall band (clamped to
    // the occlusion line so it doesn't darken the near ceiling above it).
    let shadeY = shadeTopF < 0 ? 0 : Math.floor(shadeTopF);
    if (occlTop > shadeY) shadeY = occlTop;
    const shadeEnd = floorLineF > height ? height : Math.floor(floorLineF);
    const shadeH = shadeEnd - shadeY;
    if (shadeH > 0) {
      // Torch/campfire light at the wall's actual HIT POINT — varies smoothly
      // per column (not stepped per tile like the old tile-centre lookup), so
      // the source light reads as smooth on walls as it does on the floor. It's
      // evaluated at the wall BASE (h≈0, near the floor-level flame) and at the
      // TOP (h=wallHeight) so the light also fades UP the wall.
      let lbB = 0, lbT = 0, tintR = 0, tintG = 0, tintB = 0;
      if (lights && lights.length > 0) {
        const hx = px + rayDirX * perpDist;
        const hy = py + rayDirY * perpDist;
        const topDz = wallHeight - LIGHT_H;
        const baseDz2 = LIGHT_H * LIGHT_H;
        const topDz2 = topDz * topDz;
        for (const light of lights) {
          const dx = hx - light.x;
          const dy = hy - light.y;
          const horiz2 = dx * dx + dy * dy;
          if (horiz2 >= light.radius * light.radius) continue; // 3D dist only larger
          const flicker = light.flicker ? flickerFlame(now, light.x, light.y) : 1;
          const eff = light.intensity * flicker;
          const dBase = Math.sqrt(horiz2 + baseDz2);
          if (dBase < light.radius) {
            const inf = (1 - dBase / light.radius) * eff;
            if (inf > lbB) { lbB = inf; tintR = light.r; tintG = light.g; tintB = light.b; }
          }
          const dTop = Math.sqrt(horiz2 + topDz2);
          if (dTop < light.radius) {
            const inf = (1 - dTop / light.radius) * eff;
            if (inf > lbT) lbT = inf;
          }
        }
      }

      // Vertical darkness gradient: bright at the base (floor light + full
      // ambient), dark at the top (ambient × vLight(height), less source light).
      // Per-column hit point + linear interpolation = smooth in both axes.
      const baseBright = 1 - darkness; // = fade*sideShade*AMBIENT at the floor
      const darkBottom = Math.max(0, darkness - lbB * 0.75);
      const darkTop = Math.max(0, 1 - baseBright * vLight(wallHeight) - lbT * 0.75);
      if (darkBottom > 0.01 || darkTop > 0.01) {
        const g = ctx.createLinearGradient(0, wallTopF, 0, floorLineF);
        g.addColorStop(0, `rgba(0,0,0,${darkTop.toFixed(3)})`);
        g.addColorStop(1, `rgba(0,0,0,${darkBottom.toFixed(3)})`);
        ctx.fillStyle = g;
        ctx.fillRect(x, shadeY, 1, shadeH);
      }
      // Warm light tint — also a vertical gradient (brighter at the base).
      if (lbB > 0.04 || lbT > 0.04) {
        const g2 = ctx.createLinearGradient(0, wallTopF, 0, floorLineF);
        g2.addColorStop(0, `rgba(${tintR | 0},${tintG | 0},${tintB | 0},${(lbT * 0.18).toFixed(3)})`);
        g2.addColorStop(1, `rgba(${tintR | 0},${tintG | 0},${tintB | 0},${(lbB * 0.18).toFixed(3)})`);
        ctx.fillStyle = g2;
        ctx.fillRect(x, shadeY, 1, shadeH);
      }
    }
  }

  // Sprites
  const pickOut: PickEntry[] = [];
  if (sprites.length > 0) {
    const sorted = sprites.slice().sort((a, b) => {
      const da = (a.x + 0.5 - px) ** 2 + (a.y + 0.5 - py) ** 2;
      const db = (b.x + 0.5 - px) ** 2 + (b.y + 0.5 - py) ** 2;
      return db - da;
    });
    for (const s of sorted) {
      drawSprite(ctx, s, px, py, dirX, dirY, planeX, planeY, zbuffer, width, height, lights, now, pickOut);
    }
  }
  // Publish this frame's pick model (empty entries = nothing interactive).
  lastPick = { w: width, h: height, zbuffer, entries: pickOut };
}

// Perspective-textured ceiling rendered as MULTIPLE height SPANS per column, so
// a sightline crossing rooms of different ceiling heights (low→high→low, …)
// shows each room's ceiling at its true height. Per column we DDA to the first
// wall, recording every ceiling-height transition (end distance + side). Then
// we walk the spans near→far, filling the ceiling top-down with occlusion:
//   • a HIGHER ceiling behind a lower one is occluded above the near ceiling's
//     edge (clamping each span's bottom ≥ the frontier) — revealed only below;
//   • a step DOWN draws a vertical WALL RISER (the framed header above a lower
//     passage), textured from the wall.
// The final frontier is written to occl[x] so the wall loop clips a tall far
// wall to it. Per pixel: euclidean fog × vLight(height) + torch/campfire light.
// distScale(h) = (2h − 1)·halfH makes height-1 the exact mirror of the floor.
function renderCeiling(
  ctx: CanvasRenderingContext2D,
  ceilTex: TileTexture,
  wallTex: TileTexture | null,
  map: GameMap,
  px: number,
  py: number,
  dirX: number,
  dirY: number,
  planeX: number,
  planeY: number,
  w: number,
  h: number,
  roomH: number,
  occl: Int32Array,
  lights: LightSource[] | undefined,
  now: number,
) {
  const halfH = Math.floor(h / 2);
  const buf = getCeilBuf(ctx, w, halfH);
  const out = buf.data;
  const cd = ceilTex.data;
  const cw = ceilTex.w;
  const chh = ceilTex.h;
  const wtw = wallTex ? wallTex.w : 0;
  const wth = wallTex ? wallTex.h : 0;
  const wdata = wallTex ? wallTex.data : null;

  // Bake flicker into each light's effective intensity once per frame.
  const nL = lights ? lights.length : 0;
  const lEff = nL ? new Float64Array(nL) : null;
  for (let i = 0; i < nL; i++) {
    const L = lights![i];
    lEff![i] = L.intensity * (L.flicker ? flickerFlame(now, L.x, L.y) : 1);
  }

  // Reused per-column span buffers: ceiling height, far-edge distance, and the
  // grid side crossed at that edge (for riser texturing).
  const sH = new Float64Array(MAX_CEIL_SPANS);
  const sD1 = new Float64Array(MAX_CEIL_SPANS);
  const sSide = new Int8Array(MAX_CEIL_SPANS);

  for (let x = 0; x < w; x++) {
    const cameraX = (2 * x) / w - 1;
    const rayDirX = dirX + planeX * cameraX;
    const rayDirY = dirY + planeY * cameraX;
    const rayLen = Math.sqrt(rayDirX * rayDirX + rayDirY * rayDirY); // perp→euclid

    // DDA — mirrors the wall loop so the ceiling meets the wall exactly. Also
    // records the room-exit distance dB and the side crossed there.
    let mapX = Math.floor(px);
    let mapY = Math.floor(py);
    const deltaDistX = Math.abs(1 / rayDirX);
    const deltaDistY = Math.abs(1 / rayDirY);
    let stepX: number, stepY: number, sideDistX: number, sideDistY: number;
    if (rayDirX < 0) { stepX = -1; sideDistX = (px - mapX) * deltaDistX; }
    else { stepX = 1; sideDistX = (mapX + 1 - px) * deltaDistX; }
    if (rayDirY < 0) { stepY = -1; sideDistY = (py - mapY) * deltaDistY; }
    else { stepY = 1; sideDistY = (mapY + 1 - py) * deltaDistY; }
    let perpDist = 64, side = 0;
    let curH = roomH, nSpan = 0;
    for (let i = 0; i < MAX_STEPS; i++) {
      if (sideDistX < sideDistY) { sideDistX += deltaDistX; mapX += stepX; side = 0; }
      else { sideDistY += deltaDistY; mapY += stepY; side = 1; }
      if (mapX < 0 || mapY < 0 || mapX >= map.width || mapY >= map.height) break;
      const idx = mapY * map.width + mapX;
      const entry = side === 0 ? sideDistX - deltaDistX : sideDistY - deltaDistY;
      const cellCeil = map.ceilingHeights?.[idx] ?? curH;
      if (cellCeil !== curH && nSpan < MAX_CEIL_SPANS - 1) {
        sH[nSpan] = curH; sD1[nSpan] = entry; sSide[nSpan] = side; nSpan++;
        curH = cellCeil;
      }
      const t = map.tiles[idx];
      if (t === 'wall' || t === 'door') { perpDist = entry; break; }
    }
    if (perpDist <= 0.0001) perpDist = 64;
    sH[nSpan] = curH; sD1[nSpan] = perpDist; sSide[nSpan] = side; nSpan++;

    // Walk spans near→far, filling the ceiling top-down. Each span's bottom is
    // clamped ≥ the frontier, so a higher ceiling behind a lower one is occluded
    // above the near edge; a step DOWN draws a wall riser between them.
    let filledY = 0;
    for (let s = 0; s < nSpan; s++) {
      const hgt = sH[s];
      const d1 = sD1[s];
      const distScale = (2 * hgt - 1) * halfH;
      const vseg = vLight(hgt);
      let botI = Math.floor(halfH - distScale / d1);
      if (botI > halfH) botI = halfH;
      if (botI < filledY) botI = filledY;
      for (let y = filledY; y < botI; y++) {
        const dstIdx = (y * w + x) * 4;
        const dist = distScale / (halfH - y);
        const wx = px + dist * rayDirX;
        const wy = py + dist * rayDirY;
        let tx = ((wx - Math.floor(wx)) * cw) | 0;
        let ty = ((wy - Math.floor(wy)) * chh) | 0;
        if (tx < 0) tx += cw; if (tx >= cw) tx = cw - 1;
        if (ty < 0) ty += chh; if (ty >= chh) ty = chh - 1;
        const src = (ty * cw + tx) * 4;
        let bright = fog(dist * rayLen) * AMBIENT * vseg;
        let lb = 0, lcr = 0, lcg = 0, lcb = 0;
        for (let i = 0; i < nL; i++) {
          const L = lights![i];
          const dx = wx - L.x, dy = wy - L.y;
          const d2 = dx * dx + dy * dy;
          if (d2 >= L.radius * L.radius) continue;
          const inf = (1 - Math.sqrt(d2) / L.radius) * lEff![i];
          if (inf > lb) { lb = inf; lcr = L.r; lcg = L.g; lcb = L.b; }
        }
        if (lb > 0) bright += lb * 0.75;
        const fr = ((bright > 1 ? 1 : bright) * 256) | 0;
        let r = (cd[src] * fr) >> 8;
        let g = (cd[src + 1] * fr) >> 8;
        let b = (cd[src + 2] * fr) >> 8;
        if (lb > 0.04) { const ta = lb * 0.18; r += lcr * ta; g += lcg * ta; b += lcb * ta; }
        out[dstIdx] = r; out[dstIdx + 1] = g; out[dstIdx + 2] = b; out[dstIdx + 3] = 255;
      }
      filledY = botI;

      // Down-step riser: a vertical wall face from the next (lower) ceiling up
      // to this one, at the transition distance — the framed header over a lower
      // passage. Without a wall texture, the next span fills it as ceiling.
      if (s < nSpan - 1 && wdata) {
        const hNext = sH[s + 1];
        if (hNext < hgt) {
          let rbI = Math.floor(halfH - ((2 * hNext - 1) * halfH) / d1);
          if (rbI > halfH) rbI = halfH;
          if (rbI > filledY) {
            const wxB = px + d1 * rayDirX;
            const wyB = py + d1 * rayDirY;
            const u = sSide[s] === 0 ? wyB - Math.floor(wyB) : wxB - Math.floor(wxB);
            let rtx = (u * wtw) | 0;
            if (rtx < 0) rtx += wtw; if (rtx >= wtw) rtx = wtw - 1;
            const rBase = fog(d1 * rayLen) * AMBIENT * (sSide[s] === 1 ? 0.65 : 1.0);
            let lb = 0, lcr = 0, lcg = 0, lcb = 0;
            for (let i = 0; i < nL; i++) {
              const L = lights![i];
              const dx = wxB - L.x, dy = wyB - L.y;
              const d2 = dx * dx + dy * dy;
              if (d2 >= L.radius * L.radius) continue;
              const inf = (1 - Math.sqrt(d2) / L.radius) * lEff![i];
              if (inf > lb) { lb = inf; lcr = L.r; lcg = L.g; lcb = L.b; }
            }
            for (let y = filledY; y < rbI; y++) {
              const dstIdx = (y * w + x) * 4;
              const hp = 0.5 + (d1 * (halfH - y)) / (2 * halfH);
              let v = hgt - hp; v -= Math.floor(v);
              let tyv = (v * wth) | 0; if (tyv >= wth) tyv = wth - 1;
              const src = (tyv * wtw + rtx) * 4;
              let bright = rBase * vLight(hp);
              if (lb > 0) bright += lb * 0.75;
              const fr = ((bright > 1 ? 1 : bright) * 256) | 0;
              let r = (wdata[src] * fr) >> 8;
              let g = (wdata[src + 1] * fr) >> 8;
              let b = (wdata[src + 2] * fr) >> 8;
              if (lb > 0.04) { const ta = lb * 0.18; r += lcr * ta; g += lcg * ta; b += lcb * ta; }
              out[dstIdx] = r; out[dstIdx + 1] = g; out[dstIdx + 2] = b; out[dstIdx + 3] = 255;
            }
            filledY = rbI;
          }
        }
      }
    }
    occl[x] = filledY;
    // Remaining below the last ceiling/riser is wall — fill dark (wall paints over).
    for (let y = filledY; y < halfH; y++) {
      const dstIdx = (y * w + x) * 4;
      out[dstIdx] = 9; out[dstIdx + 1] = 9; out[dstIdx + 2] = 16; out[dstIdx + 3] = 255;
    }
  }
  ctx.putImageData(buf, 0, 0);
}

function renderFloor(
  ctx: CanvasRenderingContext2D,
  floorTex: TileTexture,
  px: number,
  py: number,
  dirX: number,
  dirY: number,
  planeX: number,
  planeY: number,
  w: number,
  h: number,
  lights: LightSource[] | undefined,
  now: number,
) {
  const halfH = Math.floor(h / 2);
  const buf = getFloorBuf(ctx, w, halfH);
  const out = buf.data;
  const fd = floorTex.data;
  const fw = floorTex.w;
  const fh = floorTex.h;

  const rayDirX0 = dirX - planeX;
  const rayDirY0 = dirY - planeY;
  const rayDirX1 = dirX + planeX;
  const rayDirY1 = dirY + planeY;

  const dRayDirX = (rayDirX1 - rayDirX0) / w;
  const dRayDirY = (rayDirY1 - rayDirY0) / w;

  // Per-column ray length for radial (euclidean) fog.
  const rayLen = getRayLenBuf(w);
  for (let x = 0; x < w; x++) {
    const rx = rayDirX0 + dRayDirX * x;
    const ry = rayDirY0 + dRayDirY * x;
    rayLen[x] = Math.sqrt(rx * rx + ry * ry);
  }

  // Bake flicker into each light's effective intensity once per frame.
  const nL = lights ? lights.length : 0;
  const lEff = nL ? new Float64Array(nL) : null;
  for (let i = 0; i < nL; i++) {
    const L = lights![i];
    lEff![i] = L.intensity * (L.flicker ? flickerFlame(now, L.x, L.y) : 1);
  }

  for (let y = 0; y < halfH; y++) {
    const p = y + 1;
    const rowDistance = halfH / p;

    const floorStepX = rowDistance * dRayDirX;
    const floorStepY = rowDistance * dRayDirY;

    let floorX = px + rowDistance * rayDirX0;
    let floorY = py + rowDistance * rayDirY0;

    let dstIdx = y * w * 4;

    for (let x = 0; x < w; x++) {
      let fx = floorX - Math.floor(floorX);
      let fy = floorY - Math.floor(floorY);
      let tx = (fx * fw) | 0;
      let ty = (fy * fh) | 0;
      if (tx < 0) tx += fw;
      if (ty < 0) ty += fh;
      if (tx >= fw) tx = fw - 1;
      if (ty >= fh) ty = fh - 1;

      // Radial ambient + per-pixel torch/campfire light (same falloff as walls).
      let bright = fog(rowDistance * rayLen[x]) * AMBIENT;
      let lb = 0, lcr = 0, lcg = 0, lcb = 0;
      for (let i = 0; i < nL; i++) {
        const L = lights![i];
        const dx = floorX - L.x, dy = floorY - L.y;
        const d2 = dx * dx + dy * dy;
        if (d2 >= L.radius * L.radius) continue;
        const inf = (1 - Math.sqrt(d2) / L.radius) * lEff![i];
        if (inf > lb) { lb = inf; lcr = L.r; lcg = L.g; lcb = L.b; }
      }
      if (lb > 0) bright += lb * 0.75;
      const fr = ((bright > 1 ? 1 : bright) * 256) | 0;

      const srcIdx = (ty * fw + tx) * 4;
      let r = (fd[srcIdx] * fr) >> 8;
      let g = (fd[srcIdx + 1] * fr) >> 8;
      let b = (fd[srcIdx + 2] * fr) >> 8;
      if (lb > 0.04) {
        const ta = lb * 0.18;
        r += lcr * ta; g += lcg * ta; b += lcb * ta;
      }
      out[dstIdx] = r;
      out[dstIdx + 1] = g;
      out[dstIdx + 2] = b;
      out[dstIdx + 3] = 255;

      dstIdx += 4;
      floorX += floorStepX;
      floorY += floorStepY;
    }
  }

  ctx.putImageData(buf, 0, halfH);
}

// Reusable offscreen canvas for sprite light tinting
let _tintCanvas: HTMLCanvasElement | null = null;
let _tintCtx: CanvasRenderingContext2D | null = null;

function getTintCanvas(w: number, h: number): CanvasRenderingContext2D | null {
  if (!_tintCanvas) {
    _tintCanvas = document.createElement('canvas');
    _tintCtx = _tintCanvas.getContext('2d');
  }
  if (!_tintCtx) return null;
  if (_tintCanvas.width < w) _tintCanvas.width = w;
  if (_tintCanvas.height < h) _tintCanvas.height = h;
  return _tintCtx;
}

function drawSprite(
  ctx: CanvasRenderingContext2D,
  s: SpriteRender,
  px: number,
  py: number,
  dirX: number,
  dirY: number,
  planeX: number,
  planeY: number,
  zbuffer: number[],
  w: number,
  h: number,
  lights: LightSource[] | undefined,
  now: number,
  pickOut?: PickEntry[],
) {
  if (!imageReady(s.image)) return;

  const sprX = s.x + 0.5 - px;
  const sprY = s.y + 0.5 - py;

  const det = planeX * dirY - dirX * planeY;
  if (Math.abs(det) < 1e-9) return;
  const invDet = 1 / det;
  const transformX = invDet * (dirY * sprX - dirX * sprY);
  const transformY = invDet * (-planeY * sprX + planeX * sprY);

  if (transformY <= 0.05) return;

  const spriteScreenX = (w / 2) * (1 + transformX / transformY);
  const unitHeight = Math.abs(h / transformY); // projected height of a 1-unit man
  const scale = s.scale ?? 1;
  const spriteHeight = unitHeight * scale;
  const spriteWidth = spriteHeight;

  // Anchor feet on floor projection. `feetFrac` is a fraction of the source
  // canvas, so it must scale with the whole billboard; otherwise scaled sprites
  // with transparent padding drift vertically.
  const feetFrac = s.feetFrac ?? 1.0;
  const zOffset = s.zOffset ?? 0;
  const drawStartY = Math.floor(
    h / 2 + unitHeight * (0.5 - zOffset - feetFrac * scale),
  );
  const drawEndY = Math.floor(drawStartY + spriteHeight);

  const drawStartX = spriteScreenX - spriteWidth / 2;
  const drawEndX = spriteScreenX + spriteWidth / 2;

  const visStartX = Math.max(0, Math.floor(drawStartX));
  const visEndX = Math.min(w, Math.ceil(drawEndX));
  if (visEndX - visStartX <= 0) return;

  const imgW = imageWidth(s.image);
  const imgH = imageHeight(s.image);

  // Record this sprite into the frame's pick model (it's on-screen and its
  // geometry is now known). Alpha-tested hit detection happens later in
  // pickSpriteAt, on pointer events.
  if (s.pickId && s.spriteUrl && pickOut) {
    const amap = getSpriteAlphaMap(s.spriteUrl);
    if (amap) {
      pickOut.push({
        id: s.pickId,
        kind: s.pickKind ?? 'prop',
        transformY,
        drawStartX,
        spriteWidth,
        drawStartY,
        drawEndY,
        alpha: amap.a,
        aw: amap.w,
        ah: amap.h,
      });
    }
  }

  // Hover highlight — crisp gold silhouette outline drawn BEHIND the sprite,
  // so the sprite columns below cover the centre and leave only a thin ring
  // that hugs the figure's outline.
  if (s.highlight) {
    const offW = visEndX - visStartX;
    const offH = Math.max(1, drawEndY - drawStartY);
    const tctx = getTintCanvas(offW, offH);
    if (tctx) {
      tctx.clearRect(0, 0, offW, offH);
      for (let stripe = visStartX; stripe < visEndX; stripe++) {
        const u = (stripe - drawStartX) / spriteWidth;
        if (u < 0 || u >= 1) continue;
        const texX = Math.floor(u * imgW);
        tctx.drawImage(s.image, texX, 0, 1, imgH, stripe - visStartX, 0, 1, offH);
      }
      tctx.globalCompositeOperation = 'source-atop';
      tctx.fillStyle = '#ffd76b';
      tctx.fillRect(0, 0, offW, offH);
      tctx.globalCompositeOperation = 'source-over';
      const O = 2;
      const offs = [[-O, 0], [O, 0], [0, -O], [0, O], [-O, -O], [O, -O], [-O, O], [O, O]];
      for (const [ox, oy] of offs) {
        ctx.drawImage(_tintCanvas!, 0, 0, offW, offH, visStartX + ox, drawStartY + oy, offW, offH);
      }
    }
  }

  // Distance fog DARKENS the sprite (black overlay below) rather than making
  // it transparent — alpha is reserved for genuine transparency (combat prop
  // fade, death fade) via `spriteAlpha`. This keeps chests/enemies opaque.
  // Radial (euclidean) ambient, so it matches the floor the sprite stands on.
  const fogB = fog(Math.sqrt(sprX * sprX + sprY * sprY));
  // Torch/campfire light at the sprite's tile — same falloff as walls/floor,
  // INCLUDING flicker lights (a chest in a torch pool but far from the party
  // must not be a black blob; the floor under it is already lit).
  let lightBoost = 0, tintR = 0, tintG = 0, tintB = 0;
  if (lights) {
    const sxw = s.x + 0.5, syw = s.y + 0.5;
    for (const L of lights) {
      const dx = sxw - L.x, dy = syw - L.y;
      const d2 = dx * dx + dy * dy;
      if (d2 >= L.radius * L.radius) continue;
      const fl = L.flicker ? flickerFlame(now, L.x, L.y) : 1;
      const inf = (1 - Math.sqrt(d2) / L.radius) * L.intensity * fl;
      if (inf > lightBoost) { lightBoost = inf; tintR = L.r; tintG = L.g; tintB = L.b; }
    }
  }
  const spriteAlpha = s.alpha ?? 1;
  const useAlpha = spriteAlpha < 0.99;
  if (useAlpha) ctx.globalAlpha = spriteAlpha;

  for (let stripe = visStartX; stripe < visEndX; stripe++) {
    if (transformY >= zbuffer[stripe]) continue;
    const u = (stripe - drawStartX) / spriteWidth;
    if (u < 0 || u >= 1) continue;
    const texX = Math.floor(u * imgW);
    ctx.drawImage(
      s.image,
      texX,
      0,
      1,
      imgH,
      stripe,
      drawStartY,
      1,
      drawEndY - drawStartY,
    );
  }

  if (useAlpha) ctx.globalAlpha = 1;

  // Brightness = the BRIGHTER of the party's own glow (fog·SPRITE_GLOW — lights
  // a foe standing next to the party) and any light source's pool
  // (lightBoost·0.75). Taking the max, not the sum, keeps a sprite that's both
  // near the party AND in a torch pool from blowing out. Emissive sprites
  // (minBright) floor it.
  let darkA = 1 - Math.max(fogB * SPRITE_GLOW, lightBoost * 0.75);
  const minB = s.minBright ?? 0;
  if (darkA > 1 - minB) darkA = 1 - minB;
  if (darkA < 0) darkA = 0;
  if (darkA > 0.02) {
    const offW = visEndX - visStartX;
    const offH = Math.max(1, drawEndY - drawStartY);
    const tctx = getTintCanvas(offW, offH);
    if (tctx) {
      tctx.clearRect(0, 0, offW, offH);
      for (let stripe = visStartX; stripe < visEndX; stripe++) {
        if (transformY >= zbuffer[stripe]) continue;
        const u = (stripe - drawStartX) / spriteWidth;
        if (u < 0 || u >= 1) continue;
        const texX = Math.floor(u * imgW);
        tctx.drawImage(s.image, texX, 0, 1, imgH, stripe - visStartX, 0, 1, offH);
      }
      tctx.globalCompositeOperation = 'source-atop';
      tctx.fillStyle = `rgba(0,0,0,${darkA.toFixed(3)})`;
      tctx.fillRect(0, 0, offW, offH);
      tctx.globalCompositeOperation = 'source-over';
      const prevA = ctx.globalAlpha;
      if (useAlpha) ctx.globalAlpha = spriteAlpha;
      ctx.drawImage(_tintCanvas!, 0, 0, offW, offH, visStartX, drawStartY, offW, offH);
      ctx.globalAlpha = prevA;
    }
  }

  // Warm light tint overlay — reuses the lightBoost/color computed above.
  if (lightBoost > 0.008) {
    {
      const offW = visEndX - visStartX;
      const offH = Math.max(1, drawEndY - drawStartY);
      const tctx = getTintCanvas(offW, offH);
      if (tctx) {
        // Clear just the region we'll use
        tctx.clearRect(0, 0, offW, offH);

        // Draw sprite columns onto offscreen (same loop as above but offset to 0,0)
        for (let stripe = visStartX; stripe < visEndX; stripe++) {
          if (transformY >= zbuffer[stripe]) continue;
          const u = (stripe - drawStartX) / spriteWidth;
          if (u < 0 || u >= 1) continue;
          const texX = Math.floor(u * imgW);
          tctx.drawImage(s.image, texX, 0, 1, imgH, stripe - visStartX, 0, 1, offH);
        }

        // Replace the offscreen copy with a PURE alpha-clipped color mask.
        // `source-atop` kept almost the entire source sprite in this canvas;
        // drawing that copy with `lighter` below effectively added the sprite
        // to itself and blew highlights out near torches/campfires.
        tctx.globalCompositeOperation = 'source-in';
        const tintAlpha = Math.min(0.22, lightBoost * 0.18);
        tctx.fillStyle = `rgba(${tintR | 0},${tintG | 0},${tintB | 0},${tintAlpha.toFixed(3)})`;
        tctx.fillRect(0, 0, offW, offH);
        tctx.globalCompositeOperation = 'source-over';

        // Normal alpha compositing warms the sprite without duplicating its
        // luminance. Respect genuine sprite fades as well.
        const prevA = ctx.globalAlpha;
        if (useAlpha) ctx.globalAlpha = spriteAlpha;
        ctx.drawImage(_tintCanvas!, 0, 0, offW, offH, visStartX, drawStartY, offW, offH);
        ctx.globalAlpha = prevA;
      }
    }
  }
}

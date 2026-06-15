import type { GameMap } from '../world/map';
import { getImage, imageHeight, imageReady, imageWidth } from './sprites';
import type { LightSource } from './lighting';

const FOV = (75 * Math.PI) / 180;
const MAX_STEPS = 96;
/** Darkness "fog" brightness, 1 (near) → FOG_MIN (far), via a smoothstep over
 *  [FOG_NEAR, FOG_FAR]. Decouples "how CLOSE the dark starts" (FOG_NEAR) from
 *  "how SOFT the reveal is" (the width FOG_FAR − FOG_NEAR): small near + wide
 *  band = dark closes in early but unveils gently, with no hard edge. FOG_MIN
 *  keeps far surfaces a faint haze, not an absolute black void. */
const FOG_NEAR = 1.5;
const FOG_FAR = 9;
const FOG_MIN = 0.1;
function fog(dist: number): number {
  if (dist <= FOG_NEAR) return 1;
  if (dist >= FOG_FAR) return FOG_MIN;
  const t = (dist - FOG_NEAR) / (FOG_FAR - FOG_NEAR);
  const s = t * t * (3 - 2 * t); // smoothstep
  return 1 - (1 - FOG_MIN) * s;
}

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
const AMBIENT = 0.78;

export interface SpriteRender {
  x: number;
  y: number;
  image: HTMLImageElement;
  feetFrac?: number;
  alpha?: number;
  /** Draw a crisp gold silhouette outline behind the sprite (hover highlight). */
  highlight?: boolean;
}

export interface RaycastInput {
  map: GameMap;
  px: number;
  py: number;
  angle: number;
  width: number;
  height: number;
  sprites: SpriteRender[];
  tileset?: {
    wall?: string;
    floor?: string;
    door?: string;
    doorQuest?: string;
    wallTorch?: string;
    sky?: string;
    wallTopper?: { url: string; heightRatio: number };
  };
  lights?: LightSource[];
  now?: number;
}

interface FloorTexture {
  data: Uint8ClampedArray;
  w: number;
  h: number;
}

const floorTexCache = new Map<string, FloorTexture>();

function getFloorTex(url: string): FloorTexture | null {
  const cached = floorTexCache.get(url);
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
  const fd: FloorTexture = { data: id.data, w, h };
  floorTexCache.set(url, fd);
  return fd;
}

let floorBuf: ImageData | null = null;
function getFloorBuf(ctx: CanvasRenderingContext2D, w: number, h: number): ImageData {
  if (!floorBuf || floorBuf.width !== w || floorBuf.height !== h) {
    floorBuf = ctx.createImageData(w, h);
  }
  return floorBuf;
}

export function render(ctx: CanvasRenderingContext2D, input: RaycastInput) {
  const { map, px, py, angle, width, height, sprites, tileset, lights, now = 0 } = input;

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
    ctx.fillStyle = '#090910';
    ctx.fillRect(0, 0, width, halfH);
  }

  // Floor
  const floorTex = tileset?.floor ? getFloorTex(tileset.floor) : null;
  if (floorTex) {
    renderFloor(ctx, floorTex, px, py, dirX, dirY, planeX, planeY, width, height);
  } else {
    ctx.fillStyle = '#2a2018';
    ctx.fillRect(0, height / 2, width, height / 2);
  }

  // Light overlays on floor and ceiling (projected radial gradients)
  if (lights && lights.length > 0) {
    renderLightOverlays(ctx, px, py, dirX, dirY, planeX, planeY, width, height, lights, now);
  }

  // Wall + door textures
  const wallImg = tileset?.wall ? getImage(tileset.wall) : null;
  const wallReady = !!wallImg && imageReady(wallImg);
  const torchImg = tileset?.wallTorch ? getImage(tileset.wallTorch) : null;
  const torchReady = !!torchImg && imageReady(torchImg);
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

    const lineHeightF = height / perpDist;
    const unclippedStartF = height / 2 - lineHeightF / 2;
    let drawStart = Math.floor(unclippedStartF);
    let drawEnd = Math.floor(unclippedStartF + lineHeightF);
    if (drawEnd <= drawStart) continue;

    const sideShade = side === 1 ? 0.65 : 1.0;
    const fade = fog(perpDist);
    const darkness = 1 - fade * sideShade * AMBIENT;

    // Torch walls render with the biome's lit-torch texture twin.
    const isTorchWall =
      hitTile === 'wall' && torchReady && map.torchWalls.has(mapY * map.width + mapX);
    const faceImg = isTorchWall ? torchImg! : wallImg;
    const faceReady = isTorchWall ? true : wallReady;

    // wallHit (texture U-coord) and the visible-vertical fraction of the
    // projected wall column — computed once so both the wall draw and the
    // door overlay can reuse them. The door overlay must work independently
    // of wallReady: if the biome wall texture hasn't loaded yet, we still
    // want the door silhouette to show on top of the fallback fill.
    let wallHit: number;
    if (side === 0) wallHit = py + perpDist * rayDirY;
    else wallHit = px + perpDist * rayDirX;
    wallHit -= Math.floor(wallHit);

    const fracTop = drawStart < 0 ? (0 - unclippedStartF) / lineHeightF : 0;
    const fracBotRaw = drawEnd > height ? (height - unclippedStartF) / lineHeightF : 1;
    const fracBot = Math.max(fracTop, fracBotRaw);
    const dstY = drawStart < 0 ? 0 : drawStart;
    const dstEnd = drawEnd > height ? height : drawEnd;
    const dstH = dstEnd - dstY;

    if (faceReady) {
      const wallW = imageWidth(faceImg!);
      const wallH = imageHeight(faceImg!);

      let texX = Math.floor(wallHit * wallW);
      if (side === 0 && rayDirX > 0) texX = wallW - texX - 1;
      if (side === 1 && rayDirY < 0) texX = wallW - texX - 1;
      if (texX < 0) texX = 0;
      if (texX >= wallW) texX = wallW - 1;

      const srcY = fracTop * wallH;
      const srcH = (fracBot - fracTop) * wallH;

      if (srcH > 0 && dstH > 0) {
        ctx.drawImage(faceImg!, texX, srcY, 1, srcH, x, dstY, 1, dstH);
      }
    } else if (dstH > 0) {
      // Fallback solid fill when biome wall texture isn't ready yet.
      const noise = ((mapX * 73 + mapY * 41) % 5) * 4;
      const r = Math.floor((110 + noise) * sideShade * fade);
      const g = Math.floor((90 + noise) * sideShade * fade);
      const b = Math.floor((65 + noise) * sideShade * fade);
      ctx.fillStyle = `rgb(${r},${g},${b})`;
      ctx.fillRect(x, dstY, 1, dstH);
    }

    // Door overlay — runs regardless of wallReady so doors stay visible
    // even before the biome's wall texture lands. The door PNG has
    // transparent margins so the wall (or fallback fill) shows through.
    if (hitTile === 'door' && dstH > 0) {
      // Quest doors wear the monster-door texture; everything else the plain
      // door. Each falls back to the other if its image hasn't loaded yet.
      const isQuestDoor = map.questDoors?.has(mapY * map.width + mapX);
      const useQuest = isQuestDoor && questDoorReady;
      const img = useQuest ? questDoorImg! : doorReady ? doorImg! : questDoorReady ? questDoorImg! : null;
      if (img) {
        const dW = imageWidth(img);
        const dH = imageHeight(img);
        const dTexX = Math.max(0, Math.min(dW - 1, Math.floor(wallHit * dW)));
        const dSrcY = fracTop * dH;
        const dSrcH = (fracBot - fracTop) * dH;
        if (dSrcH > 0) {
          ctx.drawImage(img, dTexX, dSrcY, 1, dSrcH, x, dstY, 1, dstH);
        }
      }
    }

    // Wall-topper silhouette — drawn ABOVE the wall column. Sits in the
    // dst range [unclippedStartF - topperLineH, unclippedStartF] and is
    // sampled with the same wallHit U-coord as the wall, so the silhouette
    // tiles coherently. Clipped to viewport top when the topper extends
    // off-screen on close walls. Texture has transparent margins above
    // the silhouette peaks so the skybox shows through.
    let topperDstY = dstY;
    let topperDstH = 0;
    if (topperReady && topperRatio > 0) {
      const topperLineH = lineHeightF * topperRatio;
      const topperUnclippedTopF = unclippedStartF - topperLineH;
      const topperUnclippedBotF = unclippedStartF;
      const topperDrawTop = Math.max(0, Math.floor(topperUnclippedTopF));
      const topperDrawBot = Math.min(height, Math.floor(topperUnclippedBotF));
      const tDstH = topperDrawBot - topperDrawTop;
      if (tDstH > 0) {
        const tW = imageWidth(topperImg!);
        const tH = imageHeight(topperImg!);
        let tTexX = Math.floor(wallHit * tW);
        if (side === 0 && rayDirX > 0) tTexX = tW - tTexX - 1;
        if (side === 1 && rayDirY < 0) tTexX = tW - tTexX - 1;
        if (tTexX < 0) tTexX = 0;
        if (tTexX >= tW) tTexX = tW - 1;
        const fracClipTop = Math.max(0, (topperDrawTop - topperUnclippedTopF) / topperLineH);
        const fracClipBot = Math.min(1, (topperDrawBot - topperUnclippedTopF) / topperLineH);
        const tSrcY = fracClipTop * tH;
        const tSrcH = (fracClipBot - fracClipTop) * tH;
        if (tSrcH > 0) {
          ctx.drawImage(topperImg!, tTexX, tSrcY, 1, tSrcH, x, topperDrawTop, 1, tDstH);
          topperDstY = topperDrawTop;
          topperDstH = tDstH;
        }
      }
    }

    // Distance/side darkness shade — applied last so it tints wall, door
    // overlay, and topper uniformly. Shaded rect spans union of wall +
    // topper so the silhouette also fades with distance.
    const shadeY = topperDstH > 0 ? topperDstY : dstY;
    const shadeH = (topperDstH > 0 ? dstY - topperDstY : 0) + dstH;
    if (shadeH > 0) {
      // Compute light influence at the hit tile
      let lightBoost = 0;
      let tintR = 0, tintG = 0, tintB = 0;
      if (lights && lights.length > 0) {
        const hwx = mapX + 0.5;
        const hwy = mapY + 0.5;
        for (const light of lights) {
          const dx = hwx - light.x;
          const dy = hwy - light.y;
          const distSq = dx * dx + dy * dy;
          const radSq = light.radius * light.radius;
          if (distSq >= radSq) continue;
          // Linear (distance-based) falloff → light spreads gradually and
          // tapers softly to the edge, instead of a t² ring that fills evenly
          // then drops off within a tile.
          const t = 1 - Math.sqrt(distSq) / light.radius;
          const flicker = light.flicker
            ? flickerFlame(now, light.x, light.y)
            : 1;
          const influence = t * light.intensity * flicker;
          if (influence > lightBoost) {
            lightBoost = influence;
            tintR = light.r;
            tintG = light.g;
            tintB = light.b;
          }
        }
      }

      const adjustedDarkness = Math.max(0, darkness - lightBoost * 0.75);
      if (adjustedDarkness > 0.01) {
        ctx.fillStyle = `rgba(0,0,0,${adjustedDarkness.toFixed(3)})`;
        ctx.fillRect(x, shadeY, 1, shadeH);
      }
      if (lightBoost > 0.04) {
        const tintAlpha = lightBoost * 0.18;
        ctx.fillStyle = `rgba(${tintR | 0},${tintG | 0},${tintB | 0},${tintAlpha.toFixed(3)})`;
        ctx.fillRect(x, shadeY, 1, shadeH);
      }
    }
  }

  // Sprites
  if (sprites.length > 0) {
    const sorted = sprites.slice().sort((a, b) => {
      const da = (a.x + 0.5 - px) ** 2 + (a.y + 0.5 - py) ** 2;
      const db = (b.x + 0.5 - px) ** 2 + (b.y + 0.5 - py) ** 2;
      return db - da;
    });
    for (const s of sorted) {
      drawSprite(ctx, s, px, py, dirX, dirY, planeX, planeY, zbuffer, width, height, lights);
    }
  }
}

function renderLightOverlays(
  ctx: CanvasRenderingContext2D,
  px: number,
  py: number,
  dirX: number,
  dirY: number,
  planeX: number,
  planeY: number,
  w: number,
  h: number,
  lights: LightSource[],
  now: number,
) {
  const halfH = h / 2;
  const det = planeX * dirY - dirX * planeY;
  if (Math.abs(det) < 1e-9) return;
  const invDet = 1 / det;
  const prevOp = ctx.globalCompositeOperation;
  ctx.globalCompositeOperation = 'lighter';

  for (const light of lights) {
    const sprX = light.x - px;
    const sprY = light.y - py;
    const transformX = invDet * (dirY * sprX - dirX * sprY);
    const transformY = invDet * (-planeY * sprX + planeX * sprY);
    if (transformY <= 0.1) continue;

    const flicker = light.flicker
      ? flickerFlame(now, light.x, light.y)
      : 1;

    const screenX = (w / 2) * (1 + transformX / transformY);
    const floorScreenY = halfH + halfH / transformY;  // projected floor position
    const ceilScreenY = halfH - halfH / transformY;   // projected ceiling position
    const gradRadius = (light.radius / transformY) * halfH * 1.4 * flicker;

    const alpha = (0.14 * light.intensity * flicker).toFixed(3);
    const { r, g, b } = light;

    // Floor glow — extra mid stops give a soft, gradual rolloff instead of a
    // hard-edged disc.
    const midA = (0.14 * light.intensity * flicker * 0.45).toFixed(3);
    const fg = ctx.createRadialGradient(screenX, floorScreenY, 0, screenX, floorScreenY, gradRadius);
    fg.addColorStop(0, `rgba(${r},${g},${b},${alpha})`);
    fg.addColorStop(0.5, `rgba(${r},${g},${b},${midA})`);
    fg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = fg;
    ctx.fillRect(Math.max(0, screenX - gradRadius), halfH, Math.min(w, gradRadius * 2), halfH);

    // Subtle ceiling warm glow (very faint)
    const ceilAlpha = (0.05 * light.intensity * flicker).toFixed(3);
    const cg = ctx.createRadialGradient(screenX, Math.max(0, ceilScreenY), 0, screenX, Math.max(0, ceilScreenY), gradRadius * 0.6);
    cg.addColorStop(0, `rgba(${r},${g},${b},${ceilAlpha})`);
    cg.addColorStop(0.55, `rgba(${r},${g},${b},${(Number(ceilAlpha) * 0.45).toFixed(3)})`);
    cg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = cg;
    ctx.fillRect(Math.max(0, screenX - gradRadius), 0, Math.min(w, gradRadius * 2), halfH);
  }

  ctx.globalCompositeOperation = prevOp;
}

function renderFloor(
  ctx: CanvasRenderingContext2D,
  floorTex: FloorTexture,
  px: number,
  py: number,
  dirX: number,
  dirY: number,
  planeX: number,
  planeY: number,
  w: number,
  h: number,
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

  for (let y = 0; y < halfH; y++) {
    const p = y + 1;
    const rowDistance = halfH / p;

    const floorStepX = rowDistance * dRayDirX;
    const floorStepY = rowDistance * dRayDirY;

    let floorX = px + rowDistance * rayDirX0;
    let floorY = py + rowDistance * rayDirY0;

    const fade = fog(rowDistance) * AMBIENT;
    const fr = (fade * 256) | 0;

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

      const srcIdx = (ty * fw + tx) * 4;
      out[dstIdx] = (fd[srcIdx] * fr) >> 8;
      out[dstIdx + 1] = (fd[srcIdx + 1] * fr) >> 8;
      out[dstIdx + 2] = (fd[srcIdx + 2] * fr) >> 8;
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
  lights?: LightSource[],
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
  const spriteHeight = Math.abs(h / transformY);
  const spriteWidth = spriteHeight;

  // Anchor feet on floor projection. With feetFrac < 1, the figure has
  // transparent padding below the feet — shift the whole image down so the
  // feet pixel row lands on the projected ground line.
  const feetFrac = s.feetFrac ?? 1.0;
  const drawStartY = Math.floor(h / 2 + spriteHeight * (0.5 - feetFrac));
  const drawEndY = Math.floor(drawStartY + spriteHeight);

  const drawStartX = spriteScreenX - spriteWidth / 2;
  const drawEndX = spriteScreenX + spriteWidth / 2;

  const visStartX = Math.max(0, Math.floor(drawStartX));
  const visEndX = Math.min(w, Math.ceil(drawEndX));
  if (visEndX - visStartX <= 0) return;

  const imgW = imageWidth(s.image);
  const imgH = imageHeight(s.image);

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
  const fogB = fog(transformY);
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

  // Distance darkening — black, clipped to the sprite's shape (source-atop),
  // composited over the sprite so it tints toward black with distance.
  const darkA = 1 - fogB;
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

  // Light tint overlay on sprite
  if (lights && lights.length > 0) {
    const sx = s.x + 0.5;
    const sy = s.y + 0.5;
    let lightBoost = 0;
    let tintR = 0;
    let tintG = 0;
    let tintB = 0;
    for (const light of lights) {
      if (light.flicker) continue; // campfire: affects walls/floor only, not sprites
      const dx = sx - light.x;
      const dy = sy - light.y;
      const distSq = dx * dx + dy * dy;
      const radSq = light.radius * light.radius;
      if (distSq >= radSq) continue;
      const t = 1 - distSq / radSq;
      const influence = t * t * light.intensity;
      if (influence > lightBoost) {
        lightBoost = influence;
        tintR = light.r;
        tintG = light.g;
        tintB = light.b;
      }
    }
    if (lightBoost > 0.008) {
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

        // Fill light color clipped to sprite alpha
        tctx.globalCompositeOperation = 'source-atop';
        const tintAlpha = Math.min(0.22, lightBoost * 0.14);
        tctx.fillStyle = `rgba(${tintR | 0},${tintG | 0},${tintB | 0},${tintAlpha.toFixed(3)})`;
        tctx.fillRect(0, 0, offW, offH);
        tctx.globalCompositeOperation = 'source-over';

        // Composite onto main canvas with lighter blend
        const prevOp = ctx.globalCompositeOperation;
        ctx.globalCompositeOperation = 'lighter';
        ctx.drawImage(_tintCanvas!, 0, 0, offW, offH, visStartX, drawStartY, offW, offH);
        ctx.globalCompositeOperation = prevOp;
      }
    }
  }
}

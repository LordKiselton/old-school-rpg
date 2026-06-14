import type { GameMap } from '../world/map';
import { getImage, imageHeight, imageReady, imageWidth } from './sprites';

const FOV = (75 * Math.PI) / 180;
const MAX_STEPS = 96;
const FADE_DIST = 12;

export interface SpriteRender {
  x: number;
  y: number;
  image: HTMLImageElement;
  feetFrac?: number;
  alpha?: number;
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
    sky?: string;
    wallTopper?: { url: string; heightRatio: number };
  };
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
  const { map, px, py, angle, width, height, sprites, tileset } = input;

  const dirX = Math.cos(angle);
  const dirY = Math.sin(angle);
  const planeScale = Math.tan(FOV / 2);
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
    ctx.fillStyle = '#10101a';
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

  // Wall + door textures
  const wallImg = tileset?.wall ? getImage(tileset.wall) : null;
  const wallReady = !!wallImg && imageReady(wallImg);
  const doorImg = tileset?.door ? getImage(tileset.door) : null;
  const doorReady = !!doorImg && imageReady(doorImg);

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
    const fade = Math.max(0, 1 - perpDist / FADE_DIST);
    const darkness = 1 - fade * sideShade;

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

    if (wallReady) {
      const wallW = imageWidth(wallImg!);
      const wallH = imageHeight(wallImg!);

      let texX = Math.floor(wallHit * wallW);
      if (side === 0 && rayDirX > 0) texX = wallW - texX - 1;
      if (side === 1 && rayDirY < 0) texX = wallW - texX - 1;
      if (texX < 0) texX = 0;
      if (texX >= wallW) texX = wallW - 1;

      const srcY = fracTop * wallH;
      const srcH = (fracBot - fracTop) * wallH;

      if (srcH > 0 && dstH > 0) {
        ctx.drawImage(wallImg!, texX, srcY, 1, srcH, x, dstY, 1, dstH);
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
    if (hitTile === 'door' && doorReady && dstH > 0) {
      const dW = imageWidth(doorImg!);
      const dH = imageHeight(doorImg!);
      const dTexX = Math.max(0, Math.min(dW - 1, Math.floor(wallHit * dW)));
      const dSrcY = fracTop * dH;
      const dSrcH = (fracBot - fracTop) * dH;
      if (dSrcH > 0) {
        ctx.drawImage(doorImg!, dTexX, dSrcY, 1, dSrcH, x, dstY, 1, dstH);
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
    if (darkness > 0.01) {
      const shadeY = topperDstH > 0 ? topperDstY : dstY;
      const shadeH = (topperDstH > 0 ? dstY - topperDstY : 0) + dstH;
      if (shadeH > 0) {
        ctx.fillStyle = `rgba(0,0,0,${darkness})`;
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
      drawSprite(ctx, s, px, py, dirX, dirY, planeX, planeY, zbuffer, width, height);
    }
  }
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

    const fade = Math.max(0.18, 1 - rowDistance / FADE_DIST);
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

  const distFade = Math.max(0.25, 1 - transformY / FADE_DIST);
  const spriteAlpha = s.alpha ?? 1;
  const fade = distFade * spriteAlpha;
  const useFade = fade < 0.99;
  if (useFade) ctx.globalAlpha = fade;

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

  if (useFade) ctx.globalAlpha = 1;
}

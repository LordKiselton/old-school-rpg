/** Staging pool for map objects — preserves glyphs + door/lever links when redrawing maps. */

import { GLYPH_BY_CHAR } from './glyphs';
import { getCell, setCell, floodFill } from './map-grid';
import {
  FACING_LABELS,
  type MapDoorLink,
  type MapLeverLink,
  type MapMetaFile,
} from './map-meta';

const WALL_PLACEHOLDER = new Set(['#', 'H']);
const MECHANICS_GLYPHS = new Set(['!', '_']);

export interface StashedObject {
  id: string;
  glyph: string;
  label: string;
  originMapId: string;
  originX: number;
  originY: number;
  stashedAt: string;
  doorLink?: MapDoorLink;
  leverLink?: MapLeverLink;
  /** Short human-readable note (door target, etc.). */
  summary?: string;
}

export interface ObjectStashFile {
  version: 1;
  items: StashedObject[];
}

export interface HeldObject {
  glyph: string;
  label: string;
  originMapId: string;
  originX: number;
  originY: number;
  doorLink?: MapDoorLink;
  leverLink?: MapLeverLink;
  /** Set when picked from pool — template stays in pool after place. */
  poolId?: string;
}

export function emptyStash(): ObjectStashFile {
  return { version: 1, items: [] };
}

export function parseStash(raw: unknown): ObjectStashFile {
  if (!raw || typeof raw !== 'object') return emptyStash();
  const itemsIn = (raw as { items?: unknown }).items;
  if (!Array.isArray(itemsIn)) return emptyStash();
  const items: StashedObject[] = [];
  for (const v of itemsIn) {
    if (!v || typeof v !== 'object') continue;
    const o = v as Record<string, unknown>;
    if (typeof o.id !== 'string' || typeof o.glyph !== 'string') continue;
    if (typeof o.originMapId !== 'string') continue;
    if (typeof o.originX !== 'number' || typeof o.originY !== 'number') continue;
    const item: StashedObject = {
      id: o.id,
      glyph: o.glyph,
      label: typeof o.label === 'string' ? o.label : o.glyph,
      originMapId: o.originMapId,
      originX: o.originX,
      originY: o.originY,
      stashedAt: typeof o.stashedAt === 'string' ? o.stashedAt : new Date().toISOString(),
      summary: typeof o.summary === 'string' ? o.summary : undefined,
    };
    const dl = o.doorLink;
    if (dl && typeof dl === 'object') {
      const d = dl as Record<string, unknown>;
      if (typeof d.to === 'string' && typeof d.exitX === 'number' && typeof d.exitY === 'number') {
        item.doorLink = {
          to: d.to,
          exitX: d.exitX,
          exitY: d.exitY,
          exitFacing: (typeof d.exitFacing === 'number' ? d.exitFacing % 4 : 1) as MapDoorLink['exitFacing'],
        };
      }
    }
    const ll = o.leverLink;
    if (ll && typeof ll === 'object') {
      const l = ll as Record<string, unknown>;
      if (typeof l.wallX === 'number' && typeof l.wallY === 'number') {
        item.leverLink = { wallX: l.wallX, wallY: l.wallY };
      }
    }
    items.push(item);
  }
  return { version: 1, items };
}

export function isStashable(ch: string): boolean {
  if (ch === 'S') return true;
  const def = GLYPH_BY_CHAR[ch];
  if (!def) return false;
  return def.category !== 'geometry';
}

export function cellAfterRemove(ch: string): string {
  if (MECHANICS_GLYPHS.has(ch) || GLYPH_BY_CHAR[ch]?.category === 'decor' || ch === '*') {
    return '#';
  }
  return '.';
}

export function canPlaceAt(glyph: string, targetCh: string): boolean {
  const def = GLYPH_BY_CHAR[glyph];
  if (def?.category === 'decor' || MECHANICS_GLYPHS.has(glyph)) {
    return WALL_PLACEHOLDER.has(targetCh) || targetCh === '.' || MECHANICS_GLYPHS.has(targetCh);
  }
  return targetCh === '.';
}

export function stashSummary(
  item: Pick<StashedObject, 'glyph' | 'doorLink' | 'leverLink'>,
  mapLabels: Record<string, string>,
): string {
  if (item.glyph === 'D' && item.doorLink) {
    const dest = mapLabels[item.doorLink.to] ?? item.doorLink.to;
    return `→ ${dest} @ ${item.doorLink.exitX},${item.doorLink.exitY} ${FACING_LABELS[item.doorLink.exitFacing]}`;
  }
  if (item.glyph === '!' && item.leverLink) {
    return `→ стена @ ${item.leverLink.wallX},${item.leverLink.wallY}`;
  }
  const chestHints: Record<string, string> = {
    C: 'loot: common',
    L: 'loot: fine · locked',
    T: 'loot: fine · locked · trap',
    X: 'loot: great',
  };
  if (chestHints[item.glyph]) return chestHints[item.glyph]!;
  if (item.glyph === '=') return 'серебряный ключ / взлом';
  if (item.glyph === 'Q') return 'квест · ключ Баюна';
  return GLYPH_BY_CHAR[item.glyph]?.hint ?? '';
}

export function makeStashedObject(
  glyph: string,
  mapId: string,
  x: number,
  y: number,
  doorLink: MapDoorLink | undefined,
  mapLabels: Record<string, string>,
  leverLink?: MapLeverLink,
): StashedObject {
  const label = GLYPH_BY_CHAR[glyph]?.label ?? glyph;
  const item: StashedObject = {
    id: crypto.randomUUID(),
    glyph,
    label,
    originMapId: mapId,
    originX: x,
    originY: y,
    stashedAt: new Date().toISOString(),
    doorLink: doorLink ? { ...doorLink } : undefined,
    leverLink: leverLink ? { ...leverLink } : undefined,
  };
  const sum = stashSummary(item, mapLabels);
  if (sum) item.summary = sum;
  return item;
}

export function heldFromStashed(item: StashedObject): HeldObject {
  return {
    glyph: item.glyph,
    label: item.label,
    originMapId: item.originMapId,
    originX: item.originX,
    originY: item.originY,
    doorLink: item.doorLink ? { ...item.doorLink } : undefined,
    leverLink: item.leverLink ? { ...item.leverLink } : undefined,
    poolId: item.id,
  };
}

export function findStashableCells(lines: string[]): { x: number; y: number; ch: string }[] {
  const out: { x: number; y: number; ch: string }[] = [];
  for (let y = 0; y < lines.length; y++) {
    for (let x = 0; x < (lines[y]?.length ?? 0); x++) {
      const ch = lines[y]![x]!;
      if (isStashable(ch)) out.push({ x, y, ch });
    }
  }
  return out;
}

function linksAt(
  meta: MapMetaFile,
  ch: string,
  x: number,
  y: number,
): { doorLink?: MapDoorLink; leverLink?: MapLeverLink } {
  const key = `${x},${y}`;
  return {
    doorLink: ch === 'D' ? meta.doors[key] : undefined,
    leverLink: ch === '!' ? meta.levers?.[key] : undefined,
  };
}

export function copyAt(
  lines: string[],
  meta: MapMetaFile,
  x: number,
  y: number,
  mapId: string,
  mapLabels: Record<string, string>,
): StashedObject | null {
  const ch = getCell(lines, x, y);
  if (!isStashable(ch)) return null;
  const { doorLink, leverLink } = linksAt(meta, ch, x, y);
  return makeStashedObject(
    ch,
    mapId,
    x,
    y,
    doorLink ? { ...doorLink } : undefined,
    mapLabels,
    leverLink ? { ...leverLink } : undefined,
  );
}

export function copyAllFromMap(
  lines: string[],
  meta: MapMetaFile,
  mapId: string,
  mapLabels: Record<string, string>,
): StashedObject[] {
  return findStashableCells(lines).map(({ x, y }) => {
    const ch = getCell(lines, x, y);
    const { doorLink, leverLink } = linksAt(meta, ch, x, y);
    return makeStashedObject(
      ch,
      mapId,
      x,
      y,
      doorLink ? { ...doorLink } : undefined,
      mapLabels,
      leverLink ? { ...leverLink } : undefined,
    );
  });
}

export function extractAt(
  lines: string[],
  meta: MapMetaFile,
  x: number,
  y: number,
): {
  glyph: string;
  doorLink?: MapDoorLink;
  leverLink?: MapLeverLink;
  lines: string[];
  meta: MapMetaFile;
} | null {
  const ch = getCell(lines, x, y);
  if (!isStashable(ch)) return null;

  const key = `${x},${y}`;
  const { doorLink, leverLink } = linksAt(meta, ch, x, y);
  const nextLines = setCell(lines, x, y, cellAfterRemove(ch));

  let nextMeta = meta;
  if (ch === 'D' && meta.doors[key]) {
    const doors = { ...meta.doors };
    delete doors[key];
    nextMeta = { ...nextMeta, doors };
  }
  if (ch === '!' && meta.levers?.[key]) {
    const levers = { ...meta.levers };
    delete levers[key];
    nextMeta = { ...nextMeta, levers };
  }

  return {
    glyph: ch,
    doorLink: doorLink ? { ...doorLink } : undefined,
    leverLink: leverLink ? { ...leverLink } : undefined,
    lines: nextLines,
    meta: nextMeta,
  };
}

/** Remove cell content; clears door/lever meta for zone doors / levers. */
export function clearCellAt(
  lines: string[],
  meta: MapMetaFile,
  x: number,
  y: number,
): { lines: string[]; meta: MapMetaFile } {
  const ch = getCell(lines, x, y);
  if (ch === '.') return { lines, meta };
  const ex = extractAt(lines, meta, x, y);
  if (ex) return { lines: ex.lines, meta: ex.meta };
  return { lines: setCell(lines, x, y, '.'), meta };
}

export function clearRectAt(
  lines: string[],
  meta: MapMetaFile,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
): { lines: string[]; meta: MapMetaFile } {
  const minX = Math.min(x0, x1);
  const maxX = Math.max(x0, x1);
  const minY = Math.min(y0, y1);
  const maxY = Math.max(y0, y1);
  let nextLines = lines;
  let nextMeta = meta;
  for (let y = minY; y <= maxY; y++) {
    for (let x = minX; x <= maxX; x++) {
      const result = clearCellAt(nextLines, nextMeta, x, y);
      nextLines = result.lines;
      nextMeta = result.meta;
    }
  }
  return { lines: nextLines, meta: nextMeta };
}

/** Flood-erase connected cells of the same glyph to floor. */
export function clearFloodAt(
  lines: string[],
  meta: MapMetaFile,
  x: number,
  y: number,
): { lines: string[]; meta: MapMetaFile } {
  const target = getCell(lines, x, y);
  if (target === '.') return { lines, meta };
  const fill = MECHANICS_GLYPHS.has(target) || GLYPH_BY_CHAR[target]?.category === 'decor' || target === '*'
    ? '#'
    : '.';
  const nextLines = floodFill(lines, x, y, fill);
  const doors = { ...meta.doors };
  for (const key of Object.keys(doors)) {
    const [dx, dy] = key.split(',').map(Number) as [number, number];
    if (getCell(lines, dx, dy) === 'D' && getCell(nextLines, dx, dy) !== 'D') {
      delete doors[key];
    }
  }
  const levers = { ...(meta.levers ?? {}) };
  for (const key of Object.keys(levers)) {
    const [lx, ly] = key.split(',').map(Number) as [number, number];
    if (getCell(lines, lx, ly) === '!' && getCell(nextLines, lx, ly) !== '!') {
      delete levers[key];
    }
  }
  return { lines: nextLines, meta: { ...meta, doors, levers } };
}

export function placeHeld(
  lines: string[],
  meta: MapMetaFile,
  x: number,
  y: number,
  held: HeldObject,
): { ok: true; lines: string[]; meta: MapMetaFile } | { ok: false; reason: string } {
  const target = getCell(lines, x, y);
  if (!canPlaceAt(held.glyph, target)) {
    return { ok: false, reason: 'Сюда нельзя поставить этот объект.' };
  }

  const nextLines = setCell(lines, x, y, held.glyph);
  let nextMeta = meta;

  if (held.glyph === 'D' && held.doorLink) {
    const key = `${x},${y}`;
    nextMeta = {
      ...meta,
      doors: {
        ...meta.doors,
        [key]: { ...held.doorLink },
      },
    };
  }

  if (held.glyph === '!' && held.leverLink) {
    const key = `${x},${y}`;
    nextMeta = {
      ...nextMeta,
      levers: {
        ...(nextMeta.levers ?? {}),
        [key]: { ...held.leverLink },
      },
    };
  }

  return { ok: true, lines: nextLines, meta: nextMeta };
}

/** @deprecated Use copyAllFromMap — pool copies, does not cut. */
export function stashAllOnMap(
  lines: string[],
  meta: MapMetaFile,
  mapId: string,
  mapLabels: Record<string, string>,
): { lines: string[]; meta: MapMetaFile; items: StashedObject[] } {
  const cells = findStashableCells(lines);
  let nextLines = lines;
  let nextMeta = meta;
  const items: StashedObject[] = [];

  for (const { x, y } of cells) {
    const ex = extractAt(nextLines, nextMeta, x, y);
    if (!ex) continue;
    items.push(
      makeStashedObject(ex.glyph, mapId, x, y, ex.doorLink, mapLabels, ex.leverLink),
    );
    nextLines = ex.lines;
    nextMeta = ex.meta;
  }

  return { lines: nextLines, meta: nextMeta, items };
}

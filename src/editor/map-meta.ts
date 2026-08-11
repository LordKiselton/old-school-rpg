import type { MapId } from '../world/maps';
import type { Facing } from '../engine/state';
import type { DoorTarget } from '../world/maps';

/** Sidecar next to `*.txt` — door / lever links for the editor / runtime overrides. */
export interface MapDoorLink {
  /** Target map id (built-in or custom from editor registry). */
  to: string;
  exitX: number;
  exitY: number;
  /** 0 N · 1 E · 2 S · 3 W */
  exitFacing: Facing;
}

/** Same-map lever → secret wall (1:1). Key is lever cell "x,y". */
export interface MapLeverLink {
  wallX: number;
  wallY: number;
}

export interface MapMetaFile {
  doors: Record<string, MapDoorLink>; // "x,y" → link
  levers: Record<string, MapLeverLink>; // "x,y" lever → wall
}

export function emptyMeta(): MapMetaFile {
  return { doors: {}, levers: {} };
}

export function parseMeta(raw: unknown): MapMetaFile {
  if (!raw || typeof raw !== 'object') return emptyMeta();
  const root = raw as { doors?: unknown; levers?: unknown };

  const doors: Record<string, MapDoorLink> = {};
  if (root.doors && typeof root.doors === 'object') {
    for (const [key, v] of Object.entries(root.doors as Record<string, unknown>)) {
      if (!v || typeof v !== 'object') continue;
      const o = v as Record<string, unknown>;
      if (typeof o.to !== 'string') continue;
      if (typeof o.exitX !== 'number' || typeof o.exitY !== 'number') continue;
      const facing = typeof o.exitFacing === 'number' ? o.exitFacing : 1;
      doors[key] = {
        to: o.to,
        exitX: o.exitX,
        exitY: o.exitY,
        exitFacing: (facing % 4) as Facing,
      };
    }
  }

  const levers: Record<string, MapLeverLink> = {};
  if (root.levers && typeof root.levers === 'object') {
    for (const [key, v] of Object.entries(root.levers as Record<string, unknown>)) {
      if (!v || typeof v !== 'object') continue;
      const o = v as Record<string, unknown>;
      if (typeof o.wallX !== 'number' || typeof o.wallY !== 'number') continue;
      levers[key] = { wallX: o.wallX, wallY: o.wallY };
    }
  }

  return { doors, levers };
}

export function pruneMeta(
  meta: MapMetaFile,
  width: number,
  height: number,
  lines?: string[],
): MapMetaFile {
  const doors: Record<string, MapDoorLink> = {};
  for (const [key, link] of Object.entries(meta.doors)) {
    const [x, y] = key.split(',').map(Number) as [number, number];
    if (x < 0 || x >= width || y < 0 || y >= height) continue;
    if (lines && (lines[y]?.[x] ?? '') !== 'D') continue;
    doors[key] = link;
  }
  const levers: Record<string, MapLeverLink> = {};
  for (const [key, link] of Object.entries(meta.levers ?? {})) {
    const [x, y] = key.split(',').map(Number) as [number, number];
    if (x < 0 || x >= width || y < 0 || y >= height) continue;
    if (link.wallX < 0 || link.wallX >= width || link.wallY < 0 || link.wallY >= height) continue;
    if (lines && (lines[y]?.[x] ?? '') !== '!') continue;
    levers[key] = link;
  }
  return { doors, levers };
}

export function metaToDoorOverrides(
  mapId: string,
  meta: MapMetaFile,
): Record<string, DoorTarget> {
  const out: Record<string, DoorTarget> = {};
  for (const [xy, link] of Object.entries(meta.doors)) {
    out[`${mapId}|${xy}`] = {
      mapId: link.to as MapId,
      exitX: link.exitX,
      exitY: link.exitY,
      exitFacing: link.exitFacing,
    };
  }
  return out;
}

export function metaToLeverOverrides(
  mapId: string,
  meta: MapMetaFile,
): Record<string, MapLeverLink> {
  const out: Record<string, MapLeverLink> = {};
  for (const [xy, link] of Object.entries(meta.levers ?? {})) {
    out[`${mapId}|${xy}`] = { wallX: link.wallX, wallY: link.wallY };
  }
  return out;
}

export const FACING_LABELS: Record<Facing, string> = {
  0: 'Север',
  1: 'Восток',
  2: 'Юг',
  3: 'Запад',
};

import type { MapId } from '../world/maps';
import type { Facing } from '../engine/state';
import type { DoorTarget } from '../world/maps';

/** Sidecar next to `*.txt` — door links for the editor / runtime overrides. */
export interface MapDoorLink {
  /** Target map id (built-in or custom from editor registry). */
  to: string;
  exitX: number;
  exitY: number;
  /** 0 N · 1 E · 2 S · 3 W */
  exitFacing: Facing;
}

export interface MapMetaFile {
  doors: Record<string, MapDoorLink>; // "x,y" → link
}

export function emptyMeta(): MapMetaFile {
  return { doors: {} };
}

export function parseMeta(raw: unknown): MapMetaFile {
  if (!raw || typeof raw !== 'object') return emptyMeta();
  const doorsIn = (raw as { doors?: unknown }).doors;
  if (!doorsIn || typeof doorsIn !== 'object') return emptyMeta();
  const doors: Record<string, MapDoorLink> = {};
  for (const [key, v] of Object.entries(doorsIn as Record<string, unknown>)) {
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
  return { doors };
}

export function pruneMeta(meta: MapMetaFile, width: number, height: number): MapMetaFile {
  const doors: Record<string, MapDoorLink> = {};
  for (const [key, link] of Object.entries(meta.doors)) {
    const [x, y] = key.split(',').map(Number) as [number, number];
    if (x >= 0 && x < width && y >= 0 && y < height) doors[key] = link;
  }
  return { doors };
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

export const FACING_LABELS: Record<Facing, string> = {
  0: 'Север',
  1: 'Восток',
  2: 'Юг',
  3: 'Запад',
};

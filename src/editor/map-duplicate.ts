import type { MapMetaFile } from './map-meta';

/** Editor registry id → m2 iteration id (demo zone split). */
export function mapIdToV2(sourceId: string): string {
  if (sourceId.startsWith('m2-')) return `${sourceId}-alt`;
  if (sourceId.startsWith('m1-')) return `m2-${sourceId.slice(3)}`;
  if (sourceId === 'test-room') return 'm2-test-room';
  return `m2-${sourceId}`;
}

/** On-disk basename for a v2 copy (may differ from id when v1 used legacy names). */
export function mapFileToV2(sourceFile: string): string {
  if (sourceFile.startsWith('m2-')) return `${sourceFile}-alt`;
  if (sourceFile.startsWith('m1-')) return `m2-${sourceFile.slice(3)}`;
  const legacy: Record<string, string> = {
    'm-minotaur': 'm2-minotaur',
    'm-crimson': 'm2-crimson',
    'm-test-room': 'm2-test-room',
  };
  return legacy[sourceFile] ?? `m2-${sourceFile}`;
}

/** Rewrite door targets inside meta when cloning to the m2 set. */
export function rewriteMetaIdsToV2(meta: MapMetaFile): MapMetaFile {
  const doors: MapMetaFile['doors'] = {};
  for (const [key, link] of Object.entries(meta.doors)) {
    doors[key] = { ...link, to: rewriteLinkMapId(link.to) };
  }
  return { doors, levers: { ...(meta.levers ?? {}) } };
}

export function rewriteLinkMapId(mapId: string): string {
  if (mapId.startsWith('m2-')) return mapId;
  if (mapId.startsWith('m1-')) return `m2-${mapId.slice(3)}`;
  if (mapId === 'test-room') return 'm2-test-room';
  return mapId;
}

export function v2LabelFrom(sourceLabel: string): string {
  if (sourceLabel.includes('· v2') || sourceLabel.includes('(v2)')) return `${sourceLabel} · копия`;
  return `${sourceLabel} · v2`;
}

/** True when this registry id belongs to the m2 playtest set. */
export function isM2MapId(id: string): boolean {
  return id.startsWith('m2-');
}

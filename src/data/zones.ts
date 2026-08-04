import type { MapId } from '../world/maps';
import { zoneAt } from '../world/map-meta';

/** Display name for a dungeon zone. One map = one zone after the split;
 *  legacy `m1-dungeon` may still use sub-rectangles for the monolith backup. */
export interface ZoneDef {
  id: string;
  /** Shown under the viewport (navigation). */
  name: string;
}

/** Canonical zone labels keyed by map id. */
export const ZONE_BY_MAP: Partial<Record<MapId, ZoneDef>> = {
  'm1-entry': { id: 'm1-entry', name: 'Катакомбы' },
  'm1-scales': { id: 'm1-scales', name: 'Залы Чешуйчатых' },
  'm1-bayun': { id: 'm1-bayun', name: 'Логово Баюна' },
  'm1-garrison': { id: 'm1-garrison', name: 'Казематы Низвержения' },
  'm1-dungeon': { id: 'm1-dungeon', name: 'Казематы Низвержения' },
  'm1-minotaur': { id: 'm1-minotaur', name: 'Яма Минотавра' },
  'm1-crimson': { id: 'm1-crimson', name: 'Чертог Колдуна Маски' },
  'm1-golem': { id: 'm1-golem', name: 'Зал Голема' },
  'm1-necro': { id: 'm1-necro', name: 'Склеп Некроманта' },
  'test-room': { id: 'test-room', name: 'Тестовая комната' },
  'door-test': { id: 'door-test', name: 'Тест дверей' },
};

/** Map-level display name (no sub-zone). Used for door destinations. */
export function mapDisplayName(mapId: MapId): string {
  return ZONE_BY_MAP[mapId]?.name ?? mapId;
}

/** Resolve the label shown in the zone banner. Sub-zones on a map win over the default. */
export function zoneDisplayName(mapId: MapId, x: number, y: number): string {
  const sub = zoneAt(mapId, x, y);
  if (sub) return sub.name;
  return mapDisplayName(mapId);
}

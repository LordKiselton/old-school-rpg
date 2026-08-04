/**
 * Campfire rest respawn (Design Contract v1).
 * On rest: rebuild current-map enemies from ASCII spawns, keeping anyone
 * inside Chebyshev ≤5 of the campfire as-is; never respawn slain uniques.
 */
import type { Enemy } from '../world/enemy';
import { makeEnemy } from '../world/enemy';
import type { EnemyType } from '../data/enemies';
import type { GameMap } from '../world/map';

const SAFE_RADIUS = 5;

const UNIQUE_FLAG: Partial<Record<EnemyType, string>> = {
  'labyrinth-minotaur': 'minotaur-slain',
  'crimson-sorcerer': 'crimson-slain',
  'night-lady': 'night-lady-slain',
};

/** Session-only: darkness toast fires once per boot after a respawning rest. */
let darknessToastArmed = false;
let darknessToastShown = false;

/** Call after a rest that respawned — arms the one-shot toast. */
export function armDarknessToast() {
  if (!darknessToastShown) darknessToastArmed = true;
}

/** ToastHost: consume armed toast (at most once per session). */
export function takeDarknessToast(): boolean {
  if (!darknessToastArmed || darknessToastShown) return false;
  darknessToastArmed = false;
  darknessToastShown = true;
  return true;
}

function chebyshev(ax: number, ay: number, bx: number, by: number): number {
  return Math.max(Math.abs(ax - bx), Math.abs(ay - by));
}

function spawnCell(e: Enemy): { x: number; y: number } {
  return { x: Math.round(e.x), y: Math.round(e.y) };
}

function isUniqueBlocked(type: EnemyType, flags: Set<string>): boolean {
  const flag = UNIQUE_FLAG[type];
  return flag != null && flags.has(flag);
}

/**
 * Rebuild `enemies` for the map the party just rested on.
 * Spawns inside the campfire bubble keep their live entity (or stay empty).
 * Spawns outside get a fresh enemy unless the unique is permanently slain.
 */
export function respawnCurrentMapAfterRest(
  map: GameMap,
  enemies: Enemy[],
  campfireX: number,
  campfireY: number,
  worldFlags: Set<string>,
): Enemy[] {
  const keptIds = new Set<string>();
  const next: Enemy[] = [];

  for (const spawn of map.enemySpawns) {
    if (isUniqueBlocked(spawn.type, worldFlags)) continue;

    const inBubble = chebyshev(spawn.x, spawn.y, campfireX, campfireY) <= SAFE_RADIUS;
    if (inBubble) {
      const existing =
        enemies.find((e) => {
          if (keptIds.has(e.id)) return false;
          const c = spawnCell(e);
          return c.x === spawn.x && c.y === spawn.y && e.type === spawn.type;
        }) ??
        enemies.find((e) => {
          if (keptIds.has(e.id)) return false;
          const c = spawnCell(e);
          return c.x === spawn.x && c.y === spawn.y;
        });
      if (existing) {
        keptIds.add(existing.id);
        next.push(existing);
      }
      continue;
    }

    next.push(makeEnemy(spawn.type, spawn.x, spawn.y));
  }

  armDarknessToast();
  return next;
}

/** Orthogonal neighbors only — excludes diagonals (Manhattan distance 1). */
export function isCardinallyAdjacent(ax: number, ay: number, bx: number, by: number): boolean {
  return Math.abs(ax - bx) + Math.abs(ay - by) === 1;
}

/**
 * Combat engage / join range: Chebyshev ≤ 1 (the 8 cells around a tile,
 * including diagonals, plus the same cell). Used so fights start and
 * reinforcements join only when truly next to the party — not from 3–4
 * tiles down a corridor.
 */
export function isCombatAdjacent(ax: number, ay: number, bx: number, by: number): boolean {
  return Math.abs(ax - bx) <= 1 && Math.abs(ay - by) <= 1;
}

/**
 * Grow a pack from seed enemies: anyone combat-adjacent to someone already
 * in the set is pulled in (BFS). Caps at `cap` so a long chain can't suck
 * the whole dungeon into one fight.
 */
export function expandCombatCluster<T extends { id: string; x: number; y: number; hp: number }>(
  seeds: T[],
  all: T[],
  cap = 6,
): T[] {
  const living = all.filter((e) => e.hp > 0);
  const out: T[] = [];
  const seen = new Set<string>();
  const queue: T[] = [];
  for (const s of seeds) {
    if (s.hp <= 0 || seen.has(s.id)) continue;
    seen.add(s.id);
    queue.push(s);
  }
  while (queue.length > 0 && out.length < cap) {
    const cur = queue.shift()!;
    out.push(cur);
    if (out.length >= cap) break;
    const cx = Math.round(cur.x);
    const cy = Math.round(cur.y);
    for (const other of living) {
      if (seen.has(other.id)) continue;
      // Round: formation / mid-slide floats must still count as grid neighbors.
      if (!isCombatAdjacent(cx, cy, Math.round(other.x), Math.round(other.y))) continue;
      seen.add(other.id);
      queue.push(other);
    }
  }
  return out;
}

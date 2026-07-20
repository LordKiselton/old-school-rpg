/** Orthogonal neighbors only — excludes diagonals (Manhattan distance 1). */
export function isCardinallyAdjacent(ax: number, ay: number, bx: number, by: number): boolean {
  return Math.abs(ax - bx) + Math.abs(ay - by) === 1;
}

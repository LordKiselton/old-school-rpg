import { useGame, type Facing } from '../engine/state';
import { tileAt, type GameMap } from '../world/map';

const FORWARD_DELTA: readonly [number, number][] = [
  [0, -1],
  [1, 0],
  [0, 1],
  [-1, 0],
];

export function sleep(ms: number): Promise<void> {
  return new Promise((r) => setTimeout(r, ms));
}

export async function waitUntil(
  fn: () => boolean,
  timeoutMs = 60_000,
  pollMs = 80,
): Promise<void> {
  const t0 = Date.now();
  while (!fn()) {
    if (Date.now() - t0 > timeoutMs) throw new Error('waitUntil timeout');
    await sleep(pollMs);
  }
}

export async function pressKey(code: string): Promise<void> {
  window.dispatchEvent(
    new KeyboardEvent('keydown', { code, bubbles: true, cancelable: true }),
  );
}

function desiredFacing(dx: number, dy: number): Facing {
  if (dy < 0) return 0;
  if (dx > 0) return 1;
  if (dy > 0) return 2;
  return 3;
}

export async function turnTo(facing: Facing): Promise<void> {
  for (let guard = 0; guard < 8; guard++) {
    const cur = useGame.getState().logical.facing;
    if (cur === facing) return;
    const diff = ((facing - cur + 4) % 4) as 0 | 1 | 2 | 3;
    await pressKey(diff === 1 ? 'KeyE' : 'KeyQ');
    await sleep(280);
  }
}

export async function waitWorldIdle(): Promise<void> {
  await waitUntil(() => {
    const s = useGame.getState();
    if (s.combat || s.pendingEngage || s.pendingNpcTalk || s.pendingCutscene) return false;
    if (s.anim) {
      const elapsed = performance.now() - s.anim.t0;
      if (elapsed < s.anim.duration) return false;
    }
    return true;
  });
}

type Pt = { x: number; y: number };

function walkable(map: GameMap, x: number, y: number, goal: Pt, allowEnemies: boolean): boolean {
  const t = tileAt(map, x, y);
  if (t === 'wall') return false;
  if (t === 'door') return x === goal.x && y === goal.y;
  if (t !== 'floor') return false;
  if (!allowEnemies) {
    const blocked = useGame.getState().enemies.some(
      (e) => e.hp > 0 && e.x === x && e.y === y,
    );
    const npcBlock = useGame.getState().npcs.some(
      (n) => !n.gone && n.x === x && n.y === y,
    );
    if (blocked || npcBlock) return x === goal.x && y === goal.y;
  }
  return true;
}

export function findPath(
  map: GameMap,
  sx: number,
  sy: number,
  gx: number,
  gy: number,
  allowEnemies = false,
): Pt[] | null {
  const goal = { x: gx, y: gy };
  const key = (x: number, y: number) => `${x},${y}`;
  const q: Pt[] = [{ x: sx, y: sy }];
  const prev = new Map<string, Pt | null>([[key(sx, sy), null]]);
  const dirs = [[0, -1], [1, 0], [0, 1], [-1, 0]] as const;

  while (q.length) {
    const cur = q.shift()!;
    if (cur.x === gx && cur.y === gy) {
      const path: Pt[] = [];
      let p: Pt | null | undefined = cur;
      while (p) {
        path.unshift(p);
        p = prev.get(key(p.x, p.y));
      }
      return path;
    }
    for (const [dx, dy] of dirs) {
      const nx = cur.x + dx;
      const ny = cur.y + dy;
      const k = key(nx, ny);
      if (prev.has(k)) continue;
      if (!walkable(map, nx, ny, goal, allowEnemies)) continue;
      prev.set(k, cur);
      q.push({ x: nx, y: ny });
    }
  }
  return null;
}

export async function stepTo(nx: number, ny: number): Promise<void> {
  const { logical } = useGame.getState();
  const dx = nx - logical.x;
  const dy = ny - logical.y;
  const want = desiredFacing(dx, dy);
  await turnTo(want);
  await pressKey('ArrowUp');
  await sleep(380);
  await waitWorldIdle();
}

export async function walkTo(tx: number, ty: number): Promise<void> {
  for (let guard = 0; guard < 400; guard++) {
    const s = useGame.getState();
    if (!s.map) return;
    if (s.logical.x === tx && s.logical.y === ty) return;

    let path = findPath(s.map, s.logical.x, s.logical.y, tx, ty, false);
    if (!path || path.length < 2) {
      path = findPath(s.map, s.logical.x, s.logical.y, tx, ty, true);
    }
    if (!path || path.length < 2) {
      throw new Error(`No path to (${tx},${ty}) from (${s.logical.x},${s.logical.y})`);
    }
    await stepTo(path[1].x, path[1].y);
    await sleep(120);
  }
  throw new Error(`walkTo stuck at (${tx},${ty})`);
}

export function forwardDelta(facing: Facing): readonly [number, number] {
  return FORWARD_DELTA[facing];
}

/* Generates dungeon maps as ASCII .txt + validates connectivity (BFS from S).
 * Glyphs: # wall, . floor, * torch-wall, S start, K skeleton, G golem,
 * N necromancer, C/L/T/X chests (common/locked/trapped/great), F campfire,
 * D normal door, = locked door, Q quest door. */
const fs = require('fs');
const path = require('path');

const OUT = path.join(__dirname, '..', 'src', 'world', 'maps');
const WALKABLE = new Set(['.', 'S', 'K', 'G', 'N', 'g', 'B', 'C', 'L', 'T', 'X', 'F']);
const DOORS = new Set(['D', '=', 'Q']);

function mk(W, H) { return Array.from({ length: H }, () => Array(W).fill('#')); }
function rect(g, x0, y0, x1, y1) { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) g[y][x] = '.'; }
function vcorr(g, x, y0, y1) { for (let y = Math.min(y0, y1); y <= Math.max(y0, y1); y++) g[y][x] = '.'; }
function hcorr(g, y, x0, x1) { for (let x = Math.min(x0, x1); x <= Math.max(x0, x1); x++) g[y][x] = '.'; }
function put(g, x, y, ch) { g[y][x] = ch; }
function toStr(g) { return g.map((r) => r.join('')).join('\n') + '\n'; }

function validate(name, g) {
  const H = g.length, W = g[0].length;
  for (const r of g) if (r.length !== W) throw new Error(`${name}: ragged row (${r.length} != ${W})`);
  // find S
  let sx = -1, sy = -1;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (g[y][x] === 'S') { sx = x; sy = y; }
  if (sx < 0) {
    // sub-locations have no S — flood from the entry floor next to the back door
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (g[y][x] === '.' && sx < 0) { sx = x; sy = y; }
  }
  const seen = Array.from({ length: H }, () => Array(W).fill(false));
  const q = [[sx, sy]]; seen[sy][sx] = true;
  while (q.length) {
    const [x, y] = q.shift();
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= W || ny >= H || seen[ny][nx]) continue;
      if (!WALKABLE.has(g[ny][nx])) continue;
      seen[ny][nx] = true; q.push([nx, ny]);
    }
  }
  const problems = [];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const c = g[y][x];
    if (WALKABLE.has(c) && c !== '.' && c !== 'S' && !seen[y][x]) problems.push(`${c} at ${x},${y} unreachable`);
    if (DOORS.has(c)) {
      const nb = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => {
        const nx = x + dx, ny = y + dy;
        return nx >= 0 && ny >= 0 && nx < W && ny < H && seen[ny][nx];
      });
      if (!nb) problems.push(`door ${c} at ${x},${y} has no reachable neighbor`);
    }
  }
  if (problems.length) throw new Error(`${name}: \n  ` + problems.join('\n  '));
  console.log(`${name}: OK (${W}x${H})`);
}

// ───────────────────────── MAIN DUNGEON (24x16) ─────────────────────────────
function mainDungeon() {
  const W = 24, H = 16, g = mk(W, H);
  // Start corridor → Bayun's chamber (walled off from the chest hall) → a
  // single corridor down into the skeleton hall.
  hcorr(g, 1, 1, 3); put(g, 1, 1, 'S');
  rect(g, 3, 1, 7, 3); put(g, 5, 2, 'B'); // Bayun the cat — antechamber
  vcorr(g, 5, 3, 5);                       // corridor through the wall row (y4)
  // Skeleton hall (first real room).
  rect(g, 1, 5, 8, 9);
  put(g, 2, 6, 'K'); put(g, 4, 6, 'K'); put(g, 6, 6, 'K'); put(g, 3, 8, 'K'); put(g, 6, 8, 'g');
  // East corridor → junction.
  hcorr(g, 7, 8, 11);
  // Junction (hub) with a campfire.
  rect(g, 11, 5, 14, 10);
  put(g, 13, 9, 'F');
  // North chest room (early loot: common + locked-fine) with a guard.
  rect(g, 9, 1, 18, 3);
  vcorr(g, 12, 3, 5);
  put(g, 11, 2, 'C'); put(g, 16, 2, 'L'); put(g, 13, 2, 'K'); put(g, 14, 2, 'K');
  // South chest room (deeper: trapped-fine) with guards.
  rect(g, 8, 12, 15, 14);
  vcorr(g, 12, 10, 12);
  put(g, 10, 13, 'T'); put(g, 9, 13, 'K'); put(g, 12, 13, 'K'); put(g, 14, 13, 'K');
  // Normal door (→ golem hall) on the junction's east wall.
  put(g, 15, 7, 'D');
  // Quest door (→ necromancer lair) on the south room's east wall.
  put(g, 16, 13, 'Q');
  // Torches for lighting.
  for (const [x, y] of [[5, 0], [0, 7], [9, 0], [18, 0], [15, 4], [7, 5], [12, 15], [8, 11]]) put(g, x, y, '*');
  validate('m1-test', g);
  return toStr(g);
}

// ───────────────────────── GOLEM HALL (12x9) ────────────────────────────────
function golemHall() {
  const W = 12, H = 9, g = mk(W, H);
  rect(g, 1, 1, 10, 7);
  put(g, 6, 3, 'G');
  put(g, 9, 1, 'X'); // boss hoard
  put(g, 0, 4, 'D'); // return door (west) — floor neighbour (1,4)
  for (const [x, y] of [[3, 0], [8, 0], [3, 8], [8, 8]]) put(g, x, y, '*');
  validate('m-golem', g);
  return toStr(g);
}

// ───────────────────────── NECRO LAIR (14x10) ───────────────────────────────
function necroLair() {
  const W = 14, H = 10, g = mk(W, H);
  rect(g, 1, 1, 12, 8);
  put(g, 10, 4, 'N');
  put(g, 4, 3, 'K'); put(g, 4, 5, 'K'); put(g, 6, 4, 'K'); put(g, 8, 4, 'K');
  put(g, 11, 1, 'X'); // optional-boss hoard
  put(g, 0, 4, 'D'); // return door (west) — floor neighbour (1,4)
  for (const [x, y] of [[3, 0], [9, 0], [3, 9], [9, 9]]) put(g, x, y, '*');
  validate('m-necro', g);
  return toStr(g);
}

// ───────────────────────── TEST ROOM (24x15) ────────────────────────────────
// Compact hub: 4 content rooms + 3 doors (normal/locked/quest → door-test).
function testRoom() {
  const W = 24, H = 15, g = mk(W, H);
  // Central hub (start + campfire + Bayun the cat for NPC/dialogue testing)
  rect(g, 10, 6, 13, 8); put(g, 11, 7, 'S'); put(g, 12, 7, 'F'); put(g, 10, 8, 'B');
  // NW room: all chest tiers — L-corridor up-left to the hub.
  rect(g, 1, 1, 7, 4); put(g, 2, 2, 'C'); put(g, 4, 2, 'L'); put(g, 6, 2, 'T'); put(g, 4, 3, 'X');
  vcorr(g, 10, 4, 6); hcorr(g, 4, 4, 10);
  // NE room: golem.
  rect(g, 16, 1, 22, 4); put(g, 19, 3, 'G');
  vcorr(g, 13, 4, 6); hcorr(g, 4, 13, 19);
  // SW room: skeleton group.
  rect(g, 1, 10, 7, 13); for (const [x, y] of [[2, 11], [4, 11], [6, 11], [3, 12]]) put(g, x, y, 'K'); put(g, 5, 12, 'g');
  vcorr(g, 10, 8, 10); hcorr(g, 10, 4, 10);
  // SE room: necromancer + skeletons.
  rect(g, 16, 10, 22, 13); put(g, 20, 11, 'N'); for (const [x, y] of [[17, 11], [18, 12], [19, 11]]) put(g, x, y, 'K');
  vcorr(g, 13, 8, 10); hcorr(g, 10, 13, 19);
  // Doors off the hub → door-test
  put(g, 11, 5, 'D');  // normal door (north of hub) — floor neighbour (11,6)
  put(g, 9, 7, '=');   // locked door (west of hub) — floor neighbour (10,7)
  put(g, 14, 7, 'Q');  // quest door (east of hub) — floor neighbour (13,7)
  for (const [x, y] of [[4, 0], [19, 0], [4, 14], [19, 14], [0, 7], [23, 7]]) put(g, x, y, '*');
  validate('m-test-room', g);
  return toStr(g);
}

// ───────────────────────── DOOR-TEST (9x7) ──────────────────────────────────
function doorTest() {
  const W = 9, H = 7, g = mk(W, H);
  rect(g, 1, 1, 7, 5);
  put(g, 4, 0, 'D'); // return door (north) — floor neighbour (4,1)
  put(g, 4, 3, 'F');
  validate('m-door-test', g);
  return toStr(g);
}

const maps = {
  'm1-test.txt': mainDungeon(),
  'm-golem.txt': golemHall(),
  'm-necro.txt': necroLair(),
  'm-test-room.txt': testRoom(),
  'm-door-test.txt': doorTest(),
};
for (const [f, txt] of Object.entries(maps)) {
  fs.writeFileSync(path.join(OUT, f), txt);
}
console.log('\n--- written ---');
for (const f of Object.keys(maps)) console.log(f);
console.log('\n--- m1-test preview ---');
console.log(maps['m1-test.txt']);
console.log('--- m-test-room preview ---');
console.log(maps['m-test-room.txt']);

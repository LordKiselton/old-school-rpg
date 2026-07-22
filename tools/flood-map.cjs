const fs = require('fs');
const lines = fs.readFileSync('src/world/maps/m1-test.txt', 'utf8').split(/\r?\n/).filter((l) => l.length);
const H = lines.length;
const W = lines[0].length;
const walk = new Set('.SBFCLTXkzasetbvmcgGrNK123456789'.split(''));
// doors are walkable after open but treat as walk for connectivity
for (const ch of 'D=Q') walk.add(ch);

const pass = (x, y) => {
  if (x < 0 || y < 0 || x >= W || y >= H) return false;
  const ch = lines[y][x];
  return walk.has(ch);
};

const start = { x: 1, y: 1 };
const seen = new Set();
const q = [start];
seen.add('1,1');
while (q.length) {
  const { x, y } = q.pop();
  for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    const nx = x + dx, ny = y + dy;
    const k = `${nx},${ny}`;
    if (seen.has(k) || !pass(nx, ny)) continue;
    seen.add(k);
    q.push({ x: nx, y: ny });
  }
}

const need = ['B', 'F', 'D', 'Q', 'v', 't', 'T', 'L', 'a', 'e'];
for (const ch of need) {
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      if (lines[y][x] === ch) {
        const ok = seen.has(`${x},${y}`);
        console.log(ch, `${x},${y}`, ok ? 'REACH' : 'ISOLATED');
      }
    }
  }
}
console.log('reachable tiles', seen.size);

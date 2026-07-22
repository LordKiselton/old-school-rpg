const fs = require('fs');
const files = [
  'src/world/maps/m1-test.txt',
  'src/world/maps/m-minotaur.txt',
  'src/world/maps/m-crimson.txt',
];
for (const f of files) {
  const lines = fs.readFileSync(f, 'utf8').split(/\r?\n/).filter((l) => l.length);
  const w = Math.max(...lines.map((l) => l.length));
  console.log('\n' + f, 'lines', lines.length, 'maxW', w);
  lines.forEach((l, i) => {
    if (l.length !== w) console.log('  uneven', i, l.length, JSON.stringify(l));
  });
  const find = (ch) => {
    const out = [];
    lines.forEach((l, y) => {
      for (let x = 0; x < l.length; x++) if (l[x] === ch) out.push(`${x},${y}`);
    });
    return out;
  };
  for (const ch of ['S', 'B', 'F', 'D', 'Q', '=', 'm', 'c', 'v', 't', 'X', 'T', 'L', 'C', 'a', 'e', 'b']) {
    const p = find(ch);
    if (p.length) console.log(' ', ch, p.join(' '));
  }
  // print numbered for door rows
  console.log('--- rows with D/Q ---');
  lines.forEach((l, y) => {
    if (l.includes('D') || l.includes('Q')) console.log(y, l);
  });
}

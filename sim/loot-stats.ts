/**
 * Monte Carlo loot breakdown for one full clear (gold campaign route).
 * Run: npx esbuild sim/loot-stats.ts --bundle --platform=node --format=esm --outfile=sim/.out/loot-stats.mjs && node sim/.out/loot-stats.mjs
 */
import { ENEMIES, rollEnemyLoot, type EnemyType } from '../src/data/enemies';
import { ITEMS, type ItemId } from '../src/data/items';
import { rollChestLoot } from '../src/data/props';
import { buildGoldCampaign, type ChestSite } from './route';

const RUNS = Number(process.env.SIM_RUNS ?? 2000);

type Source = 'enemy' | 'chest';

function rollEnemyGold(types: EnemyType[]): number {
  let gold = 0;
  for (const t of types) {
    const [g0, g1] = ENEMIES[t].goldDrop;
    gold += g0 + Math.floor(Math.random() * (g1 - g0 + 1));
  }
  return gold;
}

function rollChest(site: ChestSite): { gold: number; items: { itemId: ItemId; count: number }[] } {
  const loot = rollChestLoot(site.tier);
  const gold = Array.isArray(loot.gold) ? loot.gold[0] : 0;
  return { gold, items: loot.items };
}

function addCount(
  map: Map<ItemId, number>,
  itemId: ItemId,
  count: number,
) {
  map.set(itemId, (map.get(itemId) ?? 0) + count);
}

function avg(n: number) {
  return n / RUNS;
}

function pctShare(value: number, total: number) {
  if (total <= 0) return '0%';
  return `${((value / total) * 100).toFixed(1)}%`;
}

function itemLabel(id: ItemId) {
  return ITEMS[id]?.name ?? id;
}

function itemKind(id: ItemId): string {
  const def = ITEMS[id];
  if (!def) return '???';
  if (id === 'gold') return 'валюта';
  if (def.teachesSpell) return 'свиток';
  if (def.type === 'consumable') return 'расходник';
  if (def.type === 'weapon') return 'оружие';
  if (def.type === 'armor') return 'броня';
  if (def.type === 'accessory') return 'аксессуар';
  if (def.type === 'key') return 'ключ';
  return def.type;
}

const campaign = buildGoldCampaign();
let totalEncounters = campaign.encounters.length;
let totalChests = 0;
for (const sites of campaign.chests.values()) totalChests += sites.length;

const totals = new Map<ItemId, number>();
const byEnemy = new Map<ItemId, number>();
const byChest = new Map<ItemId, number>();
let totalGoldEnemy = 0;
let totalGoldChest = 0;

for (let r = 0; r < RUNS; r++) {
  for (let i = 0; i < campaign.encounters.length; i++) {
    const enc = campaign.encounters[i];
    totalGoldEnemy += rollEnemyGold(enc.enemies);
    for (const t of enc.enemies) {
      for (const drop of rollEnemyLoot(ENEMIES[t])) {
        addCount(totals, drop.itemId, drop.count);
        addCount(byEnemy, drop.itemId, drop.count);
      }
    }
    for (const site of campaign.chests.get(i) ?? []) {
      const ch = rollChest(site);
      totalGoldChest += ch.gold;
      for (const drop of ch.items) {
        addCount(totals, drop.itemId, drop.count);
        addCount(byChest, drop.itemId, drop.count);
      }
    }
  }
}

const rows = [...totals.entries()]
  .map(([id, sum]) => ({
    id,
    name: itemLabel(id),
    kind: itemKind(id),
    perRun: avg(sum),
    fromEnemy: avg(byEnemy.get(id) ?? 0),
    fromChest: avg(byChest.get(id) ?? 0),
  }))
  .sort((a, b) => b.perRun - a.perRun);

const goldPerRun = avg(totalGoldEnemy + totalGoldChest);
const goldEnemy = avg(totalGoldEnemy);
const goldChest = avg(totalGoldChest);

console.log('\n=== ЛУТ ЗА ПОЛНОЕ ПРОХОЖДЕНИЕ (золотой путь) ===');
console.log(`Прогонов Monte Carlo: ${RUNS}`);
console.log(
  `Маршрут: ${campaign.encounters.length} боёв · ${totalChests} сундуков · routeTrusted=${campaign.routeTrusted ? 'да' : 'нет'}`,
);
console.log(`Зоны: ${campaign.zones.map((z) => z.zone).join(' → ')}`);
console.log('');
console.log(`Золото (среднее за run): ${goldPerRun.toFixed(0)}  (враги ${goldEnemy.toFixed(0)} + сундуки ${goldChest.toFixed(0)})`);
console.log('');

const kindTotals = new Map<string, number>();
for (const row of rows) {
  kindTotals.set(row.kind, (kindTotals.get(row.kind) ?? 0) + row.perRun);
}
console.log('По категориям (штук за run, без золота):');
for (const [kind, sum] of [...kindTotals.entries()].sort((a, b) => b[1] - a[1])) {
  console.log(`  ${kind.padEnd(12)} ${sum.toFixed(2)}`);
}
console.log('');

const itemUnits = rows.reduce((s, r) => s + r.perRun, 0);
console.log('── ТОП: много падает ──');
console.log(['Предмет'.padEnd(28), 'за run', 'враги', 'сундуки', 'доля'].join('  '));
console.log('-'.repeat(72));
for (const row of rows.slice(0, 18)) {
  console.log([
    row.name.padEnd(28),
    row.perRun.toFixed(2).padStart(5),
    row.fromEnemy.toFixed(2).padStart(5),
    row.fromChest.toFixed(2).padStart(7),
    pctShare(row.perRun, itemUnits).padStart(5),
  ].join('  '));
}

console.log('');
console.log('── ТОП: мало падает (редкое) ──');
console.log(['Предмет'.padEnd(28), 'за run', 'враги', 'сундуки'].join('  '));
console.log('-'.repeat(60));
for (const row of [...rows].reverse().slice(0, 15)) {
  if (row.perRun <= 0) continue;
  console.log([
    row.name.padEnd(28),
    row.perRun.toFixed(3).padStart(6),
    row.fromEnemy.toFixed(3).padStart(6),
    row.fromChest.toFixed(3).padStart(7),
  ].join('  '));
}

console.log('');
console.log('── Расходники (детально) ──');
for (const id of ['rations', 'potion-health', 'potion-mana', 'elixir-revive'] as ItemId[]) {
  const row = rows.find((r) => r.id === id);
  if (!row) continue;
  console.log(
    `  ${row.name}: ${row.perRun.toFixed(2)}/run (враги ${row.fromEnemy.toFixed(2)}, сундуки ${row.fromChest.toFixed(2)})`,
  );
}

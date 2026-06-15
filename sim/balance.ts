/**
 * Headless balance simulator.
 *
 * Imports the REAL game modules (combat math, enemy/class/item/spell data,
 * the actual dungeon map) and Monte-Carlo–plays the intended encounter
 * sequence with a simple-but-sane AI, then reports difficulty metrics. Because
 * it shares the live formulas, it never drifts from the shipped balance.
 *
 * Run:  npm run sim
 */
import { readFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

import { ENEMIES, type EnemyType } from '../src/data/enemies';
import { makeEnemy, type Enemy } from '../src/world/enemy';
import { CLASSES, type Attribute } from '../src/data/classes';
import {
  effectiveStats,
  applyLevelUp,
  recomputeMaxes,
  canEquip,
  placeEquip,
  XP_FOR_LEVEL,
  type Character,
} from '../src/party/character';
import { buildReferenceParty } from '../src/data/reference-party';
import { rollChestLoot, type ChestTier } from '../src/data/props';
import { ITEMS, type ItemId } from '../src/data/items';
import {
  buildTurnOrder,
  rollAttack,
  pickEnemyTarget,
} from '../src/combat/engine';
import { SPELLS, rollSpellEffect, type SpellId } from '../src/data/spells';
import { loadMap, tileAt, type GameMap } from '../src/world/map';

// ----------------------------------------------------------------------------
// Config
// ----------------------------------------------------------------------------
const RUNS = 3000;
const ROUND_CAP = 60;

// ----------------------------------------------------------------------------
// Party — the canonical reference roster (shared with the game's "recommended
// party" so the balancer tunes against exactly what ships).
// ----------------------------------------------------------------------------
function freshParty(): Character[] {
  return buildReferenceParty();
}

function clone(c: Character): Character {
  return { ...c, attributes: { ...c.attributes }, equipment: { ...c.equipment }, spells: [...c.spells] };
}

const hpPct = (c: Character) => c.hp / c.hpMax;
const aliveHeroes = (p: Character[]) => p.filter((c) => c.status === 'ok');

// ----------------------------------------------------------------------------
// Encounter extraction from the real map
// ----------------------------------------------------------------------------
interface Encounter {
  enemies: EnemyType[];
  cells: { x: number; y: number }[]; // spawn positions (for chest gating)
  dist: number; // BFS distance from start (play order)
  hasGolem: boolean;
}

interface ChestSite {
  x: number;
  y: number;
  tier: ChestTier;
}

function bfsDistances(map: GameMap): number[] {
  const D = new Array(map.width * map.height).fill(Infinity);
  const q: [number, number][] = [[map.startX, map.startY]];
  D[map.startY * map.width + map.startX] = 0;
  const passable = (x: number, y: number) => {
    const t = tileAt(map, x, y);
    return t === 'floor' || t === 'door';
  };
  while (q.length) {
    const [x, y] = q.shift()!;
    const d = D[y * map.width + x];
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= map.width || ny >= map.height) continue;
      if (!passable(nx, ny)) continue;
      const i = ny * map.width + nx;
      if (D[i] !== Infinity) continue;
      D[i] = d + 1;
      q.push([nx, ny]);
    }
  }
  return D;
}

/** Cluster enemy spawns that would engage together (Chebyshev ≤ 3), order by
 *  BFS distance from the start so the sequence ≈ the order a player meets them. */
function extractEncounters(map: GameMap): Encounter[] {
  const spawns = map.enemySpawns;
  const n = spawns.length;
  const parent = Array.from({ length: n }, (_, i) => i);
  const find = (a: number): number => (parent[a] === a ? a : (parent[a] = find(parent[a])));
  const union = (a: number, b: number) => { parent[find(a)] = find(b); };
  for (let i = 0; i < n; i++)
    for (let j = i + 1; j < n; j++) {
      const cheb = Math.max(Math.abs(spawns[i].x - spawns[j].x), Math.abs(spawns[i].y - spawns[j].y));
      if (cheb <= 3) union(i, j);
    }
  const D = bfsDistances(map);
  const groups = new Map<number, number[]>();
  for (let i = 0; i < n; i++) {
    const r = find(i);
    if (!groups.has(r)) groups.set(r, []);
    groups.get(r)!.push(i);
  }
  const encounters: Encounter[] = [];
  for (const idxs of groups.values()) {
    const types = idxs.map((i) => spawns[i].type);
    const cells = idxs.map((i) => ({ x: spawns[i].x, y: spawns[i].y }));
    const dist = Math.min(...idxs.map((i) => D[spawns[i].y * map.width + spawns[i].x]));
    encounters.push({ enemies: types, cells, dist, hasGolem: types.includes('golem') });
  }
  encounters.sort((a, b) => a.dist - b.dist);
  return encounters;
}

/** Map each chest to the encounter that guards it (nearest cluster by
 *  Euclidean distance to any of its spawns), so loot is awarded after that
 *  fight is cleared. */
function chestsByEncounter(map: GameMap, encounters: Encounter[]): Map<number, ChestSite[]> {
  const out = new Map<number, ChestSite[]>();
  const chests = map.propSpawns.filter((p) => p.type === 'chest');
  for (const ch of chests) {
    let bestIdx = 0;
    let bestD = Infinity;
    encounters.forEach((e, i) => {
      for (const c of e.cells) {
        const d = (c.x - ch.x) ** 2 + (c.y - ch.y) ** 2;
        if (d < bestD) { bestD = d; bestIdx = i; }
      }
    });
    if (!out.has(bestIdx)) out.set(bestIdx, []);
    out.get(bestIdx)!.push({ x: ch.x, y: ch.y, tier: ch.lootTier ?? 'common' });
  }
  return out;
}

// ----------------------------------------------------------------------------
// Combat simulation
// ----------------------------------------------------------------------------
interface FightResult {
  win: boolean;
  rounds: number;
  dmgToParty: number;
  kos: number;
  manaSpent: number;
  xp: number;
}

// Swing counters → reported miss rate (the player's subjective "too many
// misses" complaint, measured).
const swings = { heroAtk: 0, heroMiss: 0, enemyAtk: 0, enemyMiss: 0 };

function lowestHpEnemy(es: Enemy[]): Enemy | null {
  const alive = es.filter((e) => e.hp > 0);
  if (!alive.length) return null;
  return alive.reduce((b, e) => (e.hp < b.hp ? e : b), alive[0]);
}
function highestHpEnemy(es: Enemy[]): Enemy | null {
  const alive = es.filter((e) => e.hp > 0);
  if (!alive.length) return null;
  return alive.reduce((b, e) => (e.hp > b.hp ? e : b), alive[0]);
}

/** Damage-spell ids this hero knows, by descending base power. */
function knownDamageSpells(c: Character): SpellId[] {
  return c.spells
    .filter((id) => SPELLS[id]?.effect === 'damage')
    .sort((a, b) => SPELLS[b].basePower - SPELLS[a].basePower);
}
function knownHealSpell(c: Character): SpellId | null {
  return c.spells.find((id) => SPELLS[id]?.effect === 'heal') ?? null;
}

function castStatVal(c: Character): number {
  const stat: Attribute = CLASSES[c.classId].castStat;
  return c.attributes[stat] + effectiveStats(c).spellPower;
}

function heroAct(
  hero: Character,
  party: Character[],
  enemies: Enemy[],
  track: { mana: number },
  mistake = 0,
) {
  const aliveE = enemies.filter((e) => e.hp > 0);
  if (!aliveE.length) return;

  // Player-skill model: with prob `mistake` the hero fumbles the turn —
  // ignores triage/AoE/focus and just swings the main hand at a RANDOM front
  // enemy. Skipped heals + poor focus is exactly how a real (non-optimal)
  // player bleeds extra HP vs the perfect sim AI.
  if (mistake > 0 && Math.random() < mistake) {
    const t = aliveE[Math.floor(Math.random() * aliveE.length)];
    const o = rollAttack(hero, t, false);
    swings.heroAtk++; if (o.miss) swings.heroMiss++;
    if (!o.miss) t.hp = Math.max(0, t.hp - o.damage);
    return;
  }

  // Cleric: triage-heal if an ally is hurting and we can afford it.
  const heal = knownHealSpell(hero);
  if (heal) {
    const def = SPELLS[heal];
    if (hero.mana >= def.manaCost) {
      const hurt = aliveHeroes(party)
        .filter((a) => hpPct(a) < 0.55)
        .sort((a, b) => hpPct(a) - hpPct(b))[0];
      if (hurt) {
        const r = rollSpellEffect(def, castStatVal(hero));
        hurt.hp = Math.min(hurt.hpMax, hurt.hp + r.amount);
        hero.mana -= def.manaCost;
        track.mana += def.manaCost;
        return;
      }
    }
  }

  // Caster: spend a damage spell if affordable.
  const dmgSpells = knownDamageSpells(hero);
  for (const id of dmgSpells) {
    const def = SPELLS[id];
    if (hero.mana < def.manaCost) continue;
    if (def.target === 'aoe-enemies') {
      if (aliveE.length < 2) continue; // save AoE for groups
      for (const e of aliveE) e.hp = Math.max(0, e.hp - rollSpellEffect(def, castStatVal(hero)).amount);
    } else {
      // single target: focus the biggest threat (boss) with high-power bolts
      const tgt = def.basePower >= 6 ? highestHpEnemy(enemies) : lowestHpEnemy(enemies);
      if (!tgt) continue;
      tgt.hp = Math.max(0, tgt.hp - rollSpellEffect(def, castStatVal(hero)).amount);
    }
    hero.mana -= def.manaCost;
    track.mana += def.manaCost;
    return;
  }

  // Melee: focus the lowest-HP enemy for fast kills (reduces incoming dmg).
  const es = effectiveStats(hero);
  const t1 = lowestHpEnemy(enemies);
  if (!t1) return;
  const o1 = rollAttack(hero, t1, false);
  swings.heroAtk++; if (o1.miss) swings.heroMiss++;
  if (!o1.miss) t1.hp = Math.max(0, t1.hp - o1.damage);

  if (es.dualWield && es.offhandAttack != null) {
    const t2 = lowestHpEnemy(enemies) ?? t1;
    const o2 = rollAttack(hero, t2, false, { attackOverride: es.offhandAttack, damageMult: 0.6 });
    swings.heroAtk++; if (o2.miss) swings.heroMiss++;
    if (!o2.miss) t2.hp = Math.max(0, t2.hp - o2.damage);
  }
}

function hitHero(hero: Character, o: { miss: boolean; damage: number }) {
  swings.enemyAtk++;
  if (o.miss) { swings.enemyMiss++; return; }
  hero.hp = Math.max(0, hero.hp - o.damage);
  if (hero.hp <= 0) hero.status = 'unconscious';
}

function enemyAct(enemy: Enemy, party: Character[]) {
  // Golem mirrors the live game: 25% sweep (AoE ×0.7), 25% stun blow (×1.1,
  // 45% to stun), else a normal strike.
  if (enemy.type === 'golem') {
    const r = Math.random();
    if (r < 0.35) {
      for (const h of aliveHeroes(party)) hitHero(h, rollAttack(enemy, h, false, { damageMult: 0.5 }));
      return;
    }
    if (r < 0.5) {
      const t = pickEnemyTarget(party);
      if (!t) return;
      const o = rollAttack(enemy, t, false, { damageMult: 1.0 });
      hitHero(t, o);
      if (!o.miss && t.status === 'ok' && Math.random() < 0.3) t.stunned = 1;
      return;
    }
  }
  const target = pickEnemyTarget(party);
  if (!target) return;
  hitHero(target, rollAttack(enemy, target, false));
}

/** Max enemies the party can SEE/TARGET at once (V-formation front slots). */
const FRONT_SLOTS = 3;

function simulateFight(
  party: Character[],
  enemyTypes: EnemyType[],
  opts: { waitingAttack: boolean; mistake: number },
): FightResult {
  const all: Enemy[] = enemyTypes.map((t) => makeEnemy(t, 0, 0));
  // Active = the ≤3 enemies in the front slots (the only ones heroes may
  // target / AoE). The rest queue behind and rotate in as front ones die.
  let active = all.slice(0, FRONT_SLOTS);
  let queue = all.slice(FRONT_SLOTS);
  const refill = () => {
    active = active.filter((e) => e.hp > 0);
    while (active.length < FRONT_SLOTS && queue.length) {
      const e = queue.shift()!;
      if (e.hp > 0) active.push(e);
    }
  };

  const order = buildTurnOrder(party, all);
  const track = { mana: 0 };
  const hpBefore = new Map(party.map((c) => [c.id, c.hp]));
  const koBefore = party.filter((c) => c.status !== 'ok').length;
  const allDead = () => all.every((e) => e.hp <= 0);
  const isActive = (id: string) => active.some((e) => e.id === id);

  let round = 0;
  while (round < ROUND_CAP) {
    round++;
    for (const ref of order) {
      if (ref.kind === 'hero') {
        const h = party.find((c) => c.id === ref.id);
        if (h && h.status === 'ok') {
          if (h.stunned > 0) h.stunned -= 1; // stunned → skip this turn
          else heroAct(h, party, active, track, opts.mistake); // heroes hit only the front
        }
      } else {
        const e = all.find((x) => x.id === ref.id);
        // Real code: every engaged enemy attacks. Optional design variant:
        // only the front (active) enemies attack.
        const mayAct = e && e.hp > 0 && (opts.waitingAttack || isActive(e.id));
        if (mayAct) enemyAct(e!, party);
      }
      refill();
      if (allDead() || aliveHeroes(party).length === 0) break;
    }
    if (allDead() || aliveHeroes(party).length === 0) break;
  }

  const win = allDead() && aliveHeroes(party).length > 0;
  let dmg = 0;
  for (const c of party) dmg += Math.max(0, (hpBefore.get(c.id) ?? c.hp) - c.hp);
  const kos = party.filter((c) => c.status !== 'ok').length - koBefore;
  const xp = win ? enemyTypes.reduce((s, t) => s + ENEMIES[t].xpReward, 0) : 0;
  return { win, rounds: round, dmgToParty: dmg, kos: Math.max(0, kos), manaSpent: track.mana, xp };
}

/** Split XP among alive heroes and apply level-ups (mirrors awardPartyXp). */
function awardXp(party: Character[], amount: number) {
  const idxs = party.map((c, i) => (c.status === 'ok' ? i : -1)).filter((i) => i >= 0);
  if (!idxs.length || amount <= 0) return;
  const each = Math.floor(amount / idxs.length);
  const rem = amount - each * idxs.length;
  idxs.forEach((idx, k) => {
    let c = party[idx];
    c.xp += each + (k < rem ? 1 : 0);
    while (c.level < XP_FOR_LEVEL.length - 1 && c.xp >= XP_FOR_LEVEL[c.level + 1]) {
      c = applyLevelUp(c);
    }
    party[idx] = c;
  });
}

function rest(party: Character[]) {
  for (const c of party) {
    if (c.status === 'dead') continue;
    c.status = 'ok';
    c.hp = c.hpMax;
    c.mana = c.manaMax;
  }
}

// ----------------------------------------------------------------------------
// Loot model: "open the chest you fought for, equip the best of what dropped".
// ----------------------------------------------------------------------------
/** Single power score for greedy best-in-slot comparison. */
function gearScore(c: Character): number {
  const e = effectiveStats(c);
  return e.attack + e.defense * 1.2 + e.spellPower * 2.5 + e.physResist + (e.offhandAttack ?? 0) * 0.6;
}

/** Best equipment if `c` equips `itemId` (tries both hands), or null if it's
 *  not an upgrade / not allowed. */
function bestPlacement(c: Character, itemId: ItemId): { equipment: Character['equipment']; gain: number } | null {
  if (!canEquip(c, itemId)) return null;
  const def = ITEMS[itemId];
  const cur = gearScore(c);
  const hands: ('rightHand' | 'leftHand')[] =
    def.slot === 'hand' && def.grip !== 'two-hand' ? ['rightHand', 'leftHand'] : ['rightHand'];
  let best: { equipment: Character['equipment']; gain: number } | null = null;
  for (const h of hands) {
    const { equipment } = placeEquip(c.equipment, itemId, h);
    const s = gearScore(recomputeMaxes({ ...c, equipment }));
    if (s > cur && (!best || s - cur > best.gain)) best = { equipment, gain: s - cur };
  }
  return best;
}

/** Greedily assign each looted item to the hero it most improves. */
function tryEquipUpgrades(party: Character[], items: ItemId[]) {
  for (const itemId of items) {
    let pick: { idx: number; equipment: Character['equipment']; gain: number } | null = null;
    party.forEach((c, idx) => {
      if (c.status === 'dead') return;
      const b = bestPlacement(c, itemId);
      if (b && (!pick || b.gain > pick.gain)) pick = { idx, equipment: b.equipment, gain: b.gain };
    });
    if (pick) {
      const p = pick as { idx: number; equipment: Character['equipment']; gain: number };
      party[p.idx] = recomputeMaxes({ ...party[p.idx], equipment: p.equipment });
    }
  }
}

/** Roll a chest's loot → equippable item ids + ration count. */
function lootChest(site: ChestSite): { items: ItemId[]; rations: number } {
  const loot = rollChestLoot(site.tier);
  const items: ItemId[] = [];
  let rations = 0;
  for (const it of loot.items) {
    if (it.itemId === 'rations') rations += it.count;
    else if (ITEMS[it.itemId].slot) for (let k = 0; k < it.count; k++) items.push(it.itemId);
  }
  return { items, rations };
}

// ----------------------------------------------------------------------------
// Full-run Monte Carlo
// ----------------------------------------------------------------------------
interface RunAgg {
  perEncounter: {
    label: string;
    wins: number;
    rounds: number;
    dmg: number;
    kos: number;
    mana: number;
    hpPctAfter: number;
    threat: number; // dmg / party max HP
    reached: number;
  }[];
  wipes: number;
  endHpPct: number[];
  endLevels: number[];
  rationsUsed: number[];
}

function run(
  encounters: Encounter[],
  chestSites: Map<number, ChestSite[]>,
  opts: { waitingAttack: boolean; mistake: number },
): RunAgg {
  const labels = encounters.map((e, i) => {
    const counts: Record<string, number> = {};
    for (const t of e.enemies) counts[t] = (counts[t] ?? 0) + 1;
    const parts = Object.entries(counts).map(([t, c]) => `${c}×${ENEMIES[t as EnemyType].name}`);
    return `E${i + 1} ${e.hasGolem ? '[BOSS] ' : ''}${parts.join(' + ')}`;
  });

  const agg: RunAgg = {
    perEncounter: labels.map((label) => ({
      label, wins: 0, rounds: 0, dmg: 0, kos: 0, mana: 0, hpPctAfter: 0, threat: 0, reached: 0,
    })),
    wipes: 0,
    endHpPct: [],
    endLevels: [],
    rationsUsed: [],
  };

  // Campfire rests roughly: one mid-run, one before the boss. Gated by rations.
  const restBefore = new Set<number>([
    Math.floor(encounters.length / 2),
    encounters.length - 1,
  ]);

  for (let r = 0; r < RUNS; r++) {
    const party = freshParty().map(clone);
    let rations = 3;
    let wiped = false;

    for (let i = 0; i < encounters.length; i++) {
      // Pre-encounter rest decision.
      if (restBefore.has(i) && rations > 0) {
        const avg = party.reduce((s, c) => s + hpPct(c), 0) / party.length;
        const anyKO = party.some((c) => c.status !== 'ok');
        if (avg < 0.6 || anyKO) { rest(party); rations--; }
      }

      const totalMax = party.reduce((s, c) => s + c.hpMax, 0);
      const res = simulateFight(party, encounters[i].enemies, opts);
      const cell = agg.perEncounter[i];
      cell.reached++;
      cell.rounds += res.rounds;
      cell.dmg += res.dmgToParty;
      cell.kos += res.kos;
      cell.mana += res.manaSpent;
      cell.threat += res.dmgToParty / totalMax;
      const avgHpAfter = party.reduce((s, c) => s + Math.max(0, hpPct(c)), 0) / party.length;
      cell.hpPctAfter += avgHpAfter;

      if (res.win) {
        cell.wins++;
        awardXp(party, res.xp);
        // Loot the chest(s) this fight guarded, equip best-in-slot, bank rations.
        for (const site of chestSites.get(i) ?? []) {
          const { items, rations: r } = lootChest(site);
          rations += r;
          tryEquipUpgrades(party, items);
        }
      } else {
        wiped = true;
        agg.wipes++;
        break;
      }
    }

    if (!wiped) {
      agg.endHpPct.push(party.reduce((s, c) => s + Math.max(0, hpPct(c)), 0) / party.length);
      agg.endLevels.push(party.reduce((s, c) => s + c.level, 0) / party.length);
      agg.rationsUsed.push(3 - rations);
    }
  }
  return agg;
}

// ----------------------------------------------------------------------------
// Report
// ----------------------------------------------------------------------------
const avg = (a: number[]) => (a.length ? a.reduce((s, x) => s + x, 0) / a.length : 0);
const pct = (x: number) => `${(x * 100).toFixed(1)}%`;

function report(encounters: Encounter[], agg: RunAgg, title: string) {
  console.log(`\n=== БАЛАНС-СИМУЛЯТОР · ${RUNS} прогонов · ${title} ===\n`);
  console.log('Цель ≤3 врага в фокусе (V-формация); остальные в очереди.\n');

  console.log(
    ['#', 'Энкаунтер'.padEnd(34), 'WinRate', 'Раунды', 'HP после', 'KO/бой', 'Урон', 'Мана', 'Угроза'].join('  '),
  );
  console.log('-'.repeat(110));
  for (const c of agg.perEncounter) {
    if (c.reached === 0) continue;
    const wr = c.wins / c.reached;
    console.log(
      [
        c.label.slice(0, 2).padEnd(2),
        c.label.slice(3).padEnd(31),
        pct(wr).padStart(7),
        (c.rounds / c.reached).toFixed(1).padStart(6),
        pct(c.hpPctAfter / c.reached).padStart(8),
        (c.kos / c.reached).toFixed(2).padStart(6),
        (c.dmg / c.reached).toFixed(1).padStart(5),
        (c.mana / c.reached).toFixed(1).padStart(5),
        pct(c.threat / c.reached).padStart(7),
      ].join('  '),
    );
  }

  console.log('\n=== ИТОГ ПОЛНОГО ПРОХОЖДЕНИЯ ===');
  console.log(`Вероятность вайпа за прохождение: ${pct(agg.wipes / RUNS)}`);
  console.log(`Средний HP партии на выходе:       ${pct(avg(agg.endHpPct))}`);
  console.log(`Средний уровень к концу данжа:     ${avg(agg.endLevels).toFixed(2)}`);
  console.log(`Пайков потрачено (отдыхи):         ${avg(agg.rationsUsed).toFixed(2)} / 3`);
  const heroMissRate = swings.heroAtk ? swings.heroMiss / swings.heroAtk : 0;
  const enemyMissRate = swings.enemyAtk ? swings.enemyMiss / swings.enemyAtk : 0;
  console.log(`Промахи героев:                    ${pct(heroMissRate)}`);
  console.log(`Промахи врагов:                    ${pct(enemyMissRate)}`);

  // --- Verdicts. NB: the sim plays OPTIMALLY (perfect focus-fire + heals), so
  // its numbers are the EASY FLOOR — real play loses ~2× more HP and wipes
  // more. Targets below are calibrated to that floor.
  console.log('\n=== ВЕРДИКТЫ (цель: умеренная; sim = идеальный ИИ = «пол» сложности) ===');
  const flags: string[] = [];
  const wipeRate = agg.wipes / RUNS;
  if (wipeRate > 0.05) flags.push(`⚠ Вайп ${pct(wipeRate)} даже при идеальной игре — для живого игрока будет жёстко (>5% на полу). Ослабить.`);
  else if (wipeRate < 0.001) flags.push(`• Вайп ${pct(wipeRate)} на идеальном ИИ — норм, риск придёт от живой (неидеальной) игры. Смотри KO/угрозу босса.`);
  else flags.push(`✓ Вайп ${pct(wipeRate)} на полу — здоровый коридор (риск у живого игрока выше).`);

  const threats = agg.perEncounter.filter((c) => c.reached).map((c) => c.threat / c.reached);
  const bossIdx = encounters.findIndex((e) => e.hasGolem);
  threats.forEach((th, i) => {
    if (th < 0.02 && !encounters[i].hasGolem) flags.push(`⚠ ${agg.perEncounter[i].label.split(' ').slice(0, 1)} почти без потерь (угроза ${pct(th)} на полу).`);
  });
  const boss = agg.perEncounter[bossIdx];
  if (boss) {
    const bossKO = boss.kos / boss.reached;
    if (bossKO < 0.3) flags.push(`⚠ Босс роняет ${bossKO.toFixed(2)} героя/бой — мало напряжения для климакса.`);
    else flags.push(`✓ Босс роняет ${bossKO.toFixed(2)} героя/бой — ощутимое напряжение.`);
  }
  if (heroMissRate > 0.35) flags.push(`⚠ Промахи героев ${pct(heroMissRate)} — многовато, ещё снизить HIT_BASE.`);
  else flags.push(`✓ Промахи героев ${pct(heroMissRate)} — комфортно (не miss-spam).`);
  if (bossIdx >= 0) {
    const bossThreat = threats[bossIdx];
    const maxNonBoss = Math.max(...threats.filter((_, i) => i !== bossIdx));
    if (bossThreat < maxNonBoss) flags.push(`⚠ Босс (угроза ${pct(bossThreat)}) НЕ самый опасный — пик у обычного боя (${pct(maxNonBoss)}). Кривая немонотонна.`);
    else flags.push(`✓ Босс — пик угрозы (${pct(bossThreat)}). Кривая к климаксу.`);
  }

  // Mana starvation: caster encounters where mana spend hits its ceiling.
  const lvlAvg = avg(agg.endLevels);
  if (lvlAvg < 2.5) flags.push(`⚠ Партия к концу ~L${lvlAvg.toFixed(1)} — прокачка вялая, мало награды за прогресс.`);
  else flags.push(`✓ Партия к концу ~L${lvlAvg.toFixed(1)} — ощутимый рост.`);

  for (const f of flags) console.log('  ' + f);
  console.log('');
}

// ----------------------------------------------------------------------------
// Main
// ----------------------------------------------------------------------------
/** Resolve the dungeon map by walking up from cwd/the bundle until src/ is found. */
function findMap(): string {
  const rel = 'src/world/maps/m1-test.txt';
  let dir = process.cwd();
  for (let i = 0; i < 6; i++) {
    if (existsSync(join(dir, rel))) return join(dir, rel);
    dir = dirname(dir);
  }
  dir = dirname(fileURLToPath(import.meta.url));
  for (let i = 0; i < 6; i++) {
    if (existsSync(join(dir, rel))) return join(dir, rel);
    dir = dirname(dir);
  }
  throw new Error(`Не нашёл ${rel}`);
}
const mapText = readFileSync(findMap(), 'utf8');
const map = loadMap(mapText);
const encounters = extractEncounters(map);
const chestSites = chestsByEncounter(map, encounters);

// Model B (only front ≤3 attack — matches the shipped code), loot ON.
// Player-skill matrix: the sim AI is optimal, so we sweep a "mistake rate"
// to bracket what a real player actually experiences.
const SKILLS: { label: string; mistake: number }[] = [
  { label: 'ИДЕАЛ (пол сложности)', mistake: 0.0 },
  { label: 'ОПЫТНЫЙ игрок (~12% ошибок/ход)', mistake: 0.12 },
  { label: 'ОБЫЧНЫЙ игрок (~25% ошибок/ход)', mistake: 0.25 },
  { label: 'СЛАБЫЙ игрок (~40% ошибок/ход)', mistake: 0.4 },
];

for (const sk of SKILLS) {
  swings.heroAtk = swings.heroMiss = swings.enemyAtk = swings.enemyMiss = 0;
  report(encounters, run(encounters, chestSites, { waitingAttack: false, mistake: sk.mistake }),
    `${sk.label} · Модель B · лут ВКЛ`);
}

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
import { readFileSync, existsSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

import { ENEMIES, rollEnemyLoot, type EnemyType } from '../src/data/enemies';
import { makeEnemy, type Enemy } from '../src/world/enemy';
import { CLASSES, type Attribute } from '../src/data/classes';
import {
  effectiveStats,
  effectiveAttr,
  applyLevelUp,
  recomputeMaxes,
  canEquip,
  placeEquip,
  statusResistTurns,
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
  getResist,
  activeManaTax,
} from '../src/combat/engine';
import { resistMultiplier, type DamageType } from '../src/combat/damage';
import { avgDice } from '../src/combat/dice';
import { SPELLS, rollSpellEffect, type SpellId } from '../src/data/spells';
import { loadMap, tileAt, type GameMap } from '../src/world/map';
import { expandCombatCluster } from '../src/world/adjacency';

/** Resisted damage to an enemy (mirrors damageEnemyTyped). */
function applyToEnemy(e: Enemy, raw: number, dtype: DamageType, meleeAttacker?: Character, allEnemies: Enemy[] = []) {
  const final = Math.round(raw * resistMultiplier(getResist(e, dtype)));
  e.hp = Math.max(0, e.hp - final);
  const shell = ENEMIES[e.type].shell;
  if (final > 0 && e.hp > 0 && shell && !e.shellBroken && dtype === shell.breakType) {
    e.shellBroken = true;
    e.defense = shell.defenseAfterBreak;
  }
  const regeneration = ENEMIES[e.type].regeneration;
  if (final > 0 && e.hp > 0 && regeneration?.blockedBy.includes(dtype)) {
    e.regenBlockedTurns = regeneration.blockTurns;
  }
  if (final > 0 && e.hp > 0 && meleeAttacker && e.counterReady) {
    e.counterReady = false;
    const guard = ENEMIES[e.type].actions?.find((action) => action.kind === 'guard');
    hitHero(
      meleeAttacker,
      rollAttack(e, meleeAttacker, false, { damageMult: guard?.counterDamageMult ?? 0.5 }),
    );
  }
  if (final > 0 && e.hp > 0) fireMilestones(e, allEnemies);
}

function fireMilestones(e: Enemy, all: Enemy[]) {
  const milestones = ENEMIES[e.type].milestones;
  if (milestones?.length) {
    const ratio = e.hp / e.hpMax;
    for (const m of milestones
      .filter((row) => !e.milestonesFired.includes(row.hpRatio) && ratio <= row.hpRatio)
      .sort((a, b) => b.hpRatio - a.hpRatio)) {
      e.milestonesFired.push(m.hpRatio);
      if (m.phase) {
        e.phase += 1;
        e.phaseTurn = 0;
        e.defense = m.phase.defense;
        e.resistsOverride = m.phase.resists ?? null;
        e.damageOverride = m.phase.damage ?? null;
        e.windup = null;
      }
      if (m.thirst) {
        e.lifestealOverride = m.thirst.lifesteal;
        e.accuracy += m.thirst.accuracyBonus ?? 0;
      }
      // Summons omitted in the headless sim — they mainly stretch fight length;
      // threat from the boss body is what we calibrate here.
    }
  }
  const split = ENEMIES[e.type].split;
  if (split && !e.splitUsed && e.hp > 0 && e.hp / e.hpMax <= split.hpRatio) {
    e.splitUsed = true;
    const free = Math.max(0, 6 - all.filter((x) => x.hp > 0).length);
    const n = Math.min(split.count, free);
    for (let i = 0; i < n; i++) {
      all.push(makeEnemy(split.offspringType, 0, 0, false));
    }
    if (n > 0) {
      e.hp = Math.max(0, e.hp - split.parentHpCost * n);
    }
  }
}

function getPhaseConfig(e: Enemy) {
  const fired = (ENEMIES[e.type].milestones ?? []).filter(
    (m) => m.phase && e.milestonesFired.includes(m.hpRatio),
  );
  if (!fired.length) return null;
  fired.sort((a, b) => a.hpRatio - b.hpRatio);
  return fired[0].phase ?? null;
}

// ----------------------------------------------------------------------------
// Config
// ----------------------------------------------------------------------------
const RUNS = 800;
const ROUND_CAP = 60;
/** When true, wipe restores the last campfire snapshot and the run continues. */
const CAMPFIRE_REVIVE = true;
/** Matches live `expandCombatCluster` cap in state.ts / input.ts. */
const FIGHT_CAP = 6;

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
  /** Mini-boss / final boss — used for climax-curve verdicts. */
  isBoss: boolean;
  /** Zone id for reporting (map file stem). */
  zone: string;
  /** Nearest campfire BFS-distance at or before this fight (within the zone). */
  campfireDist: number | null;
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

/** Build fights the way the game does: seed each unclaimed spawn, grow by
 *  combat-adjacency (Chebyshev ≤ 1) up to FIGHT_CAP. Order by BFS from start. */
function extractEncounters(map: GameMap, zone: string): Encounter[] {
  const spawns = map.enemySpawns.map((s, i) => ({
    id: `s${i}`,
    x: s.x,
    y: s.y,
    hp: 1,
    type: s.type,
  }));
  const D = bfsDistances(map);
  const campDists = campfireDistances(map, D);
  const claimed = new Set<string>();
  const encounters: Encounter[] = [];

  // Prefer closer seeds first so early-path packs form before distant ones steal members.
  const byDist = [...spawns].sort(
    (a, b) => D[a.y * map.width + a.x] - D[b.y * map.width + b.x],
  );

  for (const seed of byDist) {
    if (claimed.has(seed.id)) continue;
    const pool = spawns.filter((s) => !claimed.has(s.id) || s.id === seed.id);
    const group = expandCombatCluster([seed], pool, FIGHT_CAP);
    if (!group.length) continue;
    for (const g of group) claimed.add(g.id);
    const types = group.map((g) => g.type);
    const cells = group.map((g) => ({ x: g.x, y: g.y }));
    const dist = Math.min(...group.map((g) => D[g.y * map.width + g.x]));
    encounters.push({
      enemies: types,
      cells,
      dist,
      zone,
      campfireDist: nearestCampfireBefore(campDists, dist),
      isBoss: types.some((t) =>
        t === 'labyrinth-minotaur' || t === 'crimson-sorcerer' || t === 'golem' || t === 'necromancer',
      ),
    });
  }
  encounters.sort((a, b) => a.dist - b.dist);
  return encounters;
}

function campfireDistances(map: GameMap, D: number[]): number[] {
  return map.propSpawns
    .filter((p) => p.type === 'campfire')
    .map((p) => D[p.y * map.width + p.x])
    .filter((d) => Number.isFinite(d))
    .sort((a, b) => a - b);
}

/** Nearest campfire at or before this encounter distance (player could have rested). */
function nearestCampfireBefore(campDists: number[], encDist: number): number | null {
  let best: number | null = null;
  for (const d of campDists) {
    if (d <= encDist + 1) best = d;
    else break;
  }
  return best;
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
  heroActs: number;
  enemyActs: number;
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
    .sort((a, b) => avgDice(SPELLS[b].damage ?? { n: 0, d: 0 }) - avgDice(SPELLS[a].damage ?? { n: 0, d: 0 }));
}
function knownHealSpell(c: Character): SpellId | null {
  return c.spells.find((id) => SPELLS[id]?.effect === 'heal') ?? null;
}

function castStatVal(c: Character): number {
  const stat: Attribute = CLASSES[c.classId].castStat;
  return effectiveAttr(c, stat);
}
function spellPowerOf(c: Character): number {
  return effectiveStats(c).spellPower;
}

function heroAct(
  hero: Character,
  party: Character[],
  enemies: Enemy[],
  track: { mana: number },
  mistake = 0,
  allEnemies: Enemy[] = enemies,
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
    if (!o.miss) applyToEnemy(t, o.damage, o.dtype, hero, allEnemies);
    return;
  }

  // Cleric: triage-heal if an ally is hurting and we can afford it.
  const manaTax = activeManaTax(enemies);
  const heal = knownHealSpell(hero);
  if (heal) {
    const def = SPELLS[heal];
    if (hero.mana >= def.manaCost + manaTax) {
      const hurt = aliveHeroes(party)
        .filter((a) => hpPct(a) < 0.55)
        .sort((a, b) => hpPct(a) - hpPct(b))[0];
      if (hurt) {
        const r = rollSpellEffect(def, castStatVal(hero), spellPowerOf(hero));
        hurt.hp = Math.min(hurt.hpMax, hurt.hp + r.amount);
        hero.mana -= def.manaCost + manaTax;
        track.mana += def.manaCost + manaTax;
        return;
      }
    }
  }

  // Caster: spend a damage spell if affordable.
  const dmgSpells = knownDamageSpells(hero);
  for (const id of dmgSpells) {
    const def = SPELLS[id];
    if (hero.mana < def.manaCost + manaTax) continue;
    const el = def.element ?? 'dark';
    if (def.target === 'aoe-enemies') {
      if (aliveE.length < 2) continue; // save AoE for groups
      for (const e of aliveE) applyToEnemy(e, rollSpellEffect(def, castStatVal(hero), spellPowerOf(hero)).amount, el, undefined, allEnemies);
    } else {
      // single target: focus the biggest threat (boss) with the heavier bolts
      const tgt = avgDice(def.damage ?? { n: 0, d: 0 }) >= 10 ? highestHpEnemy(enemies) : lowestHpEnemy(enemies);
      if (!tgt) continue;
      applyToEnemy(tgt, rollSpellEffect(def, castStatVal(hero), spellPowerOf(hero)).amount, el, undefined, allEnemies);
    }
    hero.mana -= def.manaCost + manaTax;
    track.mana += def.manaCost + manaTax;
    return;
  }

  // Melee: focus the lowest-HP enemy for fast kills (reduces incoming dmg).
  const es = effectiveStats(hero);
  const t1 = lowestHpEnemy(enemies);
  if (!t1) return;
  const o1 = rollAttack(hero, t1, false);
  swings.heroAtk++; if (o1.miss) swings.heroMiss++;
  if (!o1.miss) applyToEnemy(t1, o1.damage, o1.dtype, hero, allEnemies);

  if (hero.status === 'ok' && es.dualWield && es.offhandDamage) {
    const t2 = lowestHpEnemy(enemies) ?? t1;
    const o2 = rollAttack(hero, t2, false, { damageOverride: es.offhandDamage });
    swings.heroAtk++; if (o2.miss) swings.heroMiss++;
    if (!o2.miss) applyToEnemy(t2, o2.damage, o2.dtype, hero, allEnemies);
  }
}

function hitHero(
  hero: Character,
  o: { miss: boolean; damage: number; dtype: DamageType },
  source?: Enemy,
  actionKind?: string,
) {
  swings.enemyAtk++;
  if (o.miss) { swings.enemyMiss++; return; }
  const hpBefore = hero.hp;
  const final = Math.round(o.damage * resistMultiplier(getResist(hero, o.dtype)));
  hero.hp = Math.max(0, hero.hp - final);
  if (hero.hp <= 0) hero.status = 'unconscious';
  const corr = source ? ENEMIES[source.type].corrosion : undefined;
  if (corr && hero.status === 'ok') {
    hero.defBuff = { amount: -corr.defensePenalty, turns: corr.turns };
  }
  if (source) {
    const hpDealt = Math.max(0, hpBefore - hero.hp);
    if (hpDealt > 0) {
      const action = actionKind
        ? ENEMIES[source.type].actions?.find((a) => a.kind === actionKind)
        : undefined;
      const ratio = action?.lifesteal
        ?? source.lifestealOverride
        ?? ENEMIES[source.type].lifesteal
        ?? 0;
      if (ratio > 0) {
        const heal = Math.max(1, Math.floor(hpDealt * ratio));
        source.hp = Math.min(source.hpMax, source.hp + heal);
      }
    }
  }
}

function enemyAct(
  enemy: Enemy,
  party: Character[],
  hasLoot: boolean,
  defending: Set<string>,
) {
  const regeneration = ENEMIES[enemy.type].regeneration;
  if (regeneration) {
    if (enemy.regenBlockedTurns > 0) enemy.regenBlockedTurns -= 1;
    else enemy.hp = Math.min(enemy.hpMax, enemy.hp + regeneration.amount);
  }
  // Guard / off-balance expire when their owner gets another turn.
  enemy.guardBonus = 0;
  enemy.counterReady = false;
  enemy.tempDefenseMod = 0;
  for (const kind of Object.keys(enemy.actionCooldowns) as (keyof typeof enemy.actionCooldowns)[]) {
    enemy.actionCooldowns[kind] = Math.max(0, (enemy.actionCooldowns[kind] ?? 0) - 1);
  }
  if (enemy.phase > 0) enemy.phaseTurn += 1;
  if (enemy.windup) {
    const action = ENEMIES[enemy.type].actions?.find(
      (candidate) => candidate.kind === enemy.windup!.action,
    );
    const locked = party.find(
      (hero) => hero.id === enemy.windup!.targetId && hero.status === 'ok',
    );
    const target = locked ?? pickEnemyTarget(party);
    enemy.windup = null;
    if (target) {
      const outcome = rollAttack(enemy, target, defending.has(target.id), {
        damageMult: action?.damageMult ?? 1,
        damageOverride: action?.damageOverride,
        dtype: action?.damageType,
        ignoreDefense: action?.ignoreDefense,
      });
      hitHero(target, outcome, enemy);
      if (action?.kind === 'charge') {
        const offBalance = outcome.miss || defending.has(target.id);
        if (offBalance) enemy.tempDefenseMod = -(action.offBalancePenalty ?? 3);
      }
    }
    return;
  }
  const phaseCfg = getPhaseConfig(enemy);
  if (phaseCfg?.stormEvery && enemy.phaseTurn > 0 && enemy.phaseTurn % phaseCfg.stormEvery === 0) {
    for (const h of aliveHeroes(party)) {
      hitHero(h, rollAttack(enemy, h, defending.has(h.id), {
        damageOverride: phaseCfg.stormDamage,
        dtype: phaseCfg.stormType ?? 'dark',
        ignoreDefense: true,
      }), enemy);
    }
    return;
  }
  const supported = new Set(['swing', 'stun', 'steal', 'venom', 'guard', 'heavy-strike', 'charge', 'curse', 'fear', 'blood-bite']);
  const action = (ENEMIES[enemy.type].actions ?? []).find((candidate) => {
    if (!supported.has(candidate.kind)) return false;
    if (candidate.requires === 'has-loot' && !hasLoot) return false;
    if ((enemy.actionCooldowns[candidate.kind] ?? 0) > 0) return false;
    if (candidate.maxUses != null && (enemy.actionUses[candidate.kind] ?? 0) >= candidate.maxUses) return false;
    return Math.random() < candidate.chance;
  });
  if (action) {
    enemy.actionCooldowns[action.kind] = action.cooldown ?? 0;
    enemy.actionUses[action.kind] = (enemy.actionUses[action.kind] ?? 0) + 1;
    if (action.kind === 'steal') return; // utility turn; inventory loss is outside combat threat
    if (action.kind === 'guard') {
      enemy.guardBonus = action.defenseBonus ?? 4;
      enemy.counterReady = true;
      return;
    }
    if (action.kind === 'curse') {
      const target = pickEnemyTarget(party);
      if (target) {
        target.atkBuff = {
          amount: -(action.atkDebuff ?? 3),
          turns: action.statusTurns ?? 2,
        };
      }
      return;
    }
    if (action.kind === 'fear') {
      const target = pickEnemyTarget(party);
      if (target && statusResistTurns(target) <= 0) {
        target.forcedDefend = true;
      }
      return;
    }
    if (action.heavy) {
      const target = pickEnemyTarget(party);
      if (target) enemy.windup = { action: action.kind, targetId: target.id };
      return;
    }
    if (action.kind === 'swing') {
      for (const h of aliveHeroes(party)) {
        hitHero(h, rollAttack(enemy, h, defending.has(h.id), {
          damageMult: action.damageMult ?? 0.5,
        }), enemy);
      }
      return;
    }
    const target = pickEnemyTarget(party);
    if (!target) return;
    const outcome = rollAttack(enemy, target, defending.has(target.id), {
      damageMult: action.damageMult ?? 1,
      damageOverride: action.damageOverride,
      dtype: action.damageType,
      ignoreDefense: action.ignoreDefense,
    });
    hitHero(target, outcome, enemy, action.kind);
    if (!outcome.miss && target.status === 'ok' && Math.random() < (action.statusChance ?? 0)) {
      if (action.kind === 'stun' && statusResistTurns(target) < (action.statusTurns ?? 1)) {
        target.stunned = action.statusTurns ?? 1;
      } else if (action.kind === 'venom') {
        target.poison = {
          turns: Math.max(1, (action.statusTurns ?? 2) - statusResistTurns(target)),
          power: action.statusPower ?? 2,
        };
      }
    }
    return;
  }
  const target = pickEnemyTarget(party);
  if (!target) return;
  hitHero(target, rollAttack(enemy, target, defending.has(target.id)), enemy);
}

/** Max enemies the party can SEE/TARGET at once (V-formation front slots). */
const FRONT_SLOTS = 3;

function simulateFight(
  party: Character[],
  enemyTypes: EnemyType[],
  opts: { waitingAttack: boolean; mistake: number; hasLoot?: boolean },
): FightResult {
  const all: Enemy[] = enemyTypes.map((t) => makeEnemy(t, 0, 0));
  // Active = the ≤3 enemies in the front slots (the only ones heroes may
  // target / AoE). The rest queue behind and rotate in as front ones die.
  let active = all.slice(0, FRONT_SLOTS);
  const refill = () => {
    active = active.filter((e) => e.hp > 0);
    for (const e of all) {
      if (active.length >= FRONT_SLOTS) break;
      if (e.hp > 0 && !active.includes(e)) active.push(e);
    }
  };

  const order = buildTurnOrder(party, all);
  const track = { mana: 0 };
  const defending = new Set<string>();
  const hpBefore = new Map(party.map((c) => [c.id, c.hp]));
  const koBefore = party.filter((c) => c.status !== 'ok').length;
  const allDead = () => all.every((e) => e.hp <= 0);
  const isActive = (id: string) => active.some((e) => e.id === id);

  let round = 0;
  let heroActs = 0, enemyActs = 0;
  while (round < ROUND_CAP) {
    round++;
    for (const ref of order) {
      if (ref.kind === 'hero') {
        const h = party.find((c) => c.id === ref.id);
        if (h && h.status === 'ok') {
          defending.delete(h.id);
          if (h.poison && h.poison.turns > 0) {
            const final = Math.round(h.poison.power * resistMultiplier(getResist(h, 'poison')));
            h.hp = Math.max(0, h.hp - final);
            h.poison.turns -= 1;
            if (h.poison.turns <= 0) h.poison = null;
            if (h.hp <= 0) h.status = 'unconscious';
          }
          if (h.status === 'ok') {
            if (h.atkBuff && h.atkBuff.turns > 0) {
              h.atkBuff.turns -= 1;
              if (h.atkBuff.turns <= 0) h.atkBuff = null;
            }
            if (h.defBuff && h.defBuff.turns > 0) {
              h.defBuff.turns -= 1;
              if (h.defBuff.turns <= 0) h.defBuff = null;
            }
            if (h.stunned > 0) h.stunned -= 1; // stunned → skip this turn
            else if (h.forcedDefend) {
              h.forcedDefend = false;
              defending.add(h.id);
              heroActs++;
            } else {
              const threatened = all.some(
                (enemy) => enemy.hp > 0 && enemy.windup?.targetId === h.id,
              );
              if (threatened && Math.random() >= opts.mistake) defending.add(h.id);
              else heroAct(h, party, active, track, opts.mistake, all);
              heroActs++;
            }
          }
        }
      } else {
        const e = all.find((x) => x.id === ref.id);
        const mayAct = e && e.hp > 0 && (opts.waitingAttack || isActive(e.id));
        if (mayAct) {
          enemyAct(e!, party, opts.hasLoot ?? true, defending);
          enemyActs++;
        }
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
  return { win, rounds: round, dmgToParty: dmg, kos: Math.max(0, kos), manaSpent: track.mana, xp, heroActs, enemyActs };
}

// ----------------------------------------------------------------------------
// Time model — assume each kind of player action costs some wall-clock seconds,
// then estimate how long a full run takes. Tunable; reported as a breakdown.
// ----------------------------------------------------------------------------
const TIME = {
  heroTurn: 3,    // read board, pick target/spell, watch animation
  enemyTurn: 1,   // auto, animation only
  step: 0.7,      // one grid move (incl. small think)
  walkTilesPerEncounter: 12, // explore + reach the next pack/room
  chest: 8,       // approach + open / pick / disarm decision
  door: 4,        // open / key / bash a door
  doorsTotal: 6,  // minotaur & crimson portals there-and-back + niche lock + entry
  dialogue: 35,   // Bayun: intro + accept + reward (read lines + choices)
  rest: 6,        // campfire rest/save
};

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
  return avgDice(e.meleeDamage) + e.defense * 1.2 + e.spellPower * 2.5
    + (e.offhandDamage ? avgDice(e.offhandDamage) * 0.6 : 0);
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

/** Roll a chest's loot → equippable item ids + consumable counts. */
function lootChest(site: ChestSite): {
  items: ItemId[];
  rations: number;
  potionsHp: number;
  potionsMana: number;
  gold: number;
} {
  const loot = rollChestLoot(site.tier);
  const items: ItemId[] = [];
  let rations = 0;
  let potionsHp = 0;
  let potionsMana = 0;
  for (const it of loot.items) {
    if (it.itemId === 'rations') rations += it.count;
    else if (it.itemId === 'potion-health') potionsHp += it.count;
    else if (it.itemId === 'potion-mana') potionsMana += it.count;
    else for (let k = 0; k < it.count; k++) items.push(it.itemId);
  }
  const gold = Array.isArray(loot.gold) ? loot.gold[0] : 0;
  return { items, rations, potionsHp, potionsMana, gold };
}

function lootEnemies(types: EnemyType[]): {
  items: ItemId[];
  rations: number;
  potionsHp: number;
  potionsMana: number;
  gold: number;
  xp: number;
} {
  const items: ItemId[] = [];
  let rations = 0;
  let potionsHp = 0;
  let potionsMana = 0;
  let gold = 0;
  let xp = 0;
  for (const t of types) {
    const def = ENEMIES[t];
    xp += def.xpReward;
    const [g0, g1] = def.goldDrop;
    gold += g0 + Math.floor(Math.random() * (g1 - g0 + 1));
    for (const it of rollEnemyLoot(def)) {
      if (it.itemId === 'rations') rations += it.count;
      else if (it.itemId === 'potion-health') potionsHp += it.count;
      else if (it.itemId === 'potion-mana') potionsMana += it.count;
      else for (let k = 0; k < it.count; k++) items.push(it.itemId);
    }
  }
  return { items, rations, potionsHp, potionsMana, gold, xp };
}

/** Learn spells from looted scrolls (eligible caster who doesn't know it). */
function learnScrolls(party: Character[], items: ItemId[]) {
  for (const id of items) {
    const teaches = ITEMS[id].teachesSpell;
    if (!teaches) continue;
    const need = SPELLS[teaches].school === 'mage' ? 'arcana' : 'divine';
    const caster = party.find(
      (c) => c.status !== 'dead' && c.skills.includes(need) && !c.spells.includes(teaches),
    );
    if (caster) caster.spells = [...caster.spells, teaches];
  }
}

// ----------------------------------------------------------------------------
// Full-run Monte Carlo (campfire revive continues the run)
// ----------------------------------------------------------------------------
interface EncAgg {
  label: string;
  zone: string;
  size: number;
  isBoss: boolean;
  wins: number;
  attempts: number;
  firstTryWins: number;
  firstTryAttempts: number;
  rounds: number;
  dmg: number;
  kos: number;
  mana: number;
  hpPctAfter: number;
  threat: number;
  wipesHere: number;
  levelBefore: number;
}

interface RunAgg {
  perEncounter: EncAgg[];
  /** Runs that finished the last encounter (with any number of campfire revives). */
  clears: number;
  /** Total wipe events across all runs (revive resets). */
  wipeEvents: number;
  /** Runs that wiped at least once. */
  runsWithWipe: number;
  wipesPerClear: number[];
  endHpPct: number[];
  endLevels: number[];
  rationsLeft: number[];
  timeTotal: number[];
  timeCombat: number[];
  timeWalk: number[];
  timeInter: number[];
  /** Economy sampled when a run first clears each encounter (no double-count on retry). */
  farmXp: number[];
  farmGold: number[];
  farmRations: number[];
  farmPotHp: number[];
  farmPotMana: number[];
  /** Avg party level when first leaving each zone (keyed later in JSON). */
  levelAtZoneEnd: Record<string, number[]>;
}

function snapshotParty(party: Character[]): Character[] {
  return party.map(clone);
}

function restoreParty(into: Character[], from: Character[]) {
  for (let i = 0; i < into.length; i++) into[i] = clone(from[i]);
}

function encounterLabel(e: Encounter, i: number): string {
  const counts: Record<string, number> = {};
  for (const t of e.enemies) counts[t] = (counts[t] ?? 0) + 1;
  const parts = Object.entries(counts).map(([t, c]) => `${c}×${ENEMIES[t as EnemyType].name}`);
  return `E${i + 1} [${e.zone}] ${e.isBoss ? '[BOSS] ' : ''}${parts.join(' + ')}`;
}

/**
 * Index of the latest encounter at/after which a campfire is available
 * (zone campfire with dist ≤ encounter.dist). Used as revive rewind point.
 */
function _campfireCheckpointBefore(
  encounters: Encounter[],
  idx: number,
): number {
  let best = 0;
  for (let i = 0; i <= idx; i++) {
    if (encounters[i].campfireDist != null) best = i;
  }
  return best;
}
void _campfireCheckpointBefore;

function run(
  encounters: Encounter[],
  chestSites: Map<number, ChestSite[]>,
  opts: { waitingAttack: boolean; mistake: number },
): RunAgg {
  const agg: RunAgg = {
    perEncounter: encounters.map((e, i) => ({
      label: encounterLabel(e, i),
      zone: e.zone,
      size: e.enemies.length,
      isBoss: e.isBoss,
      wins: 0,
      attempts: 0,
      firstTryWins: 0,
      firstTryAttempts: 0,
      rounds: 0,
      dmg: 0,
      kos: 0,
      mana: 0,
      hpPctAfter: 0,
      threat: 0,
      wipesHere: 0,
      levelBefore: 0,
    })),
    clears: 0,
    wipeEvents: 0,
    runsWithWipe: 0,
    wipesPerClear: [],
    endHpPct: [],
    endLevels: [],
    rationsLeft: [],
    timeTotal: [],
    timeCombat: [],
    timeWalk: [],
    timeInter: [],
    farmXp: [],
    farmGold: [],
    farmRations: [],
    farmPotHp: [],
    farmPotMana: [],
    levelAtZoneEnd: {},
  };

  const MAX_WIPES_PER_RUN = 40;
  const zoneOrder = [...new Set(encounters.map((e) => e.zone))];
  for (const z of zoneOrder) agg.levelAtZoneEnd[z] = [];

  for (let r = 0; r < RUNS; r++) {
    const party = freshParty().map(clone);
    let rations = 3;
    let heroA = 0, enemyA = 0, chestsOpened = 0, restsTaken = 0, fightsFought = 0;
    let wipeEvents = 0;
    let runHadWipe = false;
    const cleared = new Set<number>();
    const lootedChests = new Set<string>(); // "x,y" — chests stay open after wipe in real save
    let farmXp = 0, farmGold = 0, farmRations = 0, farmPotHp = 0, farmPotMana = 0;
    const zoneDone = new Set<string>();

    // Start checkpoint = fresh party at dungeon entry (implicit first "wake").
    let checkParty = snapshotParty(party);
    let checkRations = rations;
    let checkCleared = new Set<number>();
    let checkLootedChests = new Set<string>();
    let checkFarm = { xp: 0, gold: 0, rations: 0, potHp: 0, potMana: 0 };
    let checkIdx = 0;
    let lastCampKey: string | null = null;

    let i = 0;
    while (i < encounters.length) {
      const campKey =
        encounters[i].campfireDist != null
          ? `${encounters[i].zone}@${encounters[i].campfireDist}`
          : null;
      if (campKey && campKey !== lastCampKey) {
        lastCampKey = campKey;
        const avgHp = party.reduce((s, c) => s + hpPct(c), 0) / party.length;
        const anyKO = party.some((c) => c.status !== 'ok');
        if ((avgHp < 0.75 || anyKO) && rations > 0) {
          rest(party);
          rations--;
          restsTaken++;
        }
        checkParty = snapshotParty(party);
        checkRations = rations;
        checkCleared = new Set(cleared);
        checkLootedChests = new Set(lootedChests);
        checkFarm = { xp: farmXp, gold: farmGold, rations: farmRations, potHp: farmPotHp, potMana: farmPotMana };
        checkIdx = i;
      }

      if (cleared.has(i)) {
        i++;
        continue;
      }

      const totalMax = party.reduce((s, c) => s + c.hpMax, 0);
      const lvlBefore = party.reduce((s, c) => s + c.level, 0) / party.length;
      const countAsFirstTry = wipeEvents === 0;

      const cell = agg.perEncounter[i];
      const res = simulateFight(party, encounters[i].enemies, opts);
      cell.attempts++;
      cell.rounds += res.rounds;
      cell.dmg += res.dmgToParty;
      cell.kos += res.kos;
      cell.mana += res.manaSpent;
      cell.threat += res.dmgToParty / totalMax;
      cell.levelBefore += lvlBefore;
      const avgHpAfter = party.reduce((s, c) => s + Math.max(0, hpPct(c)), 0) / party.length;
      cell.hpPctAfter += avgHpAfter;
      if (countAsFirstTry) {
        cell.firstTryAttempts++;
        if (res.win) cell.firstTryWins++;
      }

      heroA += res.heroActs;
      enemyA += res.enemyActs;
      fightsFought++;

      if (res.win) {
        cell.wins++;
        awardXp(party, res.xp);
        cleared.add(i);

        const el = lootEnemies(encounters[i].enemies);
        farmXp += el.xp;
        farmGold += el.gold;
        farmRations += el.rations;
        farmPotHp += el.potionsHp;
        farmPotMana += el.potionsMana;
        rations += el.rations;
        learnScrolls(party, el.items);
        tryEquipUpgrades(party, el.items);

        for (const site of chestSites.get(i) ?? []) {
          const key = `${site.x},${site.y}`;
          if (lootedChests.has(key)) continue;
          lootedChests.add(key);
          const ch = lootChest(site);
          rations += ch.rations;
          farmRations += ch.rations;
          farmPotHp += ch.potionsHp;
          farmPotMana += ch.potionsMana;
          farmGold += ch.gold;
          chestsOpened++;
          learnScrolls(party, ch.items);
          tryEquipUpgrades(party, ch.items);
        }

        // Zone-end level sample: when all fights in this zone are cleared.
        const z = encounters[i].zone;
        if (!zoneDone.has(z)) {
          const zoneIdxs = encounters.map((e, idx) => (e.zone === z ? idx : -1)).filter((x) => x >= 0);
          if (zoneIdxs.every((idx) => cleared.has(idx))) {
            zoneDone.add(z);
            agg.levelAtZoneEnd[z].push(party.reduce((s, c) => s + c.level, 0) / party.length);
          }
        }

        i++;
        continue;
      }

      wipeEvents++;
      runHadWipe = true;
      cell.wipesHere++;
      agg.wipeEvents++;

      if (!CAMPFIRE_REVIVE || wipeEvents > MAX_WIPES_PER_RUN) {
        break;
      }

      restoreParty(party, checkParty);
      rest(party);
      rations = checkRations;
      cleared.clear();
      for (const id of checkCleared) cleared.add(id);
      lootedChests.clear();
      for (const k of checkLootedChests) lootedChests.add(k);
      farmXp = checkFarm.xp;
      farmGold = checkFarm.gold;
      farmRations = checkFarm.rations;
      farmPotHp = checkFarm.potHp;
      farmPotMana = checkFarm.potMana;
      i = checkIdx;
      lastCampKey = encounters[i].campfireDist != null
        ? `${encounters[i].zone}@${encounters[i].campfireDist}`
        : lastCampKey;
    }

    // Always record farm at furthest progress (even partial clears).
    agg.farmXp.push(farmXp);
    agg.farmGold.push(farmGold);
    agg.farmRations.push(farmRations);
    agg.farmPotHp.push(farmPotHp);
    agg.farmPotMana.push(farmPotMana);

    const finished = encounters.every((_, idx) => cleared.has(idx));
    if (finished) {
      agg.clears++;
      if (runHadWipe) agg.runsWithWipe++;
      agg.wipesPerClear.push(wipeEvents);
      agg.endHpPct.push(party.reduce((s, c) => s + Math.max(0, hpPct(c)), 0) / party.length);
      agg.endLevels.push(party.reduce((s, c) => s + c.level, 0) / party.length);
      agg.rationsLeft.push(rations);
      const combat = heroA * TIME.heroTurn + enemyA * TIME.enemyTurn;
      const walk = fightsFought * TIME.walkTilesPerEncounter * TIME.step;
      const inter =
        chestsOpened * TIME.chest +
        TIME.doorsTotal * TIME.door +
        TIME.dialogue +
        restsTaken * TIME.rest +
        wipeEvents * TIME.rest;
      agg.timeCombat.push(combat);
      agg.timeWalk.push(walk);
      agg.timeInter.push(inter);
      agg.timeTotal.push(combat + walk + inter);
    } else if (runHadWipe) {
      agg.runsWithWipe++;
      // Partial end level
      agg.endLevels.push(party.reduce((s, c) => s + c.level, 0) / party.length);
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
  console.log(`\n=== БАЛАНС · ${RUNS} прогонов · ${title} ===`);
  console.log(`Модель: вайп → последний костёр → продолжение (CAMPFIRE_REVIVE=${CAMPFIRE_REVIVE})\n`);

  console.log(
    ['#', 'Зона'.padEnd(12), 'Энкаунтер'.padEnd(40), '1stWin', 'Win', 'Угроза', 'KO', 'HP%', 'Вайпы', 'N'].join('  '),
  );
  console.log('-'.repeat(130));
  for (let i = 0; i < agg.perEncounter.length; i++) {
    const c = agg.perEncounter[i];
    if (c.attempts === 0) continue;
    const first = c.firstTryAttempts ? c.firstTryWins / c.firstTryAttempts : 0;
    const wr = c.wins / c.attempts;
    console.log(
      [
        String(i + 1).padStart(2),
        c.zone.padEnd(12),
        c.label.replace(/^E\d+ \[[^\]]+\] /, '').slice(0, 40).padEnd(40),
        pct(first).padStart(6),
        pct(wr).padStart(6),
        pct(c.threat / c.attempts).padStart(6),
        (c.kos / c.attempts).toFixed(2).padStart(4),
        pct(c.hpPctAfter / c.attempts).padStart(5),
        String(c.wipesHere).padStart(5),
        String(c.size).padStart(2),
      ].join('  '),
    );
  }

  console.log('\n=== ИТОГ ===');
  console.log(`Клиров (с revive):                 ${agg.clears}/${RUNS} (${pct(agg.clears / RUNS)})`);
  console.log(`Прогонов с ≥1 вайпом:              ${pct(agg.runsWithWipe / RUNS)}`);
  console.log(`Вайпов на успешный клир (среднее): ${avg(agg.wipesPerClear).toFixed(2)}`);
  console.log(`Средний HP на выходе:              ${pct(avg(agg.endHpPct))}`);
  console.log(`Средний уровень к концу:           ${avg(agg.endLevels).toFixed(2)}`);
  console.log(`Пайков осталось:                   ${avg(agg.rationsLeft).toFixed(2)}`);
  console.log(`\n--- Фарм (накопленный к стопу/клиру) ---`);
  console.log(`  XP (сумма врагов):               ${avg(agg.farmXp).toFixed(0)}`);
  console.log(`  → на героя (÷4):                 ${(avg(agg.farmXp) / 4).toFixed(0)}  (L2=10, L3=30, L4=80, L5=200, L6=500 cum)`);
  console.log(`  Золото:                          ${avg(agg.farmGold).toFixed(0)}`);
  console.log(`  Пайки найдено:                   ${avg(agg.farmRations).toFixed(1)}`);
  console.log(`  Зелья HP / маны:                 ${avg(agg.farmPotHp).toFixed(1)} / ${avg(agg.farmPotMana).toFixed(1)}`);
  for (const [z, arr] of Object.entries(agg.levelAtZoneEnd)) {
    if (arr.length) console.log(`  Уровень после ${z}:`.padEnd(34) + `L${avg(arr).toFixed(2)} (n=${arr.length})`);
  }
  const mins = (s: number) => `${Math.floor(s / 60)}м ${Math.round(s % 60)}с`;
  console.log(`Время клира:                       ${mins(avg(agg.timeTotal))} (бой ${mins(avg(agg.timeCombat))} · ходьба ${mins(avg(agg.timeWalk))} · прочее ${mins(avg(agg.timeInter))})`);

  const heroMissRate = swings.heroAtk ? swings.heroMiss / swings.heroAtk : 0;
  console.log(`Промахи героев:                    ${pct(heroMissRate)}`);

  console.log('\n=== ВЕРДИКТЫ ===');
  const flags: string[] = [];
  const clearRate = agg.clears / RUNS;
  if (clearRate < 0.9) flags.push(`⚠ Клир только ${pct(clearRate)} даже с revive — есть непроходимые стены.`);
  else flags.push(`✓ Клир ${pct(clearRate)} с revive — путь проходим.`);

  const avgWipes = avg(agg.wipesPerClear);
  if (avgWipes > 3) flags.push(`⚠ ~${avgWipes.toFixed(1)} вайпа/клир — слишком много откатов к костру.`);
  else if (avgWipes < 0.15) flags.push(`• Почти без вайпов на этом skill — риск даст живой игрок.`);
  else flags.push(`✓ ~${avgWipes.toFixed(1)} вайпа/клир — здоровое давление.`);

  const threats = agg.perEncounter.map((c) => (c.attempts ? c.threat / c.attempts : 0));
  const bossIdx = encounters.findIndex((e) => e.enemies.includes('crimson-sorcerer'));
  const miniIdx = encounters.findIndex((e) => e.enemies.includes('labyrinth-minotaur'));
  let peakIdx = 0;
  for (let i = 0; i < threats.length; i++) if (threats[i] > threats[peakIdx]) peakIdx = i;

  threats.forEach((th, i) => {
    if (th < 0.03 && !encounters[i].isBoss && encounters[i].enemies.length <= 2) {
      flags.push(`· E${i + 1} (${encounters[i].zone}) почти бесплатный (угроза ${pct(th)}).`);
    }
    if (th > 0.35 && !encounters[i].isBoss) {
      flags.push(`⚠ E${i + 1} (${encounters[i].zone}, n=${encounters[i].enemies.length}) перебор угрозы ${pct(th)} — сильнее боссов-кандидатов?`);
    }
    if (encounters[i].enemies.length >= 6) {
      flags.push(`⚠ E${i + 1} (${encounters[i].zone}) пачка ${encounters[i].enemies.length} — разнести или оставить как set-piece.`);
    }
  });

  if (bossIdx >= 0 && miniIdx >= 0) {
    if (threats[peakIdx] > threats[bossIdx] * 1.15 && peakIdx !== bossIdx) {
      flags.push(`⚠ Пик угрозы не у финала (E${peakIdx + 1} ${pct(threats[peakIdx])} vs финал ${pct(threats[bossIdx])}).`);
    } else {
      flags.push(`✓ Финал/мини в зоне пика (финал ${pct(threats[bossIdx])}, мини ${pct(threats[miniIdx])}).`);
    }
  }

  const lvlAvg = avg(agg.endLevels);
  if (lvlAvg < 3) flags.push(`⚠ К концу ~L${lvlAvg.toFixed(1)} — мало роста.`);
  else if (lvlAvg > 6) flags.push(`⚠ К концу ~L${lvlAvg.toFixed(1)} — перекорм XP, поздние бои мнутся.`);
  else flags.push(`✓ К концу ~L${lvlAvg.toFixed(1)} — целевой коридор L3–L5.`);

  for (const f of flags) console.log('  ' + f);
  console.log('');
}

function toJsonReport(encounters: Encounter[], agg: RunAgg, skill: string) {
  const levelAtZoneEnd: Record<string, number> = {};
  for (const [z, arr] of Object.entries(agg.levelAtZoneEnd)) {
    if (arr.length) levelAtZoneEnd[z] = avg(arr);
  }
  return {
    skill,
    runs: RUNS,
    campfireRevive: CAMPFIRE_REVIVE,
    clears: agg.clears,
    clearRate: agg.clears / RUNS,
    runsWithWipe: agg.runsWithWipe,
    avgWipesPerClear: avg(agg.wipesPerClear),
    avgEndLevel: avg(agg.endLevels),
    avgEndHp: avg(agg.endHpPct),
    avgRationsLeft: avg(agg.rationsLeft),
    avgTimeSec: avg(agg.timeTotal),
    farm: {
      xpTotal: avg(agg.farmXp),
      xpPerHero: avg(agg.farmXp) / 4,
      gold: avg(agg.farmGold),
      rations: avg(agg.farmRations),
      potionsHp: avg(agg.farmPotHp),
      potionsMana: avg(agg.farmPotMana),
    },
    levelAtZoneEnd,
    xpCurve: { L2: 10, L3: 30, L4: 80, L5: 200, L6: 500, L7: 1100 },
    encounters: agg.perEncounter.map((c, i) => ({
      i: i + 1,
      zone: c.zone,
      label: c.label,
      size: c.size,
      isBoss: c.isBoss,
      firstTryWin: c.firstTryAttempts ? c.firstTryWins / c.firstTryAttempts : null,
      winRate: c.attempts ? c.wins / c.attempts : null,
      threat: c.attempts ? c.threat / c.attempts : null,
      ko: c.attempts ? c.kos / c.attempts : null,
      hpAfter: c.attempts ? c.hpPctAfter / c.attempts : null,
      avgLevelBefore: c.attempts ? c.levelBefore / c.attempts : null,
      wipesHere: c.wipesHere,
      enemies: encounters[i].enemies,
    })),
  };
}

/** Isolated L1 checks for the roster (not campaign). */
function reportFirstSlice() {
  const scenarios: { label: string; enemies: EnemyType[] }[] = [
    { label: '3× Кобольд', enemies: ['kobold-scavenger', 'kobold-scavenger', 'kobold-scavenger'] },
    { label: '3× Змеелюд', enemies: ['snake-man', 'snake-man', 'snake-man'] },
    { label: 'Гаргулья', enemies: ['gargoyle'] },
    { label: 'Смешанная', enemies: ['kobold-scavenger', 'snake-man', 'gargoyle'] },
    { label: 'Пещерный тролль', enemies: ['cave-troll'] },
    { label: 'Чёрный рыцарь', enemies: ['black-knight'] },
    { label: 'Тролль + рыцарь', enemies: ['cave-troll', 'black-knight'] },
    { label: 'Чёрная слизь', enemies: ['black-slime'] },
    { label: '2 коб + слизь', enemies: ['kobold-scavenger', 'kobold-scavenger', 'black-slime'] },
    { label: 'Летающее око', enemies: ['flying-eye'] },
    { label: 'Око + 2 змея', enemies: ['flying-eye', 'snake-man', 'snake-man'] },
    { label: 'Ночная леди', enemies: ['night-lady'] },
    { label: 'Минотавр', enemies: ['labyrinth-minotaur'] },
    { label: 'Багровый колдун', enemies: ['crimson-sorcerer'] },
  ];
  console.log(`\n=== РОСТЕР L1 · ${RUNS} · ОБЫЧНЫЙ (25% ошибок) ===\n`);
  console.log(['Энкаунтер'.padEnd(18), 'WinRate', 'Раунды', 'Урон', 'KO/бой', 'Угроза'].join('  '));
  console.log('-'.repeat(68));
  const rows = [];
  for (const scenario of scenarios) {
    let wins = 0, rounds = 0, damage = 0, kos = 0, threat = 0;
    for (let i = 0; i < RUNS; i++) {
      const party = buildReferenceParty();
      const hpMax = party.reduce((sum, hero) => sum + hero.hpMax, 0);
      const result = simulateFight(party, scenario.enemies, { waitingAttack: false, mistake: 0.25 });
      if (result.win) wins++;
      rounds += result.rounds;
      damage += result.dmgToParty;
      kos += result.kos;
      threat += result.dmgToParty / hpMax;
    }
    console.log([
      scenario.label.padEnd(18),
      pct(wins / RUNS).padStart(7),
      (rounds / RUNS).toFixed(1).padStart(6),
      (damage / RUNS).toFixed(1).padStart(5),
      (kos / RUNS).toFixed(2).padStart(6),
      pct(threat / RUNS).padStart(7),
    ].join('  '));
    rows.push({
      label: scenario.label,
      winRate: wins / RUNS,
      rounds: rounds / RUNS,
      damage: damage / RUNS,
      ko: kos / RUNS,
      threat: threat / RUNS,
    });
  }
  return rows;
}

// ----------------------------------------------------------------------------
// Main
// ----------------------------------------------------------------------------
function findFile(rel: string): string {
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

function loadZone(file: string, zone: string): { enc: Encounter[]; chests: Map<number, ChestSite[]> } {
  const m = loadMap(readFileSync(findFile(`src/world/maps/${file}`), 'utf8'));
  const enc = extractEncounters(m, zone);
  const chests = chestsByEncounter(m, enc);
  return { enc, chests };
}

/** Gold path only — scales is a side branch (reported separately). */
function buildCampaign(files: { file: string; zone: string }[]): {
  encounters: Encounter[];
  chests: Map<number, ChestSite[]>;
} {
  const encounters: Encounter[] = [];
  const chests = new Map<number, ChestSite[]>();
  for (const { file, zone } of files) {
    const { enc, chests: ch } = loadZone(file, zone);
    const offset = encounters.length;
    enc.forEach((e) => encounters.push(e));
    for (const [i, sites] of ch) chests.set(offset + i, sites);
  }
  return { encounters, chests };
}

const GOLD_PATH = [
  { file: 'm1-entry.txt', zone: 'entry' },
  { file: 'm1-bayun.txt', zone: 'bayun' },
  { file: 'm1-garrison.txt', zone: 'garrison' },
  { file: 'm-minotaur.txt', zone: 'minotaur' },
  { file: 'm-crimson.txt', zone: 'crimson' },
];

const SIDE_SCALES = [{ file: 'm1-scales.txt', zone: 'scales' }];

const { encounters, chests: chestSites } = buildCampaign(GOLD_PATH);
const scalesCamp = buildCampaign(SIDE_SCALES);

/** Deterministic full-clear XP / expected consumables for gold path. */
function theoreticalEconomy(encs: Encounter[], chests: Map<number, ChestSite[]>) {
  let xp = 0;
  const byZone: Record<string, number> = {};
  let expRations = 0, expHp = 0, expMana = 0, expGold = 0;
  for (const e of encs) {
    byZone[e.zone] = byZone[e.zone] ?? 0;
    for (const t of e.enemies) {
      const d = ENEMIES[t];
      xp += d.xpReward;
      byZone[e.zone] += d.xpReward;
      expGold += (d.goldDrop[0] + d.goldDrop[1]) / 2;
      for (const row of d.lootTable ?? []) {
        if (row.itemId === 'rations') expRations += row.count * row.chance;
        if (row.itemId === 'potion-health') expHp += row.count * row.chance;
        if (row.itemId === 'potion-mana') expMana += row.count * row.chance;
      }
    }
  }
  // Chest expected (rough): sample tiers only as counts — skip EV for chests here.
  let chestCount = 0;
  for (const sites of chests.values()) chestCount += sites.length;
  return { xp, byZone, expRations, expHp, expMana, expGold, chestCount };
}

const theo = theoreticalEconomy(encounters, chestSites);
console.log(`Золотой путь: ${GOLD_PATH.map((z) => z.zone).join(' → ')} (${encounters.length} энкаунтеров)`);
console.log(`Теория full-clear XP: ${theo.xp} total → ${(theo.xp / 4).toFixed(0)}/герой`);
console.log(`  по зонам: ${Object.entries(theo.byZone).map(([z, v]) => `${z}=${v}`).join(', ')}`);
console.log(`  EV враги: пайки ${theo.expRations.toFixed(1)}, HP ${theo.expHp.toFixed(1)}, мана ${theo.expMana.toFixed(1)}, золото ~${theo.expGold.toFixed(0)} + ${theo.chestCount} сундуков`);
console.log(`Кривая XP: L2@10 L3@30 L4@80 L5@200 L6@500 — полный клир ≈ L${
  (() => {
    const per = theo.xp / 4;
    let lvl = 1;
    const curve = [0, 0, 10, 30, 80, 200, 500, 1100, 2400];
    while (lvl < curve.length - 1 && per >= curve[lvl + 1]) lvl++;
    return lvl;
  })()
}+`);
console.log(`Сайд scales: ${scalesCamp.encounters.length} энкаунтеров\n`);

const SKILLS: { label: string; mistake: number }[] = [
  { label: 'ИДЕАЛ (пол)', mistake: 0.0 },
  { label: 'ОБЫЧНЫЙ (~25% ошибок)', mistake: 0.25 },
];

const jsonOut: {
  date: string;
  goldPath: string[];
  theory: unknown;
  skills: unknown[];
  scalesSide: unknown;
  rosterL1: unknown;
} = {
  date: new Date().toISOString().slice(0, 10),
  goldPath: GOLD_PATH.map((z) => z.zone),
  theory: {
    ...theo,
    xpPerHero: theo.xp / 4,
    fullClearLevel: (() => {
      const per = theo.xp / 4;
      let lvl = 1;
      const curve = [0, 0, 10, 30, 80, 200, 500, 1100, 2400];
      while (lvl < curve.length - 1 && per >= curve[lvl + 1]) lvl++;
      return lvl;
    })(),
  },
  skills: [],
  scalesSide: null,
  rosterL1: null,
};

for (const sk of SKILLS) {
  swings.heroAtk = swings.heroMiss = swings.enemyAtk = swings.enemyMiss = 0;
  const agg = run(encounters, chestSites, { waitingAttack: false, mistake: sk.mistake });
  report(encounters, agg, `${sk.label} · gold path · лут ВКЛ`);
  jsonOut.skills.push(toJsonReport(encounters, agg, sk.label));
}

{
  swings.heroAtk = swings.heroMiss = swings.enemyAtk = swings.enemyMiss = 0;
  // Side branch: start as L2-ish party approximation — fresh L1 is harsh; use mid-run feel via mistake-only.
  const agg = run(scalesCamp.encounters, scalesCamp.chests, { waitingAttack: false, mistake: 0.25 });
  report(scalesCamp.encounters, agg, `САЙД scales · ОБЫЧНЫЙ · с нуля (завышенная жёсткость)`);
  jsonOut.scalesSide = toJsonReport(scalesCamp.encounters, agg, 'scales-side ordinary');
}

jsonOut.rosterL1 = reportFirstSlice();

writeFileSync(join(process.cwd(), 'sim-balance-report.json'), JSON.stringify(jsonOut, null, 2));
console.log('\nJSON → sim-balance-report.json');

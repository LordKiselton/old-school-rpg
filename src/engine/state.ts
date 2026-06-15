import { create } from 'zustand';
import type { GameMap } from '../world/map';
import { hasLineOfSight } from '../world/los';
import type { Character } from '../party/character';
import type { Enemy } from '../world/enemy';
import type { EnemyState } from '../data/enemies';
import { ENEMIES, rollEnemyLoot } from '../data/enemies';
import { makeEnemy } from '../world/enemy';
import type { Prop } from '../world/prop';
import { makeProp } from '../world/prop';
import type { InventoryStack, ItemId, EquipSlot } from '../data/items';
import { ITEMS } from '../data/items';
import { rollChestLoot } from '../data/props';
import { rollSkill, bestRogue, bestBruiser, LOCK_DC, TRAP_DC, TRAP_DAMAGE, FORCE_DC, DOOR_LOCK_DC } from '../data/skills';
import type { QuestProgress } from '../data/quests';
import { QUESTS } from '../data/quests';
import { canEquip, placeEquip, effectiveStats, recomputeMaxes, applyLevelUp, XP_FOR_LEVEL, defaultRow, makeCharacter } from '../party/character';
import type { SpellId } from '../data/spells';
import { SPELLS, rollSpellEffect } from '../data/spells';
import type { ClassId } from '../data/classes';
import { CLASSES } from '../data/classes';
import {
  fireMagicArrowVfx,
  fireFireballVfx,
  fireLightningVfx,
  fireHealVfx,
  enemySlotPos,
  enemyVfxPos,
  heroPortraitPos,
  getSpellProjectileMs,
} from '../data/spell-vfx';
import { projectToView } from './projection';
import { fireMeleeVfxForClass, meleeFlashColor } from '../data/melee-vfx';
import type {
  CombatLogEntry,
  CombatSlot,
  CombatState,
  HeroAction,
  PendingAction,
} from '../combat/types';
import type { VfxEffect } from '../combat/vfx';
import { DEATH_HOLD_MS, vfxDuration, vfxId } from '../combat/vfx';
import type { DamageFx, DamageType } from '../combat/damage';
import { DAMAGE_FX_MS, damageFxId } from '../combat/damage';
import { tileAt } from '../world/map';
import { buildMap, doorTargetFor, type MapId } from '../world/maps';
import {
  buildTurnOrder,
  pickEnemyTarget,
  rollAttack,
} from '../combat/engine';
import { clearSave, loadSave, writeSave } from './save';

export type Scene = 'start' | 'creation' | 'dungeon' | 'combat';
export type Overlay = null | 'inventory' | 'character' | 'spells' | 'quests' | 'settings' | 'map';
export type Facing = 0 | 1 | 2 | 3;

/** Migrate legacy equipment (weapon/shield slots) to the hand-slot model. */
function migrateEquipment(eq: Record<string, ItemId> | undefined): Record<string, ItemId> {
  if (!eq) return {};
  const out: Record<string, ItemId> = {};
  for (const [slot, id] of Object.entries(eq)) {
    if (!id) continue;
    if (slot === 'weapon') out.rightHand = id;
    else if (slot === 'shield') out.leftHand = id;
    else out[slot] = id;
  }
  return out;
}

const FACING_ANGLE: Record<Facing, number> = {
  0: -Math.PI / 2,
  1: 0,
  2: Math.PI / 2,
  3: Math.PI,
};

export function angleForFacing(f: Facing): number {
  return FACING_ANGLE[f];
}

export interface Logical {
  x: number;
  y: number;
  facing: Facing;
}

export interface Visual {
  x: number;
  y: number;
  angle: number;
}

interface Anim {
  from: Visual;
  to: Visual;
  t0: number;
  duration: number;
}

const ACTION_APPLY_MS = 350;
const ACTION_END_MS = 750;

interface GameState {
  scene: Scene;
  party: Character[] | null;
  map: GameMap | null;
  enemies: Enemy[];
  props: Prop[];
  logical: Logical;
  visual: Visual;
  anim: Anim | null;
  visited: Set<number>;
  combat: CombatState | null;
  /** Combat queued to start once the party's move animation finishes — so the
   *  player visibly steps into the room before the fight begins. */
  pendingEngage: { ids: string[]; focusX: number; focusY: number } | null;
  defending: Set<string>;
  lastRestAt: number | null;
  gold: number;
  lastGoldGainAt: number | null;
  lastGoldGainAmount: number;
  inventory: InventoryStack[];
  /** Item ids the player has inspected (hovered) at least once — drives the
   *  "new item" highlight in the inventory. Items not in this set glow. */
  seenItems: Set<ItemId>;
  lastLootAt: number | null;
  lastLootSummary: string | null;
  overlay: Overlay;
  activeHeroIdx: number;
  lastLevelUpAt: number | null;
  lastLevelUpName: string | null;
  lastLevelUpLevel: number;
  /** Always-on hero-damage feedback events (combat hits, traps, hazards). */
  damageFx: DamageFx[];
  pruneDamageFx: (now: number) => void;
  /** Quest progress by quest id. */
  quests: Record<string, QuestProgress>;
  /** Quest pinned to the on-screen tracker (top-left), or null. */
  trackedQuestId: string | null;
  startQuest: (id: string) => void;
  advanceQuest: (id: string, toStageIdx?: number) => void;
  completeQuest: (id: string) => void;
  failQuest: (id: string) => void;
  setTrackedQuest: (id: string | null) => void;
  /** Append-only queue of quest-event toasts (started/completed/failed). A
   *  queue (not a single "last") so several quests firing in one tick — e.g.
   *  the two quests at dungeon start — each get their own toast. */
  questToasts: { id: number; text: string; kind: 'started' | 'completed' | 'failed' }[];
  /** Enemy currently hovered in combat — drives the silhouette highlight. */
  hoveredEnemyId: string | null;
  /** Prop (chest) currently hovered in the dungeon — silhouette highlight. */
  hoveredPropId: string | null;
  /** When non-null, a door prompt modal is open. Movement is blocked. */
  doorPropId: string | null;
  /** Which map is currently loaded — used by door logic to look up
   *  destination links. */
  currentMapId: MapId;

  setScene: (scene: Scene) => void;
  setParty: (party: Character[]) => void;
  setMap: (map: GameMap) => void;
  init: (map: GameMap) => void;
  /** One overworld enemy "turn": aggro on sight, hunters step toward the party,
   *  and combat auto-triggers on interception. `tickWeight` scales pursuit
   *  speed for this action (1 = a full step, 0.5 = a quick turn-in-place). */
  enemyAggroStep: (tickWeight?: number) => void;
  initTestRoom: (map: GameMap) => void;
  loadFromSave: (map: GameMap) => boolean;
  addItems: (stacks: InventoryStack[]) => void;
  setOverlay: (overlay: Overlay) => void;
  setActiveHeroIdx: (idx: number) => void;
  openOverlayForHero: (overlay: Overlay, heroIdx: number) => void;
  openChest: (propId: string) => boolean;
  /** Smash a locked/jammed chest open by force (strongest member, STR check).
   *  Always available so a chest is never permanently lost; an armed trap
   *  still springs. */
  forceChest: (propId: string) => { ok: boolean; text: string };
  /** Chest-interaction modal (locked/trapped chests). */
  chestPromptId: string | null;
  promptChest: (propId: string) => void;
  closeChestPrompt: () => void;
  /** Campfire rest/save modal. */
  campfirePromptId: string | null;
  promptCampfire: (propId: string) => void;
  closeCampfirePrompt: () => void;
  pickLock: (propId: string) => { ok: boolean; text: string };
  disarmTrap: (propId: string) => { ok: boolean; text: string };
  promptDoor: (propId: string) => void;
  closeDoorPrompt: () => void;
  /** Open an unlocked, non-quest door (or traverse a map portal). */
  openDoor: (propId: string) => void;
  /** Open with a key: silver key for normal locked doors, the unique key for
   *  quest doors. Consumes the key. */
  unlockDoor: (propId: string) => { ok: boolean; text: string };
  /** Rogue picks a normal locked door (chance; jams on failure). */
  pickDoorLock: (propId: string) => { ok: boolean; text: string };
  /** Strongest member bashes a normal locked door open (chance, retryable). */
  bashDoor: (propId: string) => { ok: boolean; text: string };
  equipItem: (heroId: string, itemId: ItemId, hand?: 'leftHand' | 'rightHand') => boolean;
  unequipSlot: (heroId: string, slot: EquipSlot) => boolean;
  markItemSeen: (itemId: ItemId) => void;
  setLogical: (next: Logical) => void;
  startAnim: (toX: number, toY: number, toAngle: number, duration: number) => void;
  tickAnim: (now: number) => void;
  restParty: () => boolean;

  startCombat: (enemyIds: string[], faceX: number, faceY: number) => void;
  endCombat: () => void;
  returnToMenu: () => void;
  setHoveredEnemy: (id: string | null) => void;
  setHoveredProp: (id: string | null) => void;
  performHeroAction: (action: HeroAction, targetEnemyId?: string, guardAllyId?: string) => void;
  /** guardianId → protected allyId. The guardian intercepts hits on the ally. */
  guarding: Record<string, string>;
  performHeroSpell: (spellId: SpellId, targetHeroId?: string, targetEnemyId?: string) => void;
  performHeroItem: (itemId: ItemId, targetHeroId: string) => void;
  /** Use a consumable outside combat (heal HP/mana). Returns false if wasted. */
  useConsumable: (itemId: ItemId, heroId: string) => boolean;
  /** Read a spell-scroll to teach its spell to an eligible caster (consumes it). */
  learnSpell: (itemId: ItemId, heroId: string) => { ok: boolean; text: string };
  tickCombat: (now: number) => void;
}

/** Monotonic id for quest toasts so the ToastHost can tell new ones apart. */
let questToastSeq = 0;

/** Engagement radius² (squared euclid) shared with input.ts. ~5 tiles — pulls
 *  nearby standers into the fight (no enemies idling in the combat backdrop)
 *  and raises the danger. */
const ENGAGE_RADIUS_SQ = 25;

/** BFS one step from (sx,sy) toward (tx,ty) over walkable floor tiles, avoiding
 *  `blocked` tiles (other enemies). Returns the next tile to move onto, or null
 *  if unreachable / already adjacent (first step would land on the target). */
function bfsStepToward(
  map: GameMap,
  sx: number,
  sy: number,
  tx: number,
  ty: number,
  blocked: Set<number>,
): { x: number; y: number } | null {
  const key = (x: number, y: number) => y * map.width + x;
  const start = key(sx, sy);
  const goal = key(tx, ty);
  const prev = new Map<number, number>();
  const seen = new Set<number>([start]);
  let queue: [number, number][] = [[sx, sy]];
  let found = false;
  while (queue.length && !found) {
    const next: [number, number][] = [];
    for (const [x, y] of queue) {
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
        const nx = x + dx, ny = y + dy;
        const k = key(nx, ny);
        if (seen.has(k)) continue;
        if (nx === tx && ny === ty) { prev.set(k, key(x, y)); found = true; break; }
        if (tileAt(map, nx, ny) !== 'floor') continue; // walls + doors block
        if (blocked.has(k)) continue;
        seen.add(k);
        prev.set(k, key(x, y));
        next.push([nx, ny]);
      }
      if (found) break;
    }
    queue = next;
  }
  if (!found) return null;
  // Walk back from goal to the first step out of start.
  let cur = goal;
  let step = goal;
  while (prev.get(cur) !== start && prev.has(cur)) {
    step = cur;
    cur = prev.get(cur)!;
  }
  step = prev.get(cur) === start ? cur : step;
  const fx = step % map.width;
  const fy = Math.floor(step / map.width);
  if (fx === tx && fy === ty) return null; // already adjacent — engage, don't step
  return { x: fx, y: fy };
}

export const useGame = create<GameState>((set, get) => {
  function appendLog(entry: CombatLogEntry) {
    const c = get().combat;
    if (!c) return;
    set({ combat: { ...c, log: [...c.log, entry] } });
  }

  function pushVfx(effect: VfxEffect) {
    const c = get().combat;
    if (!c) return;
    set({ combat: { ...c, vfx: [...c.vfx, effect] } });
  }

  function pruneVfx(now: number) {
    const c = get().combat;
    if (!c || c.vfx.length === 0) return;
    const fresh = c.vfx.filter((v) => now - v.t0 < vfxDuration(v));
    if (fresh.length !== c.vfx.length) {
      set({ combat: { ...get().combat!, vfx: fresh } });
    }
  }

  /** When a tracked quest leaves the active set, pin the next active one. */
  function retrackAfter(id: string) {
    if (get().trackedQuestId !== id) return;
    const next = Object.entries(get().quests).find(([, p]) => p.status === 'active')?.[0] ?? null;
    set({ trackedQuestId: next });
  }

  /** A sprung chest trap — damages every conscious hero (with feedback). */
  function springTrap() {
    const { party } = get();
    if (!party) return;
    for (const c of party) {
      if (c.status === 'dead' || c.hp <= 0) continue;
      damageHero(c.id, TRAP_DAMAGE, 'physical');
    }
  }

  /** Open a chest for real: spring an armed trap, roll loot, mark it opened.
   *  Shared by the safe-open path and the brute-force path so the trap can
   *  never be bypassed. Callers gate on locked/jammed/strength beforehand. */
  function revealChest(prop: Prop) {
    if (prop.trapped && !prop.disarmed) springTrap();
    const loot = rollChestLoot(prop.lootTier);
    const goldGain = loot.gold[0];
    set((s) => ({
      props: s.props.map((p) =>
        p.id === prop.id ? { ...p, opened: true, disarmed: true } : p,
      ),
      gold: s.gold + goldGain,
      lastGoldGainAt: goldGain > 0 ? performance.now() : s.lastGoldGainAt,
      lastGoldGainAmount: goldGain > 0 ? goldGain : s.lastGoldGainAmount,
      hoveredPropId: null,
    }));
    get().addItems(loot.items);
    // Quest hook: the trapped chest is the side quest's hidden cache.
    if (prop.trapped) get().completeQuest('hidden-cache');
  }

  /** Pass through an (already-unlocked) door. Every door is a portal to
   *  another location — swap the world and reposition the party. Doors never
   *  open "in place" (no carving a hole in the wall). A door with no configured
   *  destination is a level-design error — we warn and do nothing. */
  function traverseDoor(prop: Prop) {
    const { currentMapId } = get();
    const target = doorTargetFor(currentMapId, prop.x, prop.y);
    if (!target) {
      // eslint-disable-next-line no-console
      console.warn('[door] no destination configured for', currentMapId, prop.x, prop.y);
      set({ doorPropId: null });
      return;
    }
    // Map portal: keep party HP/mana/inventory/gold/equipment/spells/xp — only
    // the world (map, enemies, props, visited) gets swapped.
    const newMap = buildMap(target.mapId);
    const enemies = newMap.enemySpawns.map((s) => makeEnemy(s.type, s.x, s.y));
    const newProps = newMap.propSpawns.map((s) =>
      makeProp(s.type, s.x, s.y, {
        locked: s.locked,
        trapped: s.trapped,
        doorLocked: s.doorLocked,
        questDoor: s.questDoor,
        keyId: s.keyId,
      }),
    );
    const visited = new Set<number>();
    markVisited(visited, newMap, target.exitX, target.exitY);
    set({
      currentMapId: target.mapId,
      map: newMap,
      enemies,
      props: newProps,
      logical: { x: target.exitX, y: target.exitY, facing: target.exitFacing },
      visual: {
        x: target.exitX + 0.5,
        y: target.exitY + 0.5,
        angle: angleForFacing(target.exitFacing),
      },
      anim: null,
      visited,
      combat: null,
      pendingEngage: null,
      defending: new Set(),
      guarding: {},
      doorPropId: null,
    });
  }

  /** Remove one unit of an item from the inventory (for spent keys). */
  function consumeOneItem(itemId: ItemId) {
    set((s) => ({
      inventory: s.inventory
        .map((st) => (st.itemId === itemId ? { ...st, count: st.count - 1 } : st))
        .filter((st) => st.count > 0),
    }));
  }

  function inventoryCount(itemId: ItemId): number {
    return get().inventory.find((st) => st.itemId === itemId)?.count ?? 0;
  }

  function setEnemyState(id: string, state: EnemyState) {
    set((s) => ({
      enemies: s.enemies.map((e) => (e.id === id ? { ...e, state } : e)),
    }));
  }

  /**
   * Single entry point for ALL damage to a hero — combat hits, traps, future
   * hazards. Applies HP/status and emits one unified feedback event
   * (floating number + vignette + portrait flash, in or out of combat).
   */
  function damageHero(heroId: string, dmg: number, dtype: DamageType = 'physical', crit = false) {
    const s = get();
    if (!s.party) return;
    const idx = s.party.findIndex((c) => c.id === heroId);
    const hero = s.party[idx];
    if (!hero || hero.status === 'dead') return;
    // A faith ward soaks damage first; the spillover hits real HP.
    let shield = hero.shield;
    let toHp = dmg;
    if (shield > 0) {
      const absorbed = Math.min(shield, toHp);
      shield -= absorbed;
      toHp -= absorbed;
      if (absorbed > 0) {
        appendLog({ kind: 'info', text: `Щит ${hero.name} поглощает ${absorbed}.` });
      }
    }
    const hp = Math.max(0, hero.hp - toHp);
    const ko = hp <= 0 && hero.hp > 0;
    const party = s.party.map((c, i) =>
      i === idx ? { ...c, hp, shield, status: hp <= 0 ? ('unconscious' as const) : c.status } : c,
    );
    const fx: DamageFx = {
      id: damageFxId(),
      partyIdx: idx,
      name: hero.name,
      amount: toHp,
      dtype,
      crit,
      severity: Math.max(0, Math.min(1, toHp / Math.max(1, hero.hpMax))),
      ko,
      t0: performance.now(),
    };
    set({ party, damageFx: [...s.damageFx, fx] });
    if (ko) appendLog({ kind: 'death', text: `${hero.name} без сознания.` });
  }


  /**
   * Award XP equally to alive heroes (status === 'ok'). Mutates each
   * affected hero's xp; if any hero crosses an XP threshold, promotes
   * them to the next level via applyLevelUp(). Latest level-up info is
   * surfaced via lastLevelUpAt/Name/Level for HUD/toasts.
   */
  function awardPartyXp(amount: number): { totalXp: number; promotions: { name: string; level: number }[] } {
    const promotions: { name: string; level: number }[] = [];
    let totalXp = 0;
    set((s) => {
      if (!s.party || amount <= 0) return s;
      const aliveIdx = s.party
        .map((c, i) => (c.status === 'ok' ? i : -1))
        .filter((i) => i >= 0);
      if (aliveIdx.length === 0) return s;
      // Fair distribution: floor split, remainder awarded to the first
      // N heroes so the sum stays exactly `amount`.
      const each = Math.floor(amount / aliveIdx.length);
      const remainder = amount - each * aliveIdx.length;
      totalXp = amount;
      const bonusForIdx = new Set(aliveIdx.slice(0, remainder));
      const next = s.party.map((c, i) => {
        if (c.status !== 'ok') return c;
        const gain = each + (bonusForIdx.has(i) ? 1 : 0);
        let updated: typeof c = { ...c, xp: c.xp + gain };
        while (
          updated.level < XP_FOR_LEVEL.length - 1 &&
          updated.xp >= XP_FOR_LEVEL[updated.level + 1]
        ) {
          updated = applyLevelUp(updated);
          promotions.push({ name: updated.name, level: updated.level });
        }
        return updated;
      });
      const lastPromo = promotions[promotions.length - 1] ?? null;
      return {
        ...s,
        party: next,
        lastLevelUpAt: lastPromo ? performance.now() : s.lastLevelUpAt,
        lastLevelUpName: lastPromo?.name ?? s.lastLevelUpName,
        lastLevelUpLevel: lastPromo?.level ?? s.lastLevelUpLevel,
      };
    });
    return { totalXp, promotions };
  }

  function applyDamageToEnemy(enemyId: string, dmg: number) {
    let killedEnemy: Enemy | null = null;
    set((s) => ({
      enemies: s.enemies.map((e) => {
        if (e.id !== enemyId) return e;
        const hp = Math.max(0, e.hp - dmg);
        const dying = hp <= 0 && e.diedAt == null;
        const state: EnemyState = 'hit';
        if (dying) killedEnemy = e;
        return {
          ...e,
          hp,
          state,
          diedAt: dying && e.diedAt == null ? performance.now() : e.diedAt,
        };
      }),
    }));
    if (killedEnemy) {
      const def = ENEMIES[(killedEnemy as Enemy).type];
      const [min, max] = def.goldDrop;
      const goldDrop = Math.floor(Math.random() * (max - min + 1)) + min;
      const itemDrops = rollEnemyLoot(def);
      set((s) => {
        const next: Partial<typeof s> = {
          gold: s.gold + goldDrop,
          lastGoldGainAt: performance.now(),
          lastGoldGainAmount: goldDrop,
        };
        if (s.combat) {
          const lootItems = [...s.combat.loot.items];
          for (const drop of itemDrops) {
            const idx = lootItems.findIndex((i) => i.itemId === drop.itemId);
            if (idx >= 0) {
              lootItems[idx] = { ...lootItems[idx], count: lootItems[idx].count + drop.count };
            } else {
              lootItems.push({ ...drop });
            }
          }
          next.combat = {
            ...s.combat,
            loot: {
              ...s.combat.loot,
              gold: s.combat.loot.gold + goldDrop,
              items: lootItems,
            },
          };
        }
        return next;
      });
      if (itemDrops.length > 0) {
        get().addItems(itemDrops);
      }
      // XP: distribute reward among alive heroes; record promotions on the
      // combat haul so the victory modal can announce them.
      const xpResult = awardPartyXp(def.xpReward);
      if (xpResult.totalXp > 0) {
        set((s) => {
          if (!s.combat) return s;
          return {
            combat: {
              ...s.combat,
              loot: {
                ...s.combat.loot,
                xp: s.combat.loot.xp + xpResult.totalXp,
                promotions: [...s.combat.loot.promotions, ...xpResult.promotions],
              },
            },
          };
        });
      }
      const itemsSummary = itemDrops
        .map((d) => `${ITEMS[d.itemId].name}${d.count > 1 ? ` ×${d.count}` : ''}`)
        .join(', ');
      const tail = itemsSummary ? `, ${itemsSummary}` : '';
      const xpTag = def.xpReward > 0 ? ` (+${def.xpReward} XP)` : '';
      appendLog({
        kind: 'info',
        text: `${def.name} повержен. +${goldDrop} золота${tail}.${xpTag}`,
      });
      for (const promo of xpResult.promotions) {
        appendLog({
          kind: 'info',
          text: `${promo.name} получает уровень ${promo.level}!`,
        });
      }
      // Quest hook: the Iron Golem is the main quest's boss.
      if ((killedEnemy as Enemy).type === 'golem') {
        get().completeQuest('iron-heart');
      }
    }
  }

  function checkEndConditions(): 'victory' | 'wipe' | null {
    const s = get();
    if (!s.combat || !s.party) return null;
    const aliveEnemies = s.enemies.filter(
      (e) => s.combat!.enemyIds.includes(e.id) && e.hp > 0,
    );
    if (aliveEnemies.length === 0) return 'victory';
    const aliveParty = s.party.filter((c) => c.status === 'ok');
    if (aliveParty.length === 0) return 'wipe';
    return null;
  }

  function advanceTurn() {
    const s = get();
    if (!s.combat) return;
    const order = s.combat.turnOrder;
    let nextIdx = s.combat.activeIdx + 1;
    let nextRound = s.combat.round;

    for (let safety = 0; safety < order.length * 4; safety++) {
      if (nextIdx >= order.length) {
        nextIdx = 0;
        nextRound += 1;
        appendLog({ kind: 'round', text: `— Раунд ${nextRound} —` });
      }
      const ref = order[nextIdx];
      const alive = isCombatantAlive(ref);
      if (alive) break;
      nextIdx += 1;
    }

    set({
      combat: {
        ...get().combat!,
        activeIdx: nextIdx,
        round: nextRound,
        awaitingHero: false,
      },
      defending: clearDefendingForActor(get().defending, get().combat!.turnOrder[nextIdx]),
      guarding: clearGuardingForActor(get().guarding, get().combat!.turnOrder[nextIdx]),
    });

    const ended = checkEndConditions();
    if (ended) {
      set({ combat: { ...get().combat!, ended } });
      if (ended === 'victory') {
        appendLog({ kind: 'death', text: 'Победа.' });
      } else {
        appendLog({ kind: 'death', text: 'Партия пала.' });
      }
      return;
    }

    activateCurrentTurn();
  }

  function activateCurrentTurn() {
    const s = get();
    if (!s.combat || s.combat.ended) return;
    const ref = s.combat.turnOrder[s.combat.activeIdx];
    if (!ref) return;
    if (!isCombatantAlive(ref)) {
      advanceTurn();
      return;
    }
    if (ref.kind === 'hero') {
      const hero = s.party?.find((c) => c.id === ref.id);
      if (hero && hero.stunned > 0) {
        appendLog({ kind: 'info', text: `${hero.name} оглушён и пропускает ход.` });
        set({ party: s.party!.map((c) => (c.id === hero.id ? { ...c, stunned: c.stunned - 1 } : c)) });
        advanceTurn();
        return;
      }
      // Tick down a timed attack buff (blessing) at the start of the hero's turn.
      if (hero && hero.atkBuff && hero.atkBuff.turns > 0) {
        const remaining = hero.atkBuff.turns - 1;
        set({
          party: s.party!.map((c) =>
            c.id === hero.id
              ? { ...c, atkBuff: remaining > 0 ? { amount: c.atkBuff!.amount, turns: remaining } : null }
              : c,
          ),
        });
      }
      set({ combat: { ...get().combat!, awaitingHero: true } });
    } else {
      startEnemyTurn(performance.now());
    }
  }

  function isCombatantAlive(ref: { kind: 'hero' | 'enemy'; id: string }): boolean {
    const s = get();
    if (ref.kind === 'hero') {
      const c = s.party?.find((p) => p.id === ref.id);
      return !!c && c.status === 'ok';
    }
    const e = s.enemies.find((x) => x.id === ref.id);
    if (!e || e.hp <= 0) return false;
    // Waiting enemies (not in any active slot) skip their turn until promoted.
    const slots = s.combat?.frontSlots;
    if (!slots) return true;
    return slots.some((slot) => slot.enemyId === ref.id);
  }

  function clearDefendingForActor(
    defending: Set<string>,
    actor: { kind: 'hero' | 'enemy'; id: string } | undefined,
  ) {
    if (!actor || actor.kind !== 'hero') return defending;
    if (!defending.has(actor.id)) return defending;
    const next = new Set(defending);
    next.delete(actor.id);
    return next;
  }

  /** A guardian's cover lapses when their next turn comes around. */
  function clearGuardingForActor(
    guarding: Record<string, string>,
    actor: { kind: 'hero' | 'enemy'; id: string } | undefined,
  ) {
    if (!actor || actor.kind !== 'hero' || !(actor.id in guarding)) return guarding;
    const next = { ...guarding };
    delete next[actor.id];
    return next;
  }

  function startEnemyTurn(now: number) {
    const s = get();
    if (!s.combat || !s.party) return;
    const ref = s.combat.turnOrder[s.combat.activeIdx];
    if (ref.kind !== 'enemy') return;
    const enemy = s.enemies.find((e) => e.id === ref.id);
    if (!enemy || enemy.hp <= 0) {
      advanceTurn();
      return;
    }
    // Only front-slot (visible, targetable) enemies act. Reinforcements wait
    // in the queue and attack only once they step into a slot — the player
    // never takes hits from an enemy they can't see/target.
    const slotted = s.combat.frontSlots.some((sl) => sl.enemyId === enemy.id);
    if (!slotted) {
      advanceTurn();
      return;
    }
    // Poison ticks at the start of the enemy's turn (DoT from venom spells).
    if (enemy.poison && enemy.poison.turns > 0) {
      const dmg = enemy.poison.power;
      const remaining = enemy.poison.turns - 1;
      set({
        enemies: get().enemies.map((e) =>
          e.id === enemy.id ? { ...e, poison: remaining > 0 ? { turns: remaining, power: e.poison!.power } : null } : e,
        ),
      });
      appendLog({ kind: 'damage', text: `${ENEMIES[enemy.type].name} страдает от яда: ${dmg}.` });
      pushVfx({ kind: 'number', id: vfxId(), text: `−${dmg}`, tone: 'dmg', target: { kind: 'enemy', enemyId: enemy.id }, t0: now });
      applyDamageToEnemy(enemy.id, dmg);
      const after = get().enemies.find((e) => e.id === enemy.id);
      if (!after || after.hp <= 0) {
        advanceTurn();
        return;
      }
    }
    // Stunned enemies skip their turn (mage frost/holy control).
    if (enemy.stunned > 0) {
      appendLog({ kind: 'info', text: `${ENEMIES[enemy.type].name} оглушён и пропускает ход.` });
      set({ enemies: get().enemies.map((e) => (e.id === enemy.id ? { ...e, stunned: e.stunned - 1 } : e)) });
      advanceTurn();
      return;
    }
    const target = pickEnemyTarget(s.party);
    if (!target) {
      advanceTurn();
      return;
    }
    // The golem mixes in two special attacks: a sweeping blow that hits the
    // whole party, and a stunning strike that may skip a hero's turn.
    let attackKind: 'normal' | 'swing' | 'stun' = 'normal';
    if (enemy.type === 'golem') {
      const r = Math.random();
      if (r < 0.35) attackKind = 'swing';
      else if (r < 0.5) attackKind = 'stun';
    }
    setEnemyState(enemy.id, 'attack');
    const pending: PendingAction = {
      actor: { kind: 'enemy', id: enemy.id },
      target: attackKind === 'swing' ? null : { kind: 'hero', id: target.id },
      action: 'attack',
      attackKind,
      startedAt: now,
      applyAt: now + ACTION_APPLY_MS,
      endAt: now + ACTION_END_MS,
      resolved: false,
    };
    set({ combat: { ...s.combat, pending, awaitingHero: false } });
  }

  /** Heal a hero by N HP (capped at hpMax). Wakes 'unconscious' to 'ok'
   *  if the heal is enough to bring them back above 0. */
  function applyHealToHero(heroId: string, amount: number) {
    set((s) => {
      if (!s.party) return s;
      const party = s.party.map((c) => {
        if (c.id !== heroId) return c;
        if (c.status === 'dead') return c; // dead requires temple
        const newHp = Math.min(c.hpMax, c.hp + amount);
        const newStatus = newHp > 0 && c.status === 'unconscious' ? 'ok' as const : c.status;
        return { ...c, hp: newHp, status: newStatus };
      });
      return { party };
    });
  }

  /** Fire particle VFX for a spell. Resolves screen positions from combat
   *  slots (enemies) or hero portraits (allies). */
  /** Screen position for combat VFX on an enemy, from its real projection so
   *  effects land on the sprite even when slot indices shift (a wall-filtered
   *  flank renumbers the slots). Falls back to the slot-index layout. */
  function enemyVfxScreenPos(enemyId: string) {
    const s = get();
    const e = s.enemies.find((x) => x.id === enemyId);
    if (e) {
      const proj = projectToView(e.x, e.y, s.visual.x, s.visual.y, s.visual.angle);
      if (proj) return enemyVfxPos(proj.fracX);
    }
    const idx = s.combat?.frontSlots.findIndex((sl) => sl.enemyId === enemyId) ?? -1;
    return enemySlotPos(idx >= 0 ? idx : 0);
  }

  function fireSpellParticles(
    spellId: SpellId,
    targets: { kind: 'hero' | 'enemy'; id: string }[],
    casterId?: string,
  ) {
    const enemyPositions = targets
      .filter((t) => t.kind === 'enemy')
      .map((t) => enemyVfxScreenPos(t.id));
    const heroPositions = targets
      .filter((t) => t.kind === 'hero')
      .map((t) => heroPortraitPos(t.id));

    // Projectiles launch from beneath the caster's portrait (so the trail
    // rises out from under the party HUD instead of flying over it).
    const origin = casterId
      ? { x: heroPortraitPos(casterId).x, y: window.innerHeight - 18 }
      : undefined;

    const def = SPELLS[spellId];
    switch (def?.vfx) {
      case 'arrow':
        for (const pos of enemyPositions) fireMagicArrowVfx(pos, origin);
        break;
      case 'fireball':
        if (enemyPositions.length > 0) fireFireballVfx(enemyPositions, origin);
        break;
      case 'lightning':
        for (const pos of enemyPositions) fireLightningVfx(pos);
        break;
      case 'heal':
        for (const pos of heroPositions) fireHealVfx(pos);
        break;
    }
  }

  /** World-flash colour for a spell's impact light, keyed by VFX family. */
  const SPELL_FLASH: Record<string, { r: number; g: number; b: number; radius: number }> = {
    arrow:     { r: 180, g: 80,  b: 255, radius: 4.0 },
    fireball:  { r: 255, g: 110, b: 20,  radius: 6.5 },
    lightning: { r: 140, g: 210, b: 255, radius: 5.0 },
    heal:      { r: 150, g: 230, b: 130, radius: 4.5 },
  };

  /** Apply a spell cast — damage (+ stun/poison riders), heal, AoE heal,
   *  shield, attack buff, revive. Mana was already deducted in performHeroSpell. */
  function resolveSpellCast(caster: Character, p: PendingAction) {
    const s = get();
    if (!s.combat || !s.party || !p.spellId) return;
    const def = SPELLS[p.spellId as SpellId];
    if (!def) return;
    const now = performance.now();
    const refs: PendingAction['targets'] = p.targets ?? (p.target ? [p.target] : []);

    const castStat = CLASSES[caster.classId].castStat;
    const casterPower = caster.attributes[castStat] + effectiveStats(caster).spellPower;

    appendLog({ kind: 'spell', text: `${caster.name} → ${def.name}.` });

    const enemyTargets = () =>
      refs
        .filter((r) => r.kind === 'enemy')
        .map((r) => s.enemies.find((e) => e.id === r.id))
        .filter((e): e is Enemy => !!e && e.hp > 0);
    const heroTargets = (includeDowned: boolean) =>
      refs
        .filter((r) => r.kind === 'hero')
        .map((r) => s.party!.find((c) => c.id === r.id))
        .filter((c): c is Character => !!c && (includeDowned || c.status === 'ok'));
    const heroIdx = (id: string) => s.party!.findIndex((c) => c.id === id);
    const flash = SPELL_FLASH[def.vfx] ?? SPELL_FLASH.arrow;

    switch (def.effect) {
      case 'damage': {
        for (const e of enemyTargets()) {
          const result = rollSpellEffect(def, casterPower);
          const critTag = result.crit ? ' КРИТ!' : '';
          appendLog({ kind: result.crit ? 'crit' : 'damage', text: `  → ${ENEMIES[e.type].name}: ${result.amount}.${critTag}` });
          pushVfx({ kind: 'number', id: vfxId(), text: result.crit ? `−${result.amount} КРИТ!` : `−${result.amount}`, tone: result.crit ? 'crit' : 'dmg', target: { kind: 'enemy', enemyId: e.id }, t0: now });
          pushVfx({ kind: 'shake', id: vfxId(), magnitude: result.crit ? 0.6 : 0.4, t0: now });
          pushVfx({ kind: 'world-flash', id: vfxId(), x: e.x + 0.5, y: e.y + 0.5, r: flash.r, g: flash.g, b: flash.b, radius: flash.radius, strength: 1.3, t0: now });
          applyDamageToEnemy(e.id, result.amount);
          // Status rider (frost stun / venom) — only on a target still alive.
          const after = get().enemies.find((x) => x.id === e.id);
          if (def.rider && after && after.hp > 0 && Math.random() < def.rider.chance) {
            if (def.rider.status === 'stun') {
              set({ enemies: get().enemies.map((x) => (x.id === e.id ? { ...x, stunned: Math.max(x.stunned, def.rider!.turns) } : x)) });
              appendLog({ kind: 'info', text: `  ${ENEMIES[e.type].name} оглушён.` });
            } else {
              set({ enemies: get().enemies.map((x) => (x.id === e.id ? { ...x, poison: { turns: def.rider!.turns, power: def.rider!.power ?? 2 } } : x)) });
              appendLog({ kind: 'info', text: `  ${ENEMIES[e.type].name} отравлен.` });
            }
          }
        }
        break;
      }
      case 'heal':
      case 'heal-all': {
        for (const c of heroTargets(false)) {
          const result = rollSpellEffect(def, casterPower);
          appendLog({ kind: 'heal', text: `  → ${c.name}: +${result.amount} HP.` });
          pushVfx({ kind: 'number', id: vfxId(), text: `+${result.amount}`, tone: 'dmg', target: { kind: 'hero', partyIdx: heroIdx(c.id) }, t0: now });
          applyHealToHero(c.id, result.amount);
        }
        break;
      }
      case 'shield': {
        for (const c of heroTargets(false)) {
          const result = rollSpellEffect(def, casterPower);
          set({ party: get().party!.map((x) => (x.id === c.id ? { ...x, shield: Math.max(x.shield, result.amount) } : x)) });
          appendLog({ kind: 'info', text: `  → ${c.name}: щит ${result.amount}.` });
          pushVfx({ kind: 'number', id: vfxId(), text: `⛨${result.amount}`, tone: 'dmg', target: { kind: 'hero', partyIdx: heroIdx(c.id) }, t0: now });
        }
        break;
      }
      case 'buff-attack': {
        const amount = def.buffAttack ?? 0;
        const turns = def.duration ?? 3;
        for (const c of heroTargets(false)) {
          set({ party: get().party!.map((x) => (x.id === c.id ? { ...x, atkBuff: { amount, turns } } : x)) });
          pushVfx({ kind: 'number', id: vfxId(), text: `+${amount} атк`, tone: 'dmg', target: { kind: 'hero', partyIdx: heroIdx(c.id) }, t0: now });
        }
        appendLog({ kind: 'info', text: `  Партия благословлена (+${amount} к атаке, ${turns} р.).` });
        break;
      }
      case 'revive': {
        for (const c of heroTargets(true)) {
          if (c.status === 'ok') continue; // already up
          const result = rollSpellEffect(def, casterPower);
          const hp = Math.min(c.hpMax, Math.max(1, result.amount));
          set({ party: get().party!.map((x) => (x.id === c.id ? { ...x, status: 'ok' as const, hp, stunned: 0 } : x)) });
          appendLog({ kind: 'heal', text: `  ${c.name} возвращается в строй (+${hp} HP).` });
          pushVfx({ kind: 'number', id: vfxId(), text: `+${hp}`, tone: 'dmg', target: { kind: 'hero', partyIdx: heroIdx(c.id) }, t0: now });
        }
        break;
      }
    }
  }

  /** Golem special attacks: a sweeping blow that hits the whole party, and a
   *  stunning strike that can make a hero skip their next turn. */
  function resolveEnemySpecial(enemy: Enemy, p: PendingAction) {
    const s = get();
    if (!s.party) return;
    const now = performance.now();
    pushVfx({ kind: 'shake', id: vfxId(), magnitude: 1.1, t0: now });

    if (p.attackKind === 'swing') {
      appendLog({ kind: 'crit', text: `${ENEMIES[enemy.type].name}: РАЗМАХ — удар по всей партии!` });
      for (const hero of s.party.filter((c) => c.status === 'ok')) {
        const o = rollAttack(enemy, hero, s.defending.has(hero.id), { damageMult: 0.5 });
        if (!o.miss) damageHero(hero.id, o.damage, 'physical', o.crit);
      }
      return;
    }

    // Stun blow — heavy single-target hit with a chance to stun.
    const target = s.party.find((c) => c.id === p.target?.id && c.status === 'ok') ?? pickEnemyTarget(s.party);
    if (!target) return;
    appendLog({ kind: 'crit', text: `${ENEMIES[enemy.type].name}: ОГЛУШАЮЩИЙ УДАР!` });
    const o = rollAttack(enemy, target, s.defending.has(target.id), { damageMult: 1.0 });
    if (o.miss) {
      appendLog({ kind: 'miss', text: `${ENEMIES[enemy.type].name} → ${target.name}: промах.` });
      return;
    }
    damageHero(target.id, o.damage, 'physical', o.crit);
    if (Math.random() < 0.3) {
      const cur = get().party?.find((c) => c.id === target.id);
      if (cur && cur.status === 'ok') {
        set({ party: get().party!.map((c) => (c.id === target.id ? { ...c, stunned: 1 } : c)) });
        appendLog({ kind: 'info', text: `${target.name} оглушён!` });
        const idx = get().party!.findIndex((c) => c.id === target.id);
        pushVfx({ kind: 'number', id: vfxId(), text: 'ОГЛУШЁН', tone: 'miss', target: { kind: 'hero', partyIdx: idx }, t0: performance.now() });
      }
    }
  }

  function resolvePending() {
    const s = get();
    if (!s.combat || !s.combat.pending || !s.party) return;
    const p = s.combat.pending;
    const actor =
      p.actor.kind === 'hero'
        ? s.party.find((c) => c.id === p.actor.id)
        : s.enemies.find((e) => e.id === p.actor.id);
    if (!actor) {
      set({ combat: { ...s.combat, pending: { ...p, resolved: true } } });
      return;
    }

    // Item use is resolved immediately in performHeroItem; skip here.
    if (p.action === 'use-item') {
      set({ combat: { ...s.combat, pending: { ...p, resolved: true } } });
      return;
    }

    // Spell cast — branched separately because formulas / multi-target /
    // healing all differ from the basic attack path.
    if (p.action === 'cast' && p.spellId && p.actor.kind === 'hero') {
      const heroActor = actor as Character;
      resolveSpellCast(heroActor, p);
      set({ combat: { ...get().combat!, pending: { ...p, resolved: true } } });
      return;
    }

    // Enemy special attacks (golem swing / stun) — multi-target / status, so
    // they branch off the single-target path.
    if (p.actor.kind === 'enemy' && (p.attackKind === 'swing' || p.attackKind === 'stun')) {
      resolveEnemySpecial(actor as Enemy, p);
      set({ combat: { ...get().combat!, pending: { ...p, resolved: true } } });
      return;
    }

    let target = p.target
      ? p.target.kind === 'hero'
        ? s.party.find((c) => c.id === p.target!.id)
        : s.enemies.find((e) => e.id === p.target!.id)
      : null;
    if (!target) {
      set({ combat: { ...s.combat, pending: { ...p, resolved: true } } });
      return;
    }

    // Cover: if the targeted hero is guarded by a living ally, that guardian
    // intercepts the blow (and takes it with their braced ×2 defence).
    let heroTargetId = p.target?.kind === 'hero' ? p.target.id : '';
    if (p.target?.kind === 'hero') {
      const guard = Object.entries(s.guarding).find(
        ([gid, pid]) => pid === p.target!.id && gid !== p.target!.id,
      );
      if (guard) {
        const guardian = s.party.find((c) => c.id === guard[0] && c.status === 'ok');
        if (guardian) {
          target = guardian;
          heroTargetId = guardian.id;
          appendLog({ kind: 'info', text: `${guardian.name} принимает удар на себя.` });
        }
      }
    }

    const targetDefending = p.target?.kind === 'hero' && s.defending.has(heroTargetId);
    const outcome = rollAttack(actor, target, !!targetDefending);
    // A blessed hero hits harder — add the flat attack buff to a landed blow.
    if (!outcome.miss && 'attributes' in actor && (actor as Character).atkBuff) {
      outcome.damage += (actor as Character).atkBuff!.amount;
    }

    const actorName = nameOf(actor);
    const targetName = nameOf(target);

    const targetIsHero = p.target?.kind === 'hero';
    const targetIsEnemy = p.target?.kind === 'enemy';
    const partyIdx = targetIsHero
      ? s.party.findIndex((c) => c.id === heroTargetId)
      : -1;

    const now = performance.now();

    if (outcome.miss) {
      appendLog({ kind: 'miss', text: `${actorName} → ${targetName}: промах.` });
      pushVfx({
        kind: 'number',
        id: vfxId(),
        text: 'мимо',
        tone: 'miss',
        target: targetIsHero ? { kind: 'hero', partyIdx } : { kind: 'enemy', enemyId: p.target!.id },
        t0: now,
      });
    } else {
      const critTag = outcome.crit ? ' КРИТ!' : '';
      appendLog({
        kind: outcome.crit ? 'crit' : 'damage',
        text: `${actorName} → ${targetName}: ${outcome.damage}.${critTag}`,
      });
      // Enemy hits show a number over the enemy (combat channel); hero hits
      // go through damageHero, which emits the unified hero-damage feedback.
      if (targetIsEnemy) {
        pushVfx({
          kind: 'number',
          id: vfxId(),
          text: outcome.crit ? `−${outcome.damage} КРИТ!` : `−${outcome.damage}`,
          tone: outcome.crit ? 'crit' : 'dmg',
          target: { kind: 'enemy', enemyId: p.target!.id },
          t0: now,
        });
      }

      const shakeMag = outcome.crit ? 1.0 : 0.5;
      pushVfx({ kind: 'shake', id: vfxId(), magnitude: targetIsHero ? shakeMag : shakeMag * 0.6, t0: now });

      if (targetIsEnemy) {
        applyDamageToEnemy(p.target!.id, outcome.damage);
        // Class-specific melee particle slash on a successful hero hit
        if (p.actor.kind === 'hero' && 'attributes' in actor) {
          fireMeleeVfxForClass(actor.classId, enemyVfxScreenPos(p.target!.id));
          // Caster melees emit a faint light flash (echo of their spells).
          const flash = meleeFlashColor(actor.classId);
          const tEnemy = get().enemies.find((e) => e.id === p.target!.id);
          if (flash && tEnemy) {
            pushVfx({
              kind: 'world-flash',
              id: vfxId(),
              x: tEnemy.x + 0.5,
              y: tEnemy.y + 0.5,
              r: flash.r, g: flash.g, b: flash.b,
              radius: flash.radius,
              strength: 0.45,
              t0: now,
            });
          }
        }
      } else if (targetIsHero) {
        damageHero(heroTargetId, outcome.damage, 'physical', outcome.crit);
      }

      // Crit micro-pause: extend the pending action so the impact lingers
      if (outcome.crit) {
        const cur = get().combat;
        if (cur && cur.pending && cur.pending.startedAt === p.startedAt) {
          set({ combat: { ...cur, pending: { ...cur.pending, endAt: cur.pending.endAt + 220 } } });
        }
      }
    }

    // Off-hand swing — rogue dual-wield delivers a second, weaker attack on
    // the same enemy (main full damage, off-hand ~60%).
    if (p.actor.kind === 'hero' && targetIsEnemy && 'attributes' in actor) {
      const heroStats = effectiveStats(actor as Character);
      const stillThere = get().enemies.find((e) => e.id === p.target!.id);
      if (heroStats.dualWield && heroStats.offhandAttack != null && stillThere && stillThere.hp > 0) {
        const off = rollAttack(actor, stillThere, false, {
          attackOverride: heroStats.offhandAttack,
          damageMult: 0.6,
        });
        const now2 = performance.now();
        if (off.miss) {
          appendLog({ kind: 'miss', text: `${actorName} (вторая рука) → ${targetName}: промах.` });
          pushVfx({ kind: 'number', id: vfxId(), text: 'мимо', tone: 'miss', target: { kind: 'enemy', enemyId: p.target!.id }, t0: now2 });
        } else {
          const critTag = off.crit ? ' КРИТ!' : '';
          appendLog({
            kind: off.crit ? 'crit' : 'damage',
            text: `${actorName} (вторая рука) → ${targetName}: ${off.damage}.${critTag}`,
          });
          pushVfx({
            kind: 'number', id: vfxId(),
            text: off.crit ? `−${off.damage} КРИТ!` : `−${off.damage}`,
            tone: off.crit ? 'crit' : 'dmg', target: { kind: 'enemy', enemyId: p.target!.id }, t0: now2,
          });
          pushVfx({ kind: 'shake', id: vfxId(), magnitude: 0.3, t0: now2 });
          applyDamageToEnemy(p.target!.id, off.damage);
          fireMeleeVfxForClass((actor as Character).classId, enemyVfxScreenPos(p.target!.id));
        }
      }
    }

    set({ combat: { ...get().combat!, pending: { ...get().combat!.pending!, resolved: true } } });
  }

  function nameOf(c: Character | Enemy): string {
    if ('attributes' in c) return c.name;
    return ENEMIES[c.type].name;
  }

  /** Up to 3 candidate front-slot tiles, each tagged with its lateral side
   *  (-1 = left, 0 = centre, +1 = right) so enemies can be matched to the
   *  side they actually approached from. */
  function computeSlotCandidates(
    map: GameMap,
    px: number,
    py: number,
    facing: Facing,
  ): { x: number; y: number; lateral: number }[] {
    const fdx = facing === 1 ? 1 : facing === 3 ? -1 : 0;
    const fdy = facing === 2 ? 1 : facing === 0 ? -1 : 0;
    // Perp: left = (fdy, -fdx), right = (-fdy, fdx)
    const lx = fdy;
    const ly = -fdx;
    const rx = -fdy;
    const ry = fdx;

    // V-formation: center one step ahead (engagement tile), flanks two steps
    // ahead, one to each side. The RENDER position is pushed `PUSH` tiles
    // further out so the nearest enemy isn't right in the camera's face (too
    // big) — its sprite, HP bar, numbers and VFX all follow because they
    // project this position. Wall-checks use the INTEGER base tile.
    // [baseDepth(int, wall-check), renderDepth(float), offX, offY, lateral].
    // Centre sits a touch back from the engagement tile; flanks sit closer than
    // before so they don't read as tiny. Sprite/HP/numbers/VFX follow.
    const defs: [number, number, number, number, number][] = [
      [1, 1.25, 0, 0, 0],   // center
      [2, 2.0, lx, ly, -1], // left flank
      [2, 2.0, rx, ry, 1],  // right flank
    ];
    const open = defs.filter(([d, , ox, oy]) => tileAt(map, px + d * fdx + ox, py + d * fdy + oy) !== 'wall');
    const built = open.map(([, rd, ox, oy, lateral]) => ({
      x: px + rd * fdx + ox,
      y: py + rd * fdy + oy,
      lateral,
    }));
    if (built.length > 0) return built;

    // Fallback for tight corridor: just the engagement tile (pushed).
    if (tileAt(map, px + fdx, py + fdy) !== 'wall') {
      return [{ x: px + 1.25 * fdx, y: py + 1.25 * fdy, lateral: 0 }];
    }
    return [];
  }

  /** Staging tiles BEHIND the front V — deeper ranks where reinforcements
   *  wait, visible to the player. They slide forward into a front slot when a
   *  front enemy dies. Ordered nearest-rank-first so the queue fills front-to-
   *  back. Wall tiles skipped. */
  function computeStagingTiles(
    map: GameMap,
    px: number,
    py: number,
    facing: Facing,
  ): { x: number; y: number }[] {
    const fdx = facing === 1 ? 1 : facing === 3 ? -1 : 0;
    const fdy = facing === 2 ? 1 : facing === 0 ? -1 : 0;
    const lx = fdy, ly = -fdx, rx = -fdy, ry = fdx;
    const tiles: { x: number; y: number }[] = [];
    for (const d of [3, 4, 5]) {
      for (const [ox, oy] of [[0, 0], [lx, ly], [rx, ry]] as const) {
        tiles.push({ x: px + d * fdx + ox, y: py + d * fdy + oy });
      }
    }
    return tiles.filter((c) => tileAt(map, c.x, c.y) !== 'wall');
  }

  /** Match enemies to front slots respecting which SIDE each enemy stands on
   *  (relative to the party's facing), not just raw distance — so an enemy on
   *  the right lands in the right slot. Optimal min-cost assignment (slots ≤ 3,
   *  so brute force is trivial); leftovers become the waiting queue. */
  function assignEnemiesToSlots(
    candidates: { x: number; y: number; lateral: number }[],
    enemies: Enemy[],
    px: number,
    py: number,
    facing: Facing,
  ): { slots: CombatSlot[]; waiting: string[] } {
    const fdx = facing === 1 ? 1 : facing === 3 ? -1 : 0;
    const fdy = facing === 2 ? 1 : facing === 0 ? -1 : 0;
    const prx = -fdy, pry = fdx; // right-perp: + = right of facing, - = left
    const lateralOf = (e: Enemy) => (e.x - px) * prx + (e.y - py) * pry;

    const S = candidates.length;
    const E = enemies.length;
    const need = Math.min(S, E);
    const cost = (ei: number, si: number) => {
      const e = enemies[ei];
      const c = candidates[si];
      const dl = lateralOf(e) - c.lateral;      // side mismatch dominates…
      const dx = e.x - c.x, dy = e.y - c.y;     // …distance breaks ties
      return dl * dl * 100 + dx * dx + dy * dy;
    };

    let best: number[] | null = null;            // best[si] = enemy index | -1
    let bestCost = Infinity;
    const assign = new Array(S).fill(-1);
    const usedE = new Array(E).fill(false);
    const rec = (si: number, acc: number, placed: number) => {
      if (acc >= bestCost) return;
      if (si === S) {
        if (placed === need && acc < bestCost) { bestCost = acc; best = assign.slice(); }
        return;
      }
      // leave this slot empty (only matters when enemies < slots)…
      assign[si] = -1;
      rec(si + 1, acc, placed);
      // …or place an unused enemy here.
      for (let ei = 0; ei < E; ei++) {
        if (usedE[ei]) continue;
        usedE[ei] = true;
        assign[si] = ei;
        rec(si + 1, acc + cost(ei, si), placed + 1);
        usedE[ei] = false;
      }
      assign[si] = -1;
    };
    rec(0, 0, 0);

    const placement = best ?? new Array(S).fill(-1);
    const slots: CombatSlot[] = candidates.map((c, si) => ({
      x: c.x,
      y: c.y,
      enemyId: placement[si] >= 0 ? enemies[placement[si]].id : null,
    }));
    const used = new Set(placement.filter((ei) => ei >= 0));
    const waiting = enemies.filter((_, i) => !used.has(i)).map((e) => e.id);
    return { slots, waiting };
  }

  function checkSlotPromotion(now: number) {
    const s = get();
    if (!s.combat) return;
    let nextSlots = s.combat.frontSlots.slice();
    let nextWaiting = s.combat.waitingIds.slice();
    const moved = new Map<string, { x: number; y: number }>();
    let changed = false;

    // Phase 1: free slots whose enemies have passed the death-hold window.
    for (let i = 0; i < nextSlots.length; i++) {
      const slot = nextSlots[i];
      if (!slot.enemyId) continue;
      const e = s.enemies.find((en) => en.id === slot.enemyId);
      if (!e) continue;
      if (e.hp > 0 || e.diedAt == null) continue;
      if (now - e.diedAt < DEATH_HOLD_MS) continue;
      nextSlots[i] = { ...slot, enemyId: null };
      changed = true;
    }

    // Phase 2: fill freed slots ONLY from the waiting queue (new arrivals step
    // into the gap). Enemies already in a slot stay put — no shuffling a
    // surviving flank enemy across to the centre, which looked like it ran
    // sideways mid-fight.
    for (let i = 0; i < nextSlots.length; i++) {
      if (nextSlots[i].enemyId) continue;
      if (nextWaiting.length === 0) continue;
      const target = nextSlots[i];
      const pickId = nextWaiting[0];
      nextWaiting = nextWaiting.slice(1);
      nextSlots[i] = { ...target, enemyId: pickId };
      moved.set(pickId, { x: target.x, y: target.y });
      changed = true;
    }

    // Phase 3: a LONE survivor standing on a flank steps in to the centre
    // (one enemy off to the side looks odd). Only when a single enemy remains
    // and the centre is free — never a multi-enemy sideways shuffle. Gated to
    // round ≥ 2 so an enemy that just approached on a diagonal first SETTLES on
    // its near flank (round 1), then marches to the centre the NEXT round.
    const live = nextSlots.filter((sl) => {
      if (!sl.enemyId) return false;
      const e = s.enemies.find((en) => en.id === sl.enemyId);
      return e && e.hp > 0;
    });
    if (live.length === 1 && (s.combat?.round ?? 1) >= 2 && nextSlots[0] && !nextSlots[0].enemyId) {
      const loneIdx = nextSlots.findIndex((sl) => sl.enemyId === live[0].enemyId);
      if (loneIdx > 0) {
        const id = live[0].enemyId!;
        nextSlots[loneIdx] = { ...nextSlots[loneIdx], enemyId: null };
        nextSlots[0] = { ...nextSlots[0], enemyId: id };
        moved.set(id, { x: nextSlots[0].x, y: nextSlots[0].y });
        changed = true;
      }
    }

    if (!changed) return;

    if (moved.size > 0) {
      set((st) => ({
        enemies: st.enemies.map((en) => {
          const m = moved.get(en.id);
          if (!m) return en;
          // Reinforcement steps forward from its staging tile into the freed
          // slot — slide (it's already on-screen in the rank), no fade-pop.
          return {
            ...en,
            x: m.x,
            y: m.y,
            promotedAt: null,
            move: { fromX: en.x, fromY: en.y, t0: now, duration: 240 },
          };
        }),
      }));
    }
    set({
      combat: {
        ...get().combat!,
        frontSlots: nextSlots,
        waitingIds: nextWaiting,
      },
    });
  }

  return {
    scene: 'start',
    party: null,
    map: null,
    enemies: [],
    props: [],
    logical: { x: 1, y: 1, facing: 1 },
    visual: { x: 1.5, y: 1.5, angle: 0 },
    anim: null,
    visited: new Set(),
    combat: null,
    pendingEngage: null,
    defending: new Set(),
    guarding: {},
    lastRestAt: null,
    gold: 0,
    lastGoldGainAt: null,
    lastGoldGainAmount: 0,
    inventory: [],
    seenItems: new Set(),
    lastLootAt: null,
    lastLootSummary: null,
    overlay: null,
    activeHeroIdx: 0,
    lastLevelUpAt: null,
    lastLevelUpName: null,
    lastLevelUpLevel: 0,
    damageFx: [],
    pruneDamageFx: (now) => {
      const fx = get().damageFx;
      if (fx.length === 0) return;
      const fresh = fx.filter((d) => now - d.t0 < DAMAGE_FX_MS);
      if (fresh.length !== fx.length) set({ damageFx: fresh });
    },
    quests: {},
    trackedQuestId: null,
    questToasts: [],
    setTrackedQuest: (id) => set((s) => ({ trackedQuestId: s.trackedQuestId === id ? null : id })),
    startQuest: (id) => {
      const def = QUESTS[id];
      if (!def) return;
      const cur = get().quests[id];
      if (cur && cur.status !== 'inactive') return; // already active/done
      set((s) => ({
        quests: { ...s.quests, [id]: { status: 'active', stageIdx: 0 } },
        // Auto-track the first quest taken while nothing else is tracked.
        trackedQuestId: s.trackedQuestId ?? id,
        questToasts: [...s.questToasts, { id: ++questToastSeq, text: `Новый квест: ${def.title}`, kind: 'started' as const }].slice(-8),
      }));
    },
    advanceQuest: (id, toStageIdx) => {
      const def = QUESTS[id];
      const cur = get().quests[id];
      if (!def || !cur || cur.status !== 'active') return;
      const next = toStageIdx ?? cur.stageIdx + 1;
      const clamped = Math.max(0, Math.min(def.stages.length - 1, next));
      if (clamped === cur.stageIdx) return;
      set((s) => ({ quests: { ...s.quests, [id]: { ...cur, stageIdx: clamped } } }));
    },
    completeQuest: (id) => {
      const def = QUESTS[id];
      const cur = get().quests[id];
      if (!def || !cur || cur.status !== 'active') return;
      set((s) => ({
        quests: { ...s.quests, [id]: { ...cur, status: 'completed' } },
        questToasts: [...s.questToasts, { id: ++questToastSeq, text: `Квест выполнен: ${def.title}`, kind: 'completed' as const }].slice(-8),
      }));
      // Grant reward.
      const r = def.reward;
      if (r) {
        if (r.gold) {
          set((s) => ({
            gold: s.gold + r.gold!,
            lastGoldGainAt: performance.now(),
            lastGoldGainAmount: r.gold!,
          }));
        }
        if (r.items && r.items.length) get().addItems(r.items);
        if (r.xp) awardPartyXp(r.xp);
      }
      retrackAfter(id);
    },
    failQuest: (id) => {
      const def = QUESTS[id];
      const cur = get().quests[id];
      if (!def || !cur || cur.status !== 'active') return;
      set((s) => ({
        quests: { ...s.quests, [id]: { ...cur, status: 'failed' } },
        questToasts: [...s.questToasts, { id: ++questToastSeq, text: `Квест провален: ${def.title}`, kind: 'failed' as const }].slice(-8),
      }));
      retrackAfter(id);
    },
    hoveredEnemyId: null,
    hoveredPropId: null,
    doorPropId: null,
    chestPromptId: null,
    campfirePromptId: null,
    currentMapId: 'm1-dungeon',

    setScene: (scene) => set({ scene }),
    setParty: (party) => set({ party }),
    setMap: (map) => set({ map }),
    setOverlay: (overlay) => set({ overlay }),
    setActiveHeroIdx: (idx) => set({ activeHeroIdx: idx }),
    openOverlayForHero: (overlay, heroIdx) => set({ overlay, activeHeroIdx: heroIdx }),

    addItems: (stacks) => {
      if (stacks.length === 0) return;
      const inv = [...get().inventory];
      const summaryParts: string[] = [];
      for (const stack of stacks) {
        const idx = inv.findIndex((s) => s.itemId === stack.itemId);
        if (idx >= 0) {
          inv[idx] = { ...inv[idx], count: inv[idx].count + stack.count };
        } else {
          inv.push({ ...stack });
        }
        const def = ITEMS[stack.itemId];
        const label = def ? def.name : stack.itemId;
        summaryParts.push(stack.count > 1 ? `${label} ×${stack.count}` : label);
      }
      set({
        inventory: inv,
        lastLootAt: performance.now(),
        lastLootSummary: summaryParts.join(', '),
      });
    },

    equipItem: (heroId, itemId, hand) => {
      const { party, inventory } = get();
      if (!party) return false;
      const hero = party.find((c) => c.id === heroId);
      if (!hero) return false;
      const def = ITEMS[itemId];
      if (!def.slot) return false;
      if (!canEquip(hero, itemId)) return false;
      const stackIdx = inventory.findIndex((s) => s.itemId === itemId);
      if (stackIdx < 0 || inventory[stackIdx].count <= 0) return false;

      // 1. Pop one from inventory
      const nextInv = inventory.map((s, i) =>
        i === stackIdx ? { ...s, count: s.count - 1 } : s,
      ).filter((s) => s.count > 0);

      // 2. Pick a hand when not specified: prefer an empty hand so a second
      //    one-hander naturally fills the off-hand (enables dual-wield).
      let targetHand = hand;
      if (!targetHand && def.slot === 'hand' && def.grip !== 'two-hand') {
        targetHand = !hero.equipment.rightHand
          ? 'rightHand'
          : !hero.equipment.leftHand
            ? 'leftHand'
            : 'rightHand';
      }

      // 3. Place into equipment — placeEquip handles hand/two-hander logic
      //    and reports any items displaced back to the bag.
      const { equipment, displaced } = placeEquip(hero.equipment, itemId, targetHand);
      const nextParty = party.map((c) =>
        c.id === heroId ? recomputeMaxes({ ...c, equipment }) : c,
      );
      let returnedInv = nextInv;
      for (const old of displaced) {
        const idx = returnedInv.findIndex((s) => s.itemId === old);
        returnedInv = idx >= 0
          ? returnedInv.map((s, i) => (i === idx ? { ...s, count: s.count + 1 } : s))
          : [...returnedInv, { itemId: old, count: 1 }];
      }
      set({ party: nextParty, inventory: returnedInv });
      return true;
    },

    unequipSlot: (heroId, slot) => {
      const { party, inventory } = get();
      if (!party) return false;
      const hero = party.find((c) => c.id === heroId);
      if (!hero) return false;
      const itemId = hero.equipment[slot];
      if (!itemId) return false;
      const nextParty = party.map((c) => {
        if (c.id !== heroId) return c;
        const nextEquip = { ...c.equipment };
        delete nextEquip[slot];
        return recomputeMaxes({ ...c, equipment: nextEquip });
      });
      const idx = inventory.findIndex((s) => s.itemId === itemId);
      const nextInv = idx >= 0
        ? inventory.map((s, i) => (i === idx ? { ...s, count: s.count + 1 } : s))
        : [...inventory, { itemId, count: 1 }];
      // Returning gear the player already owned isn't "new".
      const seen = new Set(get().seenItems);
      seen.add(itemId);
      set({ party: nextParty, inventory: nextInv, seenItems: seen });
      return true;
    },

    markItemSeen: (itemId) => {
      const seen = get().seenItems;
      if (seen.has(itemId)) return;
      const next = new Set(seen);
      next.add(itemId);
      set({ seenItems: next });
    },

    promptDoor: (propId) => set({ doorPropId: propId }),
    closeDoorPrompt: () => set({ doorPropId: null }),

    openDoor: (propId) => {
      const prop = get().props.find((p) => p.id === propId);
      if (!prop || prop.type !== 'door' || prop.opened) return;
      // Only an unlocked, non-quest door opens with a simple shove.
      if (prop.questDoor || prop.doorLocked) return;
      traverseDoor(prop);
    },

    unlockDoor: (propId) => {
      const prop = get().props.find((p) => p.id === propId);
      if (!prop || prop.type !== 'door' || prop.opened) {
        return { ok: false, text: 'Дверь уже открыта.' };
      }
      // Quest door: only its unique key works — nothing else.
      if (prop.questDoor) {
        const keyId = prop.keyId;
        if (!keyId || inventoryCount(keyId) < 1) {
          return { ok: false, text: 'Нужен особый ключ от этой двери.' };
        }
        consumeOneItem(keyId);
        const name = ITEMS[keyId]?.name ?? 'ключ';
        traverseDoor(prop);
        return { ok: true, text: `${name} подходит. Дверь отворяется.` };
      }
      // Normal locked door: a silver key.
      if (!prop.doorLocked) {
        traverseDoor(prop);
        return { ok: true, text: 'Открыто.' };
      }
      if (inventoryCount('silver-key') < 1) {
        return { ok: false, text: 'Нет серебряного ключа.' };
      }
      consumeOneItem('silver-key');
      traverseDoor(prop);
      return { ok: true, text: 'Серебряный ключ поворачивается в замке.' };
    },

    pickDoorLock: (propId) => {
      const { props, party } = get();
      const prop = props.find((p) => p.id === propId);
      if (!prop || prop.type !== 'door' || prop.opened || !prop.doorLocked || prop.questDoor) {
        return { ok: false, text: 'Здесь нечего взламывать.' };
      }
      if (prop.doorJammed) return { ok: false, text: 'Замок заклинило — только силой.' };
      const rogue = party ? bestRogue(party) : null;
      if (!rogue) return { ok: false, text: 'Нужен плут, чтобы вскрыть замок.' };
      const r = rollSkill(rogue.attributes.dex, DOOR_LOCK_DC);
      if (r.success) {
        traverseDoor(prop);
        return { ok: true, text: r.crit ? 'Щелчок — и дверь открыта.' : 'Замок поддался.' };
      }
      // Failure jams the door lock — picking is no longer possible, force only.
      set({ props: get().props.map((p) => (p.id === propId ? { ...p, doorJammed: true } : p)) });
      return { ok: false, text: 'Отмычка сломалась — замок заклинило. Остаётся только сила.' };
    },

    bashDoor: (propId) => {
      const { props, party } = get();
      const prop = props.find((p) => p.id === propId);
      if (!prop || prop.type !== 'door' || prop.opened || prop.questDoor) {
        return { ok: false, text: 'Эту дверь силой не взять.' };
      }
      const bruiser = party ? bestBruiser(party) : null;
      if (!bruiser) return { ok: false, text: 'Некому выламывать дверь.' };
      const r = rollSkill(bruiser.attributes.str, FORCE_DC);
      if (!r.success) return { ok: false, text: 'Дверь выдержала удар — попробуйте ещё.' };
      traverseDoor(prop);
      return { ok: true, text: r.crit ? 'Дверь слетает с петель!' : 'Дверь выломана.' };
    },

    openChest: (propId) => {
      const { props } = get();
      const prop = props.find((p) => p.id === propId);
      if (!prop || prop.type !== 'chest' || prop.opened) return false;
      // A locked or jammed lid won't just lift — needs lockpicking or force.
      if (prop.locked || prop.lockBroken) return false;
      revealChest(prop);
      return true;
    },

    forceChest: (propId) => {
      const { props, party } = get();
      const prop = props.find((p) => p.id === propId);
      if (!prop || prop.type !== 'chest' || prop.opened) {
        return { ok: false, text: 'Сундук уже открыт.' };
      }
      const bruiser = party ? bestBruiser(party) : null;
      if (!bruiser) return { ok: false, text: 'Некому ломать сундук.' };
      const r = rollSkill(bruiser.attributes.str, FORCE_DC);
      if (!r.success) {
        return { ok: false, text: 'Крышка не поддалась — попробуйте ещё раз.' };
      }
      // Smashed open: an armed trap still bites (revealChest springs it).
      revealChest(prop);
      return {
        ok: true,
        text: r.crit ? 'Крышка разлетелась в щепки!' : 'Сундук вскрыт силой.',
      };
    },

    promptChest: (propId) => set({ chestPromptId: propId, hoveredPropId: null }),
    closeChestPrompt: () => set({ chestPromptId: null, hoveredPropId: null }),

    promptCampfire: (propId) => set({ campfirePromptId: propId, hoveredPropId: null }),
    closeCampfirePrompt: () => set({ campfirePromptId: null, hoveredPropId: null }),

    pickLock: (propId) => {
      const { props, party } = get();
      const prop = props.find((p) => p.id === propId);
      if (!prop || prop.type !== 'chest' || !prop.locked) {
        return { ok: false, text: 'Замок уже не заперт.' };
      }
      const rogue = party ? bestRogue(party) : null;
      if (!rogue) return { ok: false, text: 'Нужен плут, чтобы вскрыть замок.' };
      const r = rollSkill(rogue.attributes.dex, LOCK_DC);
      if (r.success) {
        set({ props: props.map((p) => (p.id === propId ? { ...p, locked: false } : p)) });
        return { ok: true, text: r.crit ? 'Щелчок! Замок поддался мгновенно.' : 'Замок вскрыт.' };
      }
      // Failure jams the lock for good. A fumble on a trapped chest also
      // springs the trap.
      const sprungTrap = r.fumble && prop.trapped && !prop.disarmed;
      if (sprungTrap) springTrap();
      set({
        props: get().props.map((p) =>
          p.id === propId ? { ...p, lockBroken: true, disarmed: p.disarmed || sprungTrap } : p,
        ),
      });
      return {
        ok: false,
        text: sprungTrap
          ? 'Отмычка сорвалась — ловушка сработала, замок заклинило намертво.'
          : 'Отмычка сломалась в замке — сундук больше не открыть.',
      };
    },

    disarmTrap: (propId) => {
      const { props, party } = get();
      const prop = props.find((p) => p.id === propId);
      if (!prop || prop.type !== 'chest' || !prop.trapped || prop.disarmed) {
        return { ok: false, text: 'Ловушки нет.' };
      }
      const rogue = party ? bestRogue(party) : null;
      if (!rogue) return { ok: false, text: 'Нужен плут, чтобы обезвредить ловушку.' };
      const r = rollSkill(rogue.attributes.dex, TRAP_DC);
      if (r.success) {
        set({ props: props.map((p) => (p.id === propId ? { ...p, disarmed: true } : p)) });
        return { ok: true, text: r.crit ? 'Механизм аккуратно обезврежен.' : 'Ловушка обезврежена.' };
      }
      // Failure springs the trap, but spends it (now safe to open).
      springTrap();
      set({ props: get().props.map((p) => (p.id === propId ? { ...p, disarmed: true } : p)) });
      return { ok: false, text: 'Ловушка сработала!' };
    },

    init: (map) => {
      const facing: Facing = 1;
      const logical = { x: map.startX, y: map.startY, facing };
      const visited = new Set<number>();
      markVisited(visited, map, map.startX, map.startY);
      const enemies = map.enemySpawns.map((s) => makeEnemy(s.type, s.x, s.y));
      const props = map.propSpawns.map((s) => makeProp(s.type, s.x, s.y, { locked: s.locked, trapped: s.trapped, lootTier: s.lootTier, doorLocked: s.doorLocked, questDoor: s.questDoor, keyId: s.keyId }));
      clearSave();
      set({
        map,
        enemies,
        props,
        logical,
        visual: { x: map.startX + 0.5, y: map.startY + 0.5, angle: angleForFacing(facing) },
        anim: null,
        visited,
        combat: null,
        pendingEngage: null,
        defending: new Set(),
        guarding: {},
        lastRestAt: null,
        gold: 0,
        lastGoldGainAt: null,
        lastGoldGainAmount: 0,
        inventory: [],
        seenItems: new Set(),
        lastLootAt: null,
        lastLootSummary: null,
        overlay: null,
        activeHeroIdx: 0,
        lastLevelUpAt: null,
        lastLevelUpName: null,
        lastLevelUpLevel: 0,
        doorPropId: null,
        quests: {},
        trackedQuestId: null,
        questToasts: [],
      });
      get().startQuest('iron-heart');
      get().startQuest('hidden-cache');
    },

    enemyAggroStep: (tickWeight = 1) => {
      const s = get();
      if (s.combat || s.pendingEngage || !s.map || !s.party) return;
      const map = s.map;
      const px = s.logical.x;
      const py = s.logical.y;
      const now = performance.now();

      // 1. Engagement is checked from CURRENT positions — an enemy already in
      //    range engages from where it stands and does NOT take a pursuit step
      //    this same turn (that step's slide would be cut short by the
      //    combat-entry slide, looking like it "teleports" mid-stride).
      const inEngage = (e: Enemy) => {
        if (e.hp <= 0) return false;
        const dx = px - e.x;
        const dy = py - e.y;
        return dx * dx + dy * dy <= ENGAGE_RADIUS_SQ && hasLineOfSight(map, e.x, e.y, px, py);
      };
      const group = s.enemies.filter(inEngage);
      if (group.length > 0) {
        set({
          enemies: s.enemies.map((e) =>
            inEngage(e) && !e.aggro ? { ...e, aggro: true, aggroAt: now } : e),
        });
        const focus = group.reduce((b, e) =>
          (px - e.x) ** 2 + (py - e.y) ** 2 < (px - b.x) ** 2 + (py - b.y) ** 2 ? e : b, group[0]);
        // Defer the fight until the party's step animation finishes (tickAnim).
        set({ pendingEngage: { ids: group.map((e) => e.id), focusX: focus.x, focusY: focus.y } });
        return;
      }

      // 2. Nobody in range → aggro on sight + hunters step one tile toward the
      //    party. (Pursuit only happens when NOT engaging, so a step always
      //    finishes before any combat begins.)
      const occupied = new Set<number>();
      for (const e of s.enemies) if (e.hp > 0) occupied.add(e.y * map.width + e.x);

      const next = s.enemies.map((e) => {
        if (e.hp <= 0) return e;
        const def = ENEMIES[e.type];
        const dx = px - e.x;
        const dy = py - e.y;
        const d2 = dx * dx + dy * dy;
        const sees = d2 <= def.vision * def.vision && hasLineOfSight(map, e.x, e.y, px, py);

        let aggro = e.aggro;
        let aggroAt = e.aggroAt;
        const newlySpotted = sees && !aggro;
        if (newlySpotted) { aggro = true; aggroAt = now; }
        // Lose interest only if it has wandered well out of sight range.
        if (!sees && aggro && d2 > (def.vision + 3) * (def.vision + 3)) { aggro = false; aggroAt = null; }

        if (!aggro) return e.aggro === aggro ? e : { ...e, aggro, aggroAt };

        // The turn it FIRST spots the party it reacts in place (no lunge) —
        // pursuit begins next tick.
        if (newlySpotted) return { ...e, aggro, aggroAt, moveTick: 0 };

        // Cadence: accumulate `tickWeight` (a turn-in-place adds only 0.5, so a
        // turn advances a hunter half as far as a real step) and move once it
        // reaches `moveEvery` (golem lumbers at 2).
        const tick = e.moveTick + tickWeight;
        if (tick < def.moveEvery) return { ...e, aggro, aggroAt, moveTick: tick };

        occupied.delete(e.y * map.width + e.x);
        const step = bfsStepToward(map, e.x, e.y, px, py, occupied);
        if (!step) {
          occupied.add(e.y * map.width + e.x); // stays put (adjacent or blocked)
          return { ...e, aggro, aggroAt, moveTick: 0 };
        }
        occupied.add(step.y * map.width + step.x);
        return {
          ...e,
          x: step.x,
          y: step.y,
          aggro,
          aggroAt,
          moveTick: 0,
          move: { fromX: e.x, fromY: e.y, t0: now, duration: 320 },
        };
      });
      set({ enemies: next });
    },

    /**
     * Build a "test room" — same dungeon as init() but pre-populates the
     * party with one of each class, all class spells, and decent stats.
     * Used from StartMenu's Test Room button to skip character creation
     * during VFX / combat / spell tuning sessions.
     */
    initTestRoom: (map) => {
      // 1. Run the standard init to set up world (enemies, props, position).
      get().init(map);

      // 2. Build a 4-hero party — one of each class, decent stats, all spells.
      const classOrder: ClassId[] = ['knight', 'mage', 'rogue', 'cleric'];
      const names: Record<ClassId, string> = {
        knight: 'Тестовый Рыцарь',
        mage:   'Тестовый Маг',
        rogue:  'Тестовый Плут',
        cleric: 'Тестовый Жрец',
      };
      const testParty = classOrder.map((cid, i) => {
        // Decent rolled stats (12-14) so combat formulas have headroom
        const c = makeCharacter({
          name: names[cid],
          classId: cid,
          gender: i % 2 === 0 ? 'm' : 'f',
          portraitId: 0,
          attributes: { str: 13, int: 13, dex: 13, con: 13, faith: 13 },
        });
        // Grant ALL spells from the registry that this class can cast.
        const allSpells = (Object.values(SPELLS) as { id: SpellId; classes: ClassId[] }[])
          .filter((sp) => sp.classes.includes(cid))
          .map((sp) => sp.id);
        return { ...c, spells: allSpells };
      });

      // Pre-populate inventory with one of each item type so we can test
      // equip / use flows without scavenging the dungeon first.
      const testInventory: InventoryStack[] = [
        // Knight
        { itemId: 'sword',            count: 1 },
        { itemId: 'mace',             count: 1 },
        { itemId: 'greatsword',       count: 1 },
        { itemId: 'warhammer',        count: 1 },
        { itemId: 'iron-shield',      count: 1 },
        { itemId: 'plate-armor',      count: 1 },
        { itemId: 'chainmail',        count: 1 },
        // Rogue
        { itemId: 'dagger',           count: 2 },
        { itemId: 'kris-knife',       count: 1 },
        { itemId: 'rapier',           count: 1 },
        { itemId: 'leather-armor',    count: 1 },
        // Mage / Cleric
        { itemId: 'apprentice-staff', count: 1 },
        { itemId: 'archmage-staff',   count: 1 },
        { itemId: 'oak-wand',         count: 1 },
        { itemId: 'arcane-tome',      count: 1 },
        { itemId: 'mage-robe',        count: 1 },
        // Accessories
        { itemId: 'ring-of-might',       count: 1 },
        { itemId: 'amulet-of-focus',     count: 1 },
        { itemId: 'cloak-of-evasion',    count: 1 },
        { itemId: 'amulet-of-vigor',     count: 1 },
        { itemId: 'circlet-of-intellect',count: 1 },
        { itemId: 'pendant-of-faith',    count: 1 },
        // Consumables
        { itemId: 'potion-health',    count: 3 },
        { itemId: 'potion-mana',      count: 2 },
        { itemId: 'rations',          count: 5 },
        // Keys — to exercise locked / quest doors in the sandbox
        { itemId: 'silver-key',       count: 2 },
        { itemId: 'monster-door-key', count: 1 },
      ];
      set({
        party: testParty,
        inventory: testInventory,
        seenItems: new Set(testInventory.map((s) => s.itemId)),
        scene: 'dungeon',
      });
    },

    loadFromSave: (map) => {
      const save = loadSave();
      if (!save) return false;
      const restoredProps = map.propSpawns.map((s) => {
        const fromSave = save.props.find((p) => p.x === s.x && p.y === s.y && p.type === s.type);
        return fromSave ?? makeProp(s.type, s.x, s.y, { locked: s.locked, trapped: s.trapped, doorLocked: s.doorLocked, questDoor: s.questDoor, keyId: s.keyId });
      });
      const restoredParty = save.party.map((c) => recomputeMaxes({
        ...c,
        equipment: migrateEquipment(c.equipment),
        spells: c.spells ?? [],
        row: c.row ?? defaultRow(c.classId),
        stunned: 0,
        shield: 0,
        atkBuff: null,
      }));
      set({
        map,
        party: restoredParty,
        // Back-compat: older saves predate the pursuit fields.
        enemies: save.enemies.map((e) => ({
          ...e,
          aggro: e.aggro ?? false,
          aggroAt: e.aggroAt ?? null,
          moveTick: e.moveTick ?? 0,
          move: e.move ?? null,
        })),
        props: restoredProps,
        logical: save.logical,
        visual: {
          x: save.logical.x + 0.5,
          y: save.logical.y + 0.5,
          angle: angleForFacing(save.logical.facing),
        },
        anim: null,
        visited: new Set(save.visited),
        combat: null,
        pendingEngage: null,
        defending: new Set(),
        guarding: {},
        lastRestAt: null,
        gold: save.gold ?? 0,
        lastGoldGainAt: null,
        lastGoldGainAmount: 0,
        inventory: save.inventory ?? [],
        seenItems: new Set((save.inventory ?? []).map((s) => s.itemId)),
        quests: save.quests ?? {},
        trackedQuestId:
          Object.entries(save.quests ?? {}).find(([, p]) => p.status === 'active')?.[0] ?? null,
        lastLootAt: null,
        lastLootSummary: null,
        overlay: null,
        activeHeroIdx: 0,
        lastLevelUpAt: null,
        lastLevelUpName: null,
        lastLevelUpLevel: 0,
        doorPropId: null,
      });
      return true;
    },

    setLogical: (next) => {
      const { map, visited } = get();
      if (!map) return;
      const nextVisited = new Set(visited);
      markVisited(nextVisited, map, next.x, next.y);
      set({ logical: next, visited: nextVisited });
    },

    startAnim: (toX, toY, toAngle, duration) => {
      const { visual } = get();
      let to = toAngle;
      while (to - visual.angle > Math.PI) to -= 2 * Math.PI;
      while (to - visual.angle < -Math.PI) to += 2 * Math.PI;
      set({
        anim: {
          from: { ...visual },
          to: { x: toX, y: toY, angle: to },
          t0: performance.now(),
          duration,
        },
      });
    },

    restParty: () => {
      const { party, enemies, props, logical, visited, gold, inventory } = get();
      if (!party) return false;
      // A camp costs one ration — no food, no rest/save.
      const rIdx = inventory.findIndex((s) => s.itemId === 'rations' && s.count > 0);
      if (rIdx < 0) return false;
      const nextInv = inventory
        .map((s, i) => (i === rIdx ? { ...s, count: s.count - 1 } : s))
        .filter((s) => s.count > 0);
      const nextParty = party.map((c) => {
        if (c.status === 'dead') return c;
        return { ...c, hp: c.hpMax, mana: c.manaMax, status: 'ok' as const };
      });
      set({ party: nextParty, inventory: nextInv, lastRestAt: performance.now() });
      writeSave({
        party: nextParty,
        logical,
        enemies,
        props,
        visited: Array.from(visited),
        gold,
        inventory: nextInv,
        quests: get().quests,
      });
      return true;
    },

    tickAnim: (now) => {
      const { anim } = get();
      if (!anim) return;
      const t = (now - anim.t0) / anim.duration;
      if (t >= 1) {
        set({ visual: { ...anim.to }, anim: null });
        // Step finished — now spring any deferred ambush (player has arrived).
        const pe = get().pendingEngage;
        if (pe && !get().combat) {
          set({ pendingEngage: null });
          get().startCombat(pe.ids, pe.focusX, pe.focusY);
        }
        return;
      }
      const eased = 1 - Math.pow(1 - t, 3);
      set({
        visual: {
          x: anim.from.x + (anim.to.x - anim.from.x) * eased,
          y: anim.from.y + (anim.to.y - anim.from.y) * eased,
          angle: anim.from.angle + (anim.to.angle - anim.from.angle) * eased,
        },
      });
    },

    startCombat: (enemyIds, faceX, faceY) => {
      const { party, enemies, logical, visual, map } = get();
      if (!party || !map) return;
      const inFight = enemies.filter((e) => enemyIds.includes(e.id) && e.hp > 0);
      if (inFight.length === 0) return;

      // Quest: facing the golem advances the main quest to its boss stage.
      if (inFight.some((e) => e.type === 'golem')) get().advanceQuest('iron-heart', 1);

      const dx = faceX - logical.x;
      const dy = faceY - logical.y;

      // Ambush check: was the triggering enemy BEHIND the party's facing at the
      // moment of engagement (it crept up out of view)? Dot of (enemy-party)
      // with the party's pre-engagement forward vector < 0 → surprise.
      const pf = logical.facing;
      const pfx = pf === 1 ? 1 : pf === 3 ? -1 : 0;
      const pfy = pf === 2 ? 1 : pf === 0 ? -1 : 0;
      const surprise = dx * pfx + dy * pfy < 0;

      let facing: Facing = logical.facing;
      if (Math.abs(dx) >= Math.abs(dy)) facing = (dx >= 0 ? 1 : 3) as Facing;
      else facing = (dy > 0 ? 2 : 0) as Facing;

      const targetAngle = angleForFacing(facing);
      let to = targetAngle;
      while (to - visual.angle > Math.PI) to -= 2 * Math.PI;
      while (to - visual.angle < -Math.PI) to += 2 * Math.PI;

      // Compute slot tiles in front of the party (skip walls).
      const candidates = computeSlotCandidates(map, logical.x, logical.y, facing);
      const { slots, waiting } = assignEnemiesToSlots(candidates, inFight, logical.x, logical.y, facing);

      // Front slots (active) + back staging tiles (reinforcements, visible).
      const formation = new Map<string, { x: number; y: number }>();
      for (const slot of slots) {
        if (slot.enemyId) formation.set(slot.enemyId, { x: slot.x, y: slot.y });
      }
      const staging = computeStagingTiles(map, logical.x, logical.y, facing);
      waiting.forEach((id, i) => {
        // Park each waiter on a staging tile; if we ran out, stack on the last
        // one (a clump behind the line — still slides forward on promotion).
        const t = staging.length > 0
          ? staging[Math.min(i, staging.length - 1)]
          : { x: logical.x + 2 * (facing === 1 ? 1 : facing === 3 ? -1 : 0),
              y: logical.y + 2 * (facing === 2 ? 1 : facing === 0 ? -1 : 0) };
        formation.set(id, t);
      });
      // Slide EVERY engaged enemy from where it stood into its formation tile
      // (front or back rank) — no snap, no fade-in from nowhere.
      const combatNow = performance.now();
      const nextEnemies = enemies.map((e) => {
        const pos = formation.get(e.id);
        if (!pos) return e;
        // Start the formation slide from where the enemy VISUALLY is right now
        // (continuing any in-flight pursuit slide) — never from a tile it
        // hasn't visibly reached, which would look like a jump.
        let fromX = e.x;
        let fromY = e.y;
        if (e.move) {
          const mt = Math.min(1, (combatNow - e.move.t0) / e.move.duration);
          fromX = e.move.fromX + (e.x - e.move.fromX) * mt;
          fromY = e.move.fromY + (e.y - e.move.fromY) * mt;
        }
        return {
          ...e,
          x: pos.x,
          y: pos.y,
          promotedAt: null,
          move: { fromX, fromY, t0: combatNow, duration: 300 },
        };
      });

      // Ambush → enemies are ordered ahead of the whole party (they reliably
      // strike first); otherwise it's a straight d20 + DEX roll for everyone.
      const turnOrder = buildTurnOrder(party, inFight, surprise ? { enemiesFirst: true } : {});

      // Visual must finish travelling to the (new) logical tile centre even
      // if a step animation was mid-flight when combat triggered. Without
      // this the camera freezes between tiles and the formation appears
      // one extra tile ahead than it actually is.
      const targetVisualX = logical.x + 0.5;
      const targetVisualY = logical.y + 0.5;

      set({
        scene: 'combat',
        pendingEngage: null,
        // Clear any leftover combat statuses from a previous fight.
        party: party.map((c) => ({ ...c, stunned: 0, shield: 0, atkBuff: null })),
        logical: { ...logical, facing },
        enemies: nextEnemies.map((e) => ({ ...e, stunned: 0, poison: null })),
        anim: {
          from: { ...visual },
          to: { x: targetVisualX, y: targetVisualY, angle: to },
          t0: performance.now(),
          duration: 250,
        },
        combat: {
          enemyIds,
          turnOrder,
          activeIdx: 0,
          round: 1,
          surprise,
          log: surprise
            ? [
                { kind: 'crit', text: 'Засада! Враги застали партию врасплох.' },
                { kind: 'round', text: '— Бой начался. Раунд 1 —' },
              ]
            : [{ kind: 'round', text: '— Бой начался. Раунд 1 —' }],
          pending: null,
          awaitingHero: false,
          ended: null,
          vfx: [],
          frontSlots: slots,
          waitingIds: waiting,
          startedAt: performance.now(),
          loot: { gold: 0, xp: 0, items: [], promotions: [] },
        },
        defending: new Set(),
        guarding: {},
      });

      activateCurrentTurn();
    },

    endCombat: () => {
      // Clear combat-transient statuses so wards/buffs don't leak into the
      // dungeon. (Poison/stun on enemies dies with them, but be tidy anyway.)
      const party = get().party;
      set({
        scene: 'dungeon',
        combat: null,
        pendingEngage: null,
        defending: new Set(),
        guarding: {},
        hoveredEnemyId: null,
        party: party ? party.map((c) => ({ ...c, shield: 0, atkBuff: null, stunned: 0 })) : party,
        enemies: get().enemies.map((e) => ({ ...e, stunned: 0, poison: null })),
      });
    },

    setHoveredEnemy: (id) => set({ hoveredEnemyId: id }),
    setHoveredProp: (id) => set({ hoveredPropId: id }),

    /** Abandon the current run and return to the main menu (used after a
     *  party wipe). Combat state is cleared; the save on disk is untouched so
     *  the player can continue from their last campfire rest. */
    returnToMenu: () => {
      set({
        scene: 'start',
        combat: null,
        pendingEngage: null,
        defending: new Set(),
        guarding: {},
        overlay: null,
      });
    },

    performHeroAction: (action, targetEnemyId, guardAllyId) => {
      const s = get();
      if (!s.combat || s.combat.pending || !s.combat.awaitingHero || !s.party) return;
      const ref = s.combat.turnOrder[s.combat.activeIdx];
      if (ref.kind !== 'hero') return;
      const hero = s.party.find((c) => c.id === ref.id);
      if (!hero || hero.status !== 'ok') return;

      const now = performance.now();
      if (action === 'defend') {
        // Defend = guard a chosen ally: brace (×2 defence) and intercept hits
        // aimed at them. Falls back to self-guard if no ally chosen.
        const ally = guardAllyId
          ? s.party.find((c) => c.id === guardAllyId && c.status === 'ok')
          : undefined;
        const protectedId = ally ? ally.id : hero.id;
        const next = new Set(s.defending);
        next.add(hero.id);
        appendLog({
          kind: 'info',
          text: protectedId === hero.id
            ? `${hero.name}: оборона.`
            : `${hero.name} прикрывает ${ally!.name}.`,
        });
        set({ defending: next, guarding: { ...s.guarding, [hero.id]: protectedId } });
        const pending: PendingAction = {
          actor: { kind: 'hero', id: hero.id },
          target: null,
          action: 'defend',
          startedAt: now,
          applyAt: now + 100,
          endAt: now + 350,
          resolved: true,
        };
        set({ combat: { ...get().combat!, pending, awaitingHero: false } });
        return;
      }

      // attack — use the explicitly chosen target if it's a live slotted
      // enemy; otherwise pick front-first (center, then flanks).
      let enemy: Enemy | null = null;
      if (targetEnemyId) {
        const slotted = s.combat!.frontSlots.some((sl) => sl.enemyId === targetEnemyId);
        const chosen = s.enemies.find((e) => e.id === targetEnemyId && e.hp > 0);
        if (slotted && chosen) enemy = chosen;
      }
      if (!enemy) {
        for (const slot of s.combat!.frontSlots) {
          if (!slot.enemyId) continue;
          const candidate = s.enemies.find((e) => e.id === slot.enemyId && e.hp > 0);
          if (candidate) {
            enemy = candidate;
            break;
          }
        }
      }
      if (!enemy) return;
      const pending: PendingAction = {
        actor: { kind: 'hero', id: hero.id },
        target: { kind: 'enemy', id: enemy.id },
        action: 'attack',
        startedAt: now,
        applyAt: now + ACTION_APPLY_MS,
        endAt: now + ACTION_END_MS,
        resolved: false,
      };
      set({ combat: { ...get().combat!, pending, awaitingHero: false } });
    },

    performHeroSpell: (spellId, targetHeroId, targetEnemyId) => {
      const s = get();
      if (!s.combat || s.combat.pending || !s.combat.awaitingHero || !s.party) return;
      const ref = s.combat.turnOrder[s.combat.activeIdx];
      if (ref.kind !== 'hero') return;
      const hero = s.party.find((c) => c.id === ref.id);
      if (!hero || hero.status !== 'ok') return;
      const def = SPELLS[spellId];
      if (!def) return;
      if (!hero.spells.includes(spellId)) return;
      if (!def.classes.includes(hero.classId)) return;
      if (hero.mana < def.manaCost) return;

      // Build target list based on spell.target
      let target: PendingAction['target'] = null;
      let targets: PendingAction['targets'] = undefined;
      if (def.target === 'enemy') {
        const enemyId = targetEnemyId ??
          s.combat.frontSlots.find((sl) => {
            if (!sl.enemyId) return false;
            const e = s.enemies.find((x) => x.id === sl.enemyId);
            return e && e.hp > 0;
          })?.enemyId;
        if (!enemyId) return;
        target = { kind: 'enemy', id: enemyId };
      } else if (def.target === 'aoe-enemies') {
        const enemyRefs: { kind: 'enemy'; id: string }[] = [];
        for (const sl of s.combat.frontSlots) {
          if (!sl.enemyId) continue;
          const e = s.enemies.find((x) => x.id === sl.enemyId);
          if (e && e.hp > 0) enemyRefs.push({ kind: 'enemy', id: e.id });
        }
        if (enemyRefs.length === 0) return;
        targets = enemyRefs;
      } else if (def.target === 'ally') {
        const heroId = targetHeroId ?? hero.id;
        const ally = s.party.find((c) => c.id === heroId);
        if (!ally || ally.status === 'dead') return;
        target = { kind: 'hero', id: ally.id };
      } else if (def.target === 'all-allies') {
        const allyRefs = s.party
          .filter((c) => c.status !== 'dead')
          .map((c) => ({ kind: 'hero' as const, id: c.id }));
        if (allyRefs.length === 0) return;
        targets = allyRefs;
      } else if (def.target === 'dead-ally') {
        // Revive — must pick a downed (unconscious/dead) ally.
        if (!targetHeroId) return;
        const ally = s.party.find((c) => c.id === targetHeroId);
        if (!ally || ally.status === 'ok') return;
        target = { kind: 'hero', id: ally.id };
      } else if (def.target === 'self') {
        target = { kind: 'hero', id: hero.id };
      }

      const now = performance.now();
      // Deduct mana immediately so the bar updates the moment the cast is committed.
      set((cur) => ({
        party: cur.party!.map((c) =>
          c.id === hero.id ? { ...c, mana: Math.max(0, c.mana - def.manaCost) } : c,
        ),
      }));

      // Fire VFX (projectile + on-impact burst) RIGHT NOW so the trail starts
      // flying immediately. Damage application is deferred via applyAt to
      // match the moment the projectile lands — so target HP drops precisely
      // when the impact burst spawns.
      const projectileMs = getSpellProjectileMs(spellId);
      const refsForVfx: { kind: 'hero' | 'enemy'; id: string }[] = targets
        ? targets
        : target
          ? [target]
          : [];
      fireSpellParticles(spellId, refsForVfx, hero.id);

      const pending: PendingAction = {
        actor: { kind: 'hero', id: hero.id },
        target,
        targets,
        action: 'cast',
        spellId,
        startedAt: now,
        // Apply damage just as the projectile lands (or after the standard
        // melee animation delay for instant spells).
        applyAt: now + Math.max(ACTION_APPLY_MS, projectileMs + 60),
        endAt:   now + Math.max(ACTION_END_MS, projectileMs + 360),
        resolved: false,
      };
      set({ combat: { ...get().combat!, pending, awaitingHero: false } });
    },

    useConsumable: (itemId, heroId) => {
      const s = get();
      if (!s.party || s.combat) return false; // combat goes through performHeroItem
      const stack = s.inventory.find((st) => st.itemId === itemId);
      if (!stack || stack.count < 1) return false;
      const def = ITEMS[itemId];
      if (!def.consumeEffect) return false;
      const target = s.party.find((c) => c.id === heroId);
      if (!target || target.status === 'dead') return false;
      const { kind, amount } = def.consumeEffect;
      // Don't let the player waste a charge on a full bar.
      if (kind === 'heal-hp' && target.hp >= target.hpMax) return false;
      if (kind === 'heal-mana' && (target.manaMax === 0 || target.mana >= target.manaMax)) return false;
      set((cur) => ({
        inventory: cur.inventory
          .map((st) => (st.itemId === itemId ? { ...st, count: st.count - 1 } : st))
          .filter((st) => st.count > 0),
        party: cur.party!.map((c) => {
          if (c.id !== heroId) return c;
          return kind === 'heal-hp'
            ? { ...c, hp: Math.min(c.hpMax, c.hp + amount) }
            : { ...c, mana: Math.min(c.manaMax, c.mana + amount) };
        }),
      }));
      return true;
    },

    learnSpell: (itemId, heroId) => {
      const s = get();
      if (!s.party || s.combat) return { ok: false, text: 'Не во время боя.' };
      const stack = s.inventory.find((st) => st.itemId === itemId);
      if (!stack || stack.count < 1) return { ok: false, text: 'Свитка нет.' };
      const def = ITEMS[itemId];
      const spellId = def.teachesSpell;
      if (!spellId) return { ok: false, text: 'Это не свиток заклинания.' };
      const spell = SPELLS[spellId];
      const hero = s.party.find((c) => c.id === heroId);
      if (!hero || hero.status === 'dead') return { ok: false, text: 'Недоступный герой.' };
      if (!spell.classes.includes(hero.classId)) {
        return { ok: false, text: `${hero.name} не из тех, кто читает такие свитки.` };
      }
      if (hero.spells.includes(spellId)) {
        return { ok: false, text: `${hero.name} уже знает «${spell.name}».` };
      }
      consumeOneItem(itemId);
      set({
        party: get().party!.map((c) =>
          c.id === heroId ? { ...c, spells: [...c.spells, spellId] } : c,
        ),
      });
      return { ok: true, text: `${hero.name} изучает «${spell.name}»!` };
    },

    performHeroItem: (itemId, targetHeroId) => {
      const s = get();
      if (!s.combat || s.combat.pending || !s.combat.awaitingHero || !s.party) return;
      const ref = s.combat.turnOrder[s.combat.activeIdx];
      if (ref.kind !== 'hero') return;
      const hero = s.party.find((c) => c.id === ref.id);
      if (!hero || hero.status !== 'ok') return;
      const stack = s.inventory.find((st) => st.itemId === itemId);
      if (!stack || stack.count < 1) return;
      const itemDef = ITEMS[itemId];
      if (!itemDef.consumeEffect) return;
      const target = s.party.find((c) => c.id === targetHeroId);
      if (!target || target.status === 'dead') return;

      // Consume item from inventory immediately
      set((cur) => ({
        inventory: cur.inventory
          .map((st) => st.itemId === itemId ? { ...st, count: st.count - 1 } : st)
          .filter((st) => st.count > 0),
      }));

      // Apply effect
      const { kind, amount } = itemDef.consumeEffect;
      const now = performance.now();
      if (kind === 'heal-hp') {
        applyHealToHero(targetHeroId, amount);
        appendLog({ kind: 'heal', text: `${hero.name} применяет ${itemDef.name} на ${target.name}: +${amount} HP.` });
        pushVfx({ kind: 'number', id: vfxId(), text: `+${amount}`, tone: 'dmg', target: { kind: 'hero', partyIdx: s.party.findIndex((c) => c.id === targetHeroId) }, t0: now });
      } else if (kind === 'heal-mana') {
        set((cur) => ({
          party: cur.party!.map((c) =>
            c.id === targetHeroId ? { ...c, mana: Math.min(c.manaMax, c.mana + amount) } : c,
          ),
        }));
        appendLog({ kind: 'heal', text: `${hero.name} применяет ${itemDef.name} на ${target.name}: +${amount} маны.` });
        pushVfx({ kind: 'number', id: vfxId(), text: `+${amount}M`, tone: 'dmg', target: { kind: 'hero', partyIdx: s.party.findIndex((c) => c.id === targetHeroId) }, t0: now });
      }

      // Item use costs the turn (instant, no animation)
      const pending: PendingAction = {
        actor: { kind: 'hero', id: hero.id },
        target: { kind: 'hero', id: targetHeroId },
        action: 'use-item',
        startedAt: now,
        applyAt: now + 100,
        endAt: now + 400,
        resolved: true,
      };
      set({ combat: { ...get().combat!, pending, awaitingHero: false } });
    },

    tickCombat: (now) => {
      const s = get();
      if (!s.combat || s.combat.ended) return;
      pruneVfx(now);
      checkSlotPromotion(now);
      const p = get().combat?.pending;
      if (!p) return;

      if (!p.resolved && now >= p.applyAt) {
        resolvePending();
      }
      if (now >= p.endAt) {
        set((st) => ({
          enemies: st.enemies.map((e) =>
            e.hp > 0 && (e.state === 'hit' || e.state === 'attack')
              ? { ...e, state: 'idle' }
              : e,
          ),
        }));
        set({ combat: { ...get().combat!, pending: null } });
        advanceTurn();
      }
    },
  };
});

/** How far the minimap reveals around the party — roughly the line-of-sight
 *  range the player perceives in the 3D view. */
const REVEAL_RADIUS = 10;

/** Reveal tiles in line-of-sight up to REVEAL_RADIUS: cast rays from the
 *  party to the perimeter of the radius box, marking tiles until a wall
 *  blocks the view (the blocking wall itself is revealed). Corridors open up
 *  far ahead, but rooms behind walls stay hidden. */
function markVisited(visited: Set<number>, map: GameMap, x: number, y: number) {
  const R = REVEAL_RADIUS;
  visited.add(y * map.width + x);
  const cast = (tx: number, ty: number) => {
    const dx = tx - x;
    const dy = ty - y;
    const dist = Math.hypot(dx, dy);
    const steps = Math.max(1, Math.ceil(dist * 2));
    let lastKey = -1;
    for (let s = 0; s <= steps; s++) {
      const t = s / steps;
      const cx = Math.round(x + dx * t);
      const cy = Math.round(y + dy * t);
      if (cx < 0 || cy < 0 || cx >= map.width || cy >= map.height) break;
      if (Math.hypot(cx - x, cy - y) > R + 0.5) break;
      const key = cy * map.width + cx;
      if (key !== lastKey) {
        visited.add(key);
        lastKey = key;
        if (map.tiles[key] === 'wall') break; // see the wall, nothing beyond
      }
    }
  };
  // Cast a ray to every cell on the perimeter of the RxR box.
  for (let i = -R; i <= R; i++) {
    cast(x + i, y - R);
    cast(x + i, y + R);
    cast(x - R, y + i);
    cast(x + R, y + i);
  }
}

import { create } from 'zustand';
import type { GameMap } from '../world/map';
import { hasLineOfSight } from '../world/los';
import type { Character } from '../party/character';
import type { Enemy } from '../world/enemy';
import type { EnemyState, EnemyActionKind, EnemyActionGuard, EnemyType, EnemyMilestone } from '../data/enemies';
import { ENEMIES, rollEnemyLoot } from '../data/enemies';
import { monsterActionAbilitySfxId } from '../data/audio-catalog';
import { makeEnemy } from '../world/enemy';
import type { Prop } from '../world/prop';
import { makeProp } from '../world/prop';
import type { Npc } from '../world/npc';
import { makeNpc } from '../world/npc';
import { NPCS } from '../data/npcs';
import type { DialogueSpeaker, DialogueEffect } from '../data/dialogues';
import { DIALOGUES, condMet } from '../data/dialogues';
import type { InventoryStack, ItemId, EquipSlot } from '../data/items';
import { ITEMS, ASPECT_LABEL, goldCount, mergeLegacyGold, rollGoldTheft } from '../data/items';
import { rollChestLoot } from '../data/props';
import { rollBayunShop, type ShopOffer } from '../data/shop';
import { canSellToVendor, partyBuyPrice, partySellPrice } from '../data/economy';
import { rollSkill, skillCheckResult, bestRogue, bestBruiser, LOCK_DC, TRAP_DC, FORCE_DC, DOOR_LOCK_DC, type SkillCheckResult } from '../data/skills';
import { rollDice } from '../combat/dice';
import { ACTION_APPLY_MS, ACTION_END_MS, CHARGE_BACK_LUNGE, CHARGE_BACK_MS, CHARGE_PUMP_MS, CHARGE_STRIKE_LUNGE } from '../combat/timing';
import { playSfx, playHeroHurtSfx, playHeroKoSfx, playMonsterAbilitySfx, playMonsterActionAbilitySfx, playMonsterAttackSfx, playEnemyHurtSfx, playSpellSfx, playHeroSwingSfx, warmSfxId, fadeOutDungeonPresenceSfx } from './audio';
import { beginVictoryStinger, beginWipeStinger, playVictoryLootGain, resetAudioFlow } from './audio-flow';
import { startHitKick, startSecretSlideFeel } from './cameraFeel';
import { useSettings } from './settings';
import { respawnCurrentMapAfterRest } from './rest-respawn';
import { applyOpenedSecrets,
  cellOccupied,
  secretKey,
  slideDirForSecretWall,
  syncLeverWallDecals,
} from './secret-passage';
import { clearGrilleEyeSchedules } from '../world/grille-eyes';
import {
  beginPlaytestSession,
  endPlaytestSession,
  logPlaytestCutsceneEnd,
  logPlaytestMapEnter,
  logPlaytestCombatStart,
  logPlaytestCombatEnd,
  logPlaytestCampfire,
  logPlaytestQuest,
  logPlaytestChest,
  logPlaytestDemoComplete,
  logPlaytestShopOpen,
  logPlaytestShopClose,
  logPlaytestShopDeal,
  logPlaytestEquip,
  logPlaytestUnequip,
  logPlaytestLevelUp,
  isPlaytestTelemetryActive,
  hasPlaytestLog,
} from '../playtest';

/** Chest-trap damage dice — sprung on every conscious hero.
 *  3d6 (avg ~10.5) — bites hard, especially mages; rewards disarming. */
const TRAP_DICE = { n: 3, d: 6 };
/** Beat after the lid flips open before the loot modal. */
const CHEST_OPEN_REVEAL_MS = 500;
/** After the loot modal closes, keep visible loot in the chest this long
 *  before fading to the empty open sprite. */
const CHEST_LOOT_VANISH_MS = 1200;
/** After dismissing the chest prompt, wait so the exit anim clears and the
 *  closed lid is visible before flipping to the open sprite. */
const CHEST_OPEN_AFTER_PROMPT_MS = 200;
let chestHaulTimer = 0;
let chestLootVanishTimer = 0;

function clearChestTimers() {
  window.clearTimeout(chestHaulTimer);
  window.clearTimeout(chestLootVanishTimer);
  chestHaulTimer = 0;
  chestLootVanishTimer = 0;
}
import type { QuestProgress } from '../data/quests';
import { QUESTS } from '../data/quests';
import { canEquip, placeEquip, effectiveStats, effectiveAttr, recomputeMaxes, applyLevelUp, XP_FOR_LEVEL, defaultRow, makeCharacter, statusResistTurns, STAT_HARD_CAP, mainWeapon, offhandWeapon, withStarterGear, heroSwingStyle } from '../party/character';
import type { Attribute } from '../data/classes';
import type { SpellId } from '../data/spells';
import { SPELLS, rollSpellEffect } from '../data/spells';
import type { ClassId } from '../data/classes';
import { CLASSES } from '../data/classes';
import {
  playSpellVfx,
  spellLight,
  fireSummonVfx,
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
  ChargePhase,
  PendingAction,
  HeroAction,
  LevelUpDiff,
} from '../combat/types';
import type { VfxEffect } from '../combat/vfx';
import { DEATH_HOLD_MS, vfxDuration, vfxId } from '../combat/vfx';
import type { Floater } from '../combat/floaters';
import { floaterId, floaterLifetime } from '../combat/floaters';
import { createUiSlice, type UiSlice } from './slices/ui';
import type { DamageFx, DamageType } from '../combat/damage';
import { DAMAGE_FX_MS, damageFxId, resistMultiplier, resistSuffix } from '../combat/damage';
import { isCardinallyAdjacent, isCombatAdjacent, expandCombatCluster } from '../world/adjacency';
import { tileAt } from '../world/map';
import { buildMap, doorTargetFor, leverTargetFor, type MapId } from '../world/maps';
import {
  buildTurnOrder,
  pickEnemyTarget,
  rollAttack,
  getResist,
  activeManaTax,
} from '../combat/engine';
import { clearSave, loadSave, writeSave } from './save';
import { matchTriggers, firedKey, type TriggerEvent } from './triggers';
import {
  MARK_DAMAGE_BONUS,
  MARK_HIT_BONUS,
  MARK_TURNS,
  applyCleanse,
  heroHasCleanableAilment,
  mergeCurseIntoAtkBuff,
} from '../data/combat-skills';
import {
  BESTIARY_FIELDS,
  type BestiaryField,
  type BestiaryKnowledge,
  isTypeFullyKnown,
  pickRandomLockedField,
  withUnlockedField,
  fieldLabel,
  fieldValue,
} from '../data/bestiary';

function parseBestiarySave(raw: Record<string, string[]> | undefined): BestiaryKnowledge {
  if (!raw) return {};
  const allowed = new Set<string>(BESTIARY_FIELDS);
  const out: BestiaryKnowledge = {};
  for (const [type, fields] of Object.entries(raw)) {
    if (!Array.isArray(fields)) continue;
    const cleaned: BestiaryField[] = [];
    for (const f of fields) {
      // Legacy unlock id from early Inspect pass.
      const id = f === 'accuracy' ? 'dodge' : f;
      if (allowed.has(id) && !cleaned.includes(id as BestiaryField)) {
        cleaned.push(id as BestiaryField);
      }
    }
    if (cleaned.length > 0) out[type as EnemyType] = cleaned;
  }
  return out;
}

function serializeBestiary(knowledge: BestiaryKnowledge): Record<string, string[]> {
  const out: Record<string, string[]> = {};
  for (const [type, fields] of Object.entries(knowledge)) {
    if (fields && fields.length > 0) out[type] = [...fields];
  }
  return out;
}

export type Scene = 'start' | 'creation' | 'dungeon' | 'combat' | 'map-editor' | 'sound-tool';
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

/** Snap facing toward a world tile — same rule as combat entry orientation. */
export function facingToward(fromX: number, fromY: number, toX: number, toY: number): Facing {
  const cdx = toX - fromX;
  const cdy = toY - fromY;
  if (Math.abs(cdx) >= Math.abs(cdy)) return (cdx >= 0 ? 1 : 3) as Facing;
  return (cdy > 0 ? 2 : 0) as Facing;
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

export interface GameState extends UiSlice {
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
  /** NPC talk queued until the party finishes stepping / turning toward them. */
  pendingNpcTalk: string | null;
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
  /** Secret passage toast (lever pull / blocked close). */
  lastSecretAt: number | null;
  lastSecretSummary: string | null;
  /** Structured loot modal (chest) — same haul UI as victory; suppresses loot toast. */
  lootHaul: { gold: number; items: InventoryStack[]; chestId?: string } | null;
  clearLootHaul: () => void;
  /** Chest lid just opened — wait for sprite beat before showing lootHaul. */
  chestOpeningId: string | null;
  /** Level-up celebration after combat (or quest XP) — portraits + deltas + free points. */
  pendingLevelUpOffer: LevelUpDiff[] | null;
  dismissLevelUpOffer: () => void;
  /** Always-on hero-damage feedback events (combat hits, traps, hazards). */
  damageFx: DamageFx[];
  pruneDamageFx: (now: number) => void;
  /** Unified floating combat numbers (hero + enemy, in & out of combat). */
  floaters: Floater[];
  pruneFloaters: (now: number) => void;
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
  /** NPC currently hovered in the dungeon — silhouette highlight. */
  hoveredNpcId: string | null;
  setHoveredNpc: (id: string | null) => void;
  /** When non-null, a door prompt modal is open. Movement is blocked. */
  doorPropId: string | null;
  /** Which map is currently loaded — used by door logic to look up
   *  destination links. */
  currentMapId: MapId;
  /** Per-map world snapshots (enemies / props / explored tiles / open secrets)
   *  cached when the party leaves a room. */
  mapStates: Record<
    string,
    {
      enemies: Enemy[];
      props: Prop[];
      npcs: Npc[];
      visited: Set<number>;
      openedSecrets: Set<string>;
    }
  >;
  /** Open secret-wall keys ("x,y") on the current map. */
  openedSecrets: Set<string>;
  /** Bump into a lever wall cell — toggle its linked secret wall. */
  toggleLeverAt: (x: number, y: number) => void;
  /** Big on-screen announcement when an enemy uses a special ability. Keyed by
   *  `id` so the banner component remounts and replays its animation. */
  /** Short FIFO queue of enemy special-ability shouts (РАЗМАХ / ПРИЗЫВ / …),
   *  so two specials in a row each get read. The banner shows the front item
   *  for a min hold, then `dismissSpecialBanner` pops it. */
  specialBanners: { id: number; text: string }[];
  dismissSpecialBanner: (id: number) => void;
  /** World NPCs on the current map. */
  npcs: Npc[];
  /** Mage Inspect unlocks — permanent per EnemyType (GDD §5). */
  bestiaryKnowledge: BestiaryKnowledge;
  /** Single persistent world-flag store (dialogue / events / cutscenes / shop /
   *  quests-side-channel). Drives reactivity, "once", and trigger conditions.
   *  CONVENTION — namespaced dotted keys: `event.<name>` (golem-slain),
   *  `quest.<id>.<step>`, `cutscene.<id>.seen`, `npc.<id>.<state>`,
   *  `shop.<id>.<state>`. Keep this the ONLY string-flag bag; structured
   *  progress (e.g. QuestProgress) stays in its own typed store. */
  worldFlags: Set<string>;
  /** Set a world flag (idempotent). Use namespaced keys (see `worldFlags`). */
  setWorldFlag: (flag: string) => void;
  /** Read a world flag. */
  hasWorldFlag: (flag: string) => boolean;
  /** Cutscene id queued by a trigger, awaiting the cutscene overlay (Этап 2).
   *  null = nothing pending. */
  pendingCutscene: string | null;
  /** Queue a cutscene by id (intro, region beats, …) for the overlay to play. */
  playCutscene: (id: string) => void;
  /** Dismiss the queued cutscene (overlay calls this when the player closes it). */
  dismissCutscene: () => void;
  /** Post-demo modal after the outro cutscene (playtest export prompt). */
  pendingDemoComplete: boolean;
  finishDemoComplete: () => void;
  /** Active conversation, or null. `history` is the running transcript. */
  dialogue: {
    npcId: string;
    nodeId: string;
    history: { speaker: DialogueSpeaker | 'player'; text: string }[];
  } | null;
  /** Open a conversation with an NPC (tap / contact / proximity). */
  interactNpc: (npcId: string) => void;
  /** Pick option `idx` of the current dialogue node (original index). */
  chooseDialogueOption: (idx: number) => void;
  closeDialogue: () => void;
  /** Bayun vendor UI (null = closed). */
  shopVendorId: string | null;
  bayunShop: ShopOffer[];
  shopRestockCount: number;
  openShop: (vendorId: string) => void;
  closeShop: () => void;
  buyFromShop: (itemId: ItemId) => { ok: boolean; text: string };
  sellToVendor: (itemId: ItemId) => { ok: boolean; text: string };
  /** Batch sell staged stacks at vendor rates. */
  commitShopSell: (staged: Partial<Record<ItemId, number>>) => { ok: boolean; text: string };
  /** Batch buy staged stacks from current vendor stock. */
  commitShopBuy: (staged: Partial<Record<ItemId, number>>) => { ok: boolean; text: string };
  /** Atomic sell + buy staged stacks (BG-style deal). */
  commitShopDeal: (
    stagedSell: Partial<Record<ItemId, number>>,
    stagedBuy: Partial<Record<ItemId, number>>,
  ) => { ok: boolean; text: string };
  refreshBayunShop: () => void;

  setParty: (party: Character[]) => void;
  setMap: (map: GameMap) => void;
  init: (map: GameMap, mapId?: MapId) => void;
  /** One overworld enemy "turn": aggro on sight, hunters step toward the party,
   *  and combat auto-triggers on interception. `tickWeight` scales pursuit
   *  speed for this action (1 = a full step, 0.5 = a quick turn-in-place). */
  enemyAggroStep: (tickWeight?: number) => void;
  initTestRoom: (map: GameMap, mapId?: MapId) => void;
  loadFromSave: () => boolean;
  /** Wipe with no campfire save: same party + bag, fresh m1-entry, quests reset. */
  restartRunWithParty: () => void;
  addItems: (stacks: InventoryStack[], opts?: { silent?: boolean }) => void;
  openChest: (propId: string) => boolean;
  /** Smash a locked/jammed chest open by force (strongest member, STR check).
   *  Always available so a chest is never permanently lost; an armed trap
   *  still springs. */
  forceChest: (propId: string) => SkillCheckResult;
  /** Apply a deferred skill-check result after the modal strip finishes. */
  resolveSkillCheck: (result: SkillCheckResult) => void;
  /** Chest-interaction modal (locked/trapped chests). */
  chestPromptId: string | null;
  promptChest: (propId: string) => void;
  closeChestPrompt: () => void;
  /** Campfire rest/save modal. */
  campfirePromptId: string | null;
  promptCampfire: (propId: string) => void;
  closeCampfirePrompt: () => void;
  /** Short rest-beat vignette after «Отдохнуть» — holds campfire id until restParty runs. */
  restBeatCampfireId: string | null;
  beginRestBeat: (propId: string) => boolean;
  clearRestBeat: () => void;
  pickLock: (propId: string) => SkillCheckResult;
  disarmTrap: (propId: string) => SkillCheckResult;
  promptDoor: (propId: string) => void;
  closeDoorPrompt: () => void;
  /** Open an unlocked, non-quest door (or traverse a map portal). */
  openDoor: (propId: string) => void;
  /** Open with a key: silver key for normal locked doors, the unique key for
   *  quest doors. Consumes the key. */
  unlockDoor: (propId: string) => { ok: boolean; text: string };
  /** Rogue picks a normal locked door (chance; jams on failure). */
  pickDoorLock: (propId: string) => SkillCheckResult;
  /** Strongest member bashes a normal locked door open (chance, retryable). */
  bashDoor: (propId: string) => SkillCheckResult;
  equipItem: (heroId: string, itemId: ItemId, hand?: 'leftHand' | 'rightHand') => boolean;
  unequipSlot: (heroId: string, slot: EquipSlot) => boolean;
  markItemSeen: (itemId: ItemId) => void;
  setLogical: (next: Logical) => void;
  startAnim: (toX: number, toY: number, toAngle: number, duration: number) => void;
  tickAnim: (now: number) => void;
  restParty: () => boolean;

  startCombat: (enemyIds: string[], faceX: number, faceY: number, opts?: {
    labMode?: boolean;
    labKind?: 'spell' | 'enemy';
  }) => void;
  /** Frozen combat to preview all spell VFX + SFX. */
  startSpellLab: () => void;
  /** Frozen combat to preview enemies (sprites, attacks, ability/hit/crit SFX). */
  startEnemyLab: () => void;
  endCombat: () => void;
  returnToMenu: (reason?: string) => void;
  setHoveredEnemy: (id: string | null) => void;
  /** Spend one banked free characteristic point on `attr`. */
  spendCharacteristicPoint: (heroId: string, attr: Attribute) => void;
  setHoveredProp: (id: string | null) => void;
  performHeroAction: (action: HeroAction, targetEnemyId?: string, guardAllyId?: string) => void;
  /** guardianId → protected allyId. The guardian intercepts hits on the ally. */
  guarding: Record<string, string>;
  performHeroSpell: (spellId: SpellId, targetHeroId?: string, targetEnemyId?: string) => void;
  /** Lab: make this hero the active actor (heroes-only turn order). */
  setLabCaster: (heroId: string) => void;
  /** Enemy Lab: swap the foe in a front slot for another type. */
  labSetFrontEnemy: (slotIndex: number, type: EnemyType) => void;
  /** Enemy Lab: queue that foe's basic attack (lunge + SFX + hit on a hero). */
  labEnemyAttack: (enemyId: string) => void;
  /** Enemy Lab: queue a chosen special (or ability SFX if none). */
  labEnemyAbility: (enemyId: string, actionKind?: EnemyActionKind) => void;
  /** Enemy Lab: preview impact SFX/VFX on a foe (optional crit scream). */
  labStrikeEnemy: (enemyId: string, crit?: boolean) => void;
  performHeroItem: (itemId: ItemId, targetHeroId: string) => void;
  /** Use a consumable outside combat (heal HP/mana). Returns false if wasted. */
  useConsumable: (itemId: ItemId, heroId: string) => boolean;
  /** Read a spell-scroll to teach its spell to an eligible caster (consumes it). */
  learnSpell: (itemId: ItemId, heroId: string) => { ok: boolean; text: string };
  tickCombat: (now: number) => void;
}

/** Monotonic id for quest toasts so the ToastHost can tell new ones apart. */
let questToastSeq = 0;

/** Monotonic id for the enemy-special banner so it remounts/replays. */
let specialBannerSeq = 0;

/** Enemy Lab only — clear stuck `hit` pose after labStrikeEnemy. */
let labHitResetTimer = 0;

/** Turn-in-place before NPC dialogue — matches combat entry (`startCombat`). */
const TURN_TO_NPC_MS = 250;

/** BFS / greedy one step from (sx,sy) toward (tx,ty) over walkable floor tiles,
 *  avoiding `blocked` tiles (other enemies). Returns the next tile to move onto,
 *  or null if unreachable / already combat-adjacent (engage, don't step).
 *
 *  Prefers a greedy close that reduces Chebyshev distance (so hunters walk IN
 *  rather than strafing parallel when the player sidesteps). Falls back to BFS
 *  only when every improving neighbor is blocked (path around a wall). */
function bfsStepToward(
  map: GameMap,
  sx: number,
  sy: number,
  tx: number,
  ty: number,
  blocked: Set<number>,
): { x: number; y: number } | null {
  if (isCombatAdjacent(sx, sy, tx, ty)) return null;

  const key = (x: number, y: number) => y * map.width + x;
  const distScore = (x: number, y: number) => {
    const dx = Math.abs(x - tx);
    const dy = Math.abs(y - ty);
    // Chebyshev primary — closes the gap instead of sliding sideways;
    // Manhattan breaks remaining ties.
    return Math.max(dx, dy) * 1000 + (dx + dy);
  };
  const hereScore = distScore(sx, sy);

  // Greedy: best orthogonal neighbor that strictly improves the score.
  let greedy: { x: number; y: number } | null = null;
  let greedyScore = hereScore;
  for (const [dx, dy] of [[0, -1], [0, 1], [-1, 0], [1, 0]] as const) {
    // N/S before E/W — when scores tie after Chebyshev, prefer closing the
    // forward axis the player usually cares about in corridors.
    const nx = sx + dx;
    const ny = sy + dy;
    if (nx === tx && ny === ty) return null; // would land on party — engage
    if (tileAt(map, nx, ny) !== 'floor') continue;
    if (blocked.has(key(nx, ny))) continue;
    const sc = distScore(nx, ny);
    if (sc < greedyScore) {
      greedyScore = sc;
      greedy = { x: nx, y: ny };
    }
  }
  if (greedy) return greedy;

  // No improving step (walled in on the direct approaches) — BFS around.
  const start = key(sx, sy);
  const goal = key(tx, ty);
  const prev = new Map<number, number>();
  const seen = new Set<number>([start]);
  let queue: [number, number][] = [[sx, sy]];
  let found = false;
  while (queue.length && !found) {
    const next: [number, number][] = [];
    for (const [x, y] of queue) {
      for (const [dx, dy] of [[0, -1], [0, 1], [-1, 0], [1, 0]] as const) {
        const nx = x + dx, ny = y + dy;
        const k = key(nx, ny);
        if (seen.has(k)) continue;
        if (nx === tx && ny === ty) { prev.set(k, key(x, y)); found = true; break; }
        if (tileAt(map, nx, ny) !== 'floor') continue;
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
  let cur = goal;
  let step = goal;
  while (prev.get(cur) !== start && prev.has(cur)) {
    step = cur;
    cur = prev.get(cur)!;
  }
  step = prev.get(cur) === start ? cur : step;
  const fx = step % map.width;
  const fy = Math.floor(step / map.width);
  if (fx === tx && fy === ty) return null;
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

  /** Add a floating number/text. `seq` staggers multi-hit on the same target. */
  function pushFloater(f: Omit<Floater, 'id' | 't0' | 'seq'> & { seq?: number; t0?: number }) {
    const floater: Floater = {
      ...f,
      id: floaterId(),
      seq: f.seq ?? 0,
      t0: f.t0 ?? performance.now(),
    };
    set({ floaters: [...get().floaters, floater] });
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
      damageHero(c.id, rollDice(TRAP_DICE), 'physical');
    }
  }

  /** Open a chest for real: spring an armed trap, roll loot, mark it opened.
   *  Shared by the safe-open path and the brute-force path so the trap can
   *  never be bypassed. Callers gate on locked/jammed/strength beforehand.
   *  Opening from the chest prompt defers the lid sprite so the modal can
   *  exit first; contact opens flip immediately. */
  function revealChest(prop: Prop) {
    const fromPrompt = get().chestPromptId === prop.id;
    const deferMs = fromPrompt ? CHEST_OPEN_AFTER_PROMPT_MS : 0;
    clearChestTimers();

    // Dismiss prompt first (exit anim) while the lid stays closed.
    if (fromPrompt) {
      set({
        chestPromptId: null,
        hoveredPropId: null,
        chestOpeningId: prop.id,
        lootHaul: null,
      });
    }

    const flipOpen = () => {
      // Re-read: disarm/lock state may have changed while the prompt was up.
      const live = get().props.find((p) => p.id === prop.id);
      if (!live || live.type !== 'chest' || live.opened) {
        set({ chestOpeningId: null });
        return;
      }
      if (live.trapped && !live.disarmed) springTrap();
      const loot = rollChestLoot(live.lootTier);
      const goldGain = loot.gold[0];
      playSfx('chest_open');
      set((s) => ({
        props: s.props.map((p) =>
          p.id === live.id ? { ...p, opened: true, disarmed: true } : p,
        ),
        hoveredPropId: null,
        chestOpeningId: live.id,
        lootHaul: null,
      }));
      // Silent grant — modal appears after the open beat (see timer below).
      const stacks: InventoryStack[] = [
        ...(goldGain > 0 ? [{ itemId: 'gold' as const, count: goldGain }] : []),
        ...loot.items,
      ];
      if (stacks.length > 0) get().addItems(stacks, { silent: true });
      logPlaytestChest(
        get().currentMapId,
        live.lootTier,
        loot.items.length,
        goldGain,
      );
      if (goldGain > 0) {
        set({
          lastGoldGainAt: performance.now(),
          lastGoldGainAmount: goldGain,
        });
      }
      const haul =
        goldGain > 0 || loot.items.length > 0
          ? {
              gold: goldGain,
              items: loot.items.map((s) => ({ ...s })),
              chestId: live.id,
            }
          : null;
      chestHaulTimer = window.setTimeout(() => {
        set({
          chestOpeningId: null,
          ...(haul ? { lootHaul: haul } : {}),
        });
        if (haul) playSfx('loot_gain');
        if (!haul) {
          chestLootVanishTimer = window.setTimeout(() => {
            set((s) => ({
              props: s.props.map((p) =>
                p.id === live.id ? { ...p, looted: true } : p,
              ),
            }));
          }, CHEST_LOOT_VANISH_MS);
        }
      }, CHEST_OPEN_REVEAL_MS);
      // Quest hook: the trapped chest is the side quest's hidden cache.
      if (live.trapped) get().completeQuest('hidden-cache');
    };

    if (deferMs > 0) {
      chestHaulTimer = window.setTimeout(flipOpen, deferMs);
    } else {
      flipOpen();
    }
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
    playSfx('door_open');
    clearGrilleEyeSchedules(currentMapId);
    // Map portal: keep party HP/mana/inventory/gold/equipment/spells/xp — only
    // the world (map, enemies, props, visited) gets swapped.
    const cur = get();
    // Snapshot the room we're leaving so its state survives the round-trip
    // (killed enemies stay dead, opened/looted chests stay open).
    const mapStates = {
      ...cur.mapStates,
      [currentMapId]: {
        enemies: cur.enemies,
        props: cur.props,
        npcs: cur.npcs,
        visited: cur.visited,
        openedSecrets: new Set(cur.openedSecrets),
      },
    };

    const newMap = buildMap(target.mapId);
    const cached = mapStates[target.mapId];
    let enemies: Enemy[];
    let newProps: Prop[];
    let npcs: Npc[];
    let visited: Set<number>;
    let openedSecrets: Set<string>;
    if (cached) {
      // Returning to a visited room — restore its remembered state.
      enemies = cached.enemies;
      newProps = cached.props;
      npcs = cached.npcs;
      visited = new Set(cached.visited);
      openedSecrets = new Set(cached.openedSecrets ?? []);
    } else {
      enemies = newMap.enemySpawns.map((s) => makeEnemy(s.type, s.x, s.y));
      npcs = newMap.npcSpawns.map((s) => makeNpc(s.type, s.x, s.y));
      newProps = newMap.propSpawns.map((s) =>
        makeProp(s.type, s.x, s.y, {
          locked: s.locked,
          trapped: s.trapped,
          doorLocked: s.doorLocked,
          questDoor: s.questDoor,
          keyId: s.keyId,
        }),
      );
      visited = new Set<number>();
      openedSecrets = new Set();
    }
    applyOpenedSecrets(newMap, openedSecrets);
    syncLeverWallDecals(newMap, target.mapId, openedSecrets, newProps, leverTargetFor);
    markVisited(visited, newMap, target.exitX, target.exitY);
    logPlaytestMapEnter(currentMapId, target.mapId);
    set({
      currentMapId: target.mapId,
      mapStates,
      map: newMap,
      enemies,
      npcs,
      props: newProps,
      openedSecrets,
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
      pendingNpcTalk: null,
      defending: new Set(),
      guarding: {},
      doorPropId: null,
      dialogue: null,
    });
  }

  function spendGold(amount: number): boolean {
    const purse = goldCount(get().inventory);
    if (purse < amount) return false;
    set({
      inventory: get().inventory
        .map((st) => (st.itemId === 'gold' ? { ...st, count: st.count - amount } : st))
        .filter((st) => st.count > 0),
      gold: purse - amount,
    });
    return true;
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

  function equippedItemCounts(): Map<ItemId, number> {
    const m = new Map<ItemId, number>();
    const party = get().party;
    if (!party) return m;
    for (const hero of party) {
      for (const id of Object.values(hero.equipment)) {
        if (id) m.set(id, (m.get(id) ?? 0) + 1);
      }
    }
    return m;
  }

  function sellableInventoryCount(itemId: ItemId): number {
    const worn = equippedItemCounts().get(itemId) ?? 0;
    return Math.max(0, inventoryCount(itemId) - worn);
  }

  /** Purse size = gold stack in the bag (kept mirrored on `state.gold`). */
  function syncGoldFromInventory() {
    set({ gold: goldCount(get().inventory) });
  }

  /** Add coins to the bag and flash GoldHud. */
  function gainGold(amount: number) {
    if (amount <= 0) return;
    get().addItems([{ itemId: 'gold', count: amount }]);
    set({
      gold: goldCount(get().inventory),
      lastGoldGainAt: performance.now(),
      lastGoldGainAmount: amount,
    });
  }

  /** Remove up to `amount` gold from the bag. Returns how many were removed. */
  function takeGold(amount: number): number {
    if (amount <= 0) return 0;
    const inv = get().inventory;
    const idx = inv.findIndex((st) => st.itemId === 'gold' && st.count > 0);
    if (idx < 0) return 0;
    const have = inv[idx].count;
    const taken = Math.min(have, amount);
    const next = inv
      .map((st, i) => (i === idx ? { ...st, count: st.count - taken } : st))
      .filter((st) => st.count > 0);
    set({ inventory: next, gold: goldCount(next) });
    return taken;
  }

  /** Fire a trigger event: match the registry, apply effects, mark fired.
   *  Effects that set flags re-enter via setWorldFlag → flag-set events, so
   *  trigger chains resolve naturally (terminating via the once-guard). */
  function runTriggers(ev: TriggerEvent) {
    const matched = matchTriggers(ev, { has: (f) => get().worldFlags.has(f) });
    for (const t of matched) {
      for (const e of t.effects) {
        if (e.setFlag) get().setWorldFlag(e.setFlag);
        if (e.cutscene) set({ pendingCutscene: e.cutscene });
      }
      if (t.once ?? true) get().setWorldFlag(firedKey(t.id));
    }
  }

  /** Condition-evaluation context for dialogue (quests / flags / inventory). */
  function dialogueCtx() {
    const cs = get();
    return {
      quests: cs.quests,
      flags: cs.worldFlags,
      hasItem: (id: ItemId) => cs.inventory.some((st) => st.itemId === id && st.count > 0),
    };
  }

  /** Apply a dialogue node/option's effects to the world. */
  function applyDialogueEffects(effects: DialogueEffect[], npcId: string) {
    for (const e of effects) {
      switch (e.kind) {
        case 'quest-start': if (e.quest) get().startQuest(e.quest); break;
        case 'quest-advance': if (e.quest) get().advanceQuest(e.quest, e.stage); break;
        case 'quest-complete': if (e.quest) get().completeQuest(e.quest); break;
        case 'quest-fail': if (e.quest) get().failQuest(e.quest); break;
        case 'give-item': if (e.item) get().addItems([{ itemId: e.item, count: e.count ?? 1 }]); break;
        case 'take-item':
          if (e.item) for (let i = 0; i < (e.count ?? 1); i++) consumeOneItem(e.item);
          break;
        case 'set-flag':
          if (e.flag) get().setWorldFlag(e.flag);
          break;
        case 'leave':
          set({ npcs: get().npcs.map((n) => (n.id === npcId ? { ...n, gone: true } : n)) });
          break;
        case 'go-hostile': {
          const npc = get().npcs.find((n) => n.id === npcId);
          const def = npc ? NPCS[npc.type] : null;
          if (npc && def?.enemyType) {
            const foe = makeEnemy(def.enemyType, npc.x, npc.y);
            set({
              npcs: get().npcs.map((n) => (n.id === npcId ? { ...n, gone: true, hostile: true } : n)),
              enemies: [...get().enemies, foe],
              dialogue: null,
            });
            get().startCombat([foe.id], npc.x, npc.y);
          }
          break;
        }
        case 'open-trade':
          set({ dialogue: null, shopVendorId: 'bayun' });
          logPlaytestShopOpen('bayun', get().currentMapId, goldCount(get().inventory));
          break;
      }
    }
  }

  function openNpcDialogue(npcId: string) {
    const npc = get().npcs.find((n) => n.id === npcId && !n.gone && !n.hostile);
    if (!npc) return;
    const def = NPCS[npc.type];
    const dlg = DIALOGUES[def.dialogueId];
    if (!dlg) return;
    const ctx = dialogueCtx();
    let nodeId = dlg.start;
    for (const e of dlg.entries ?? []) {
      if (condMet(e.cond, ctx)) { nodeId = e.node; break; }
    }
    const node = dlg.nodes[nodeId];
    if (!node) return;
    set({ dialogue: { npcId, nodeId, history: [{ speaker: node.speaker ?? 'npc', text: node.text }] } });
    applyDialogueEffects(node.onEnter ?? [], npcId);
  }

  /** Finish a queued NPC greet: turn toward them (animated), then open talk. */
  function resumePendingNpcTalk() {
    const s = get();
    const npcId = s.pendingNpcTalk;
    if (!npcId || s.combat || s.pendingEngage || s.dialogue) return;
    const npc = s.npcs.find((n) => n.id === npcId && !n.gone && !n.hostile);
    if (!npc) {
      set({ pendingNpcTalk: null });
      return;
    }
    const targetAngle = angleForFacing(facingToward(s.logical.x, s.logical.y, npc.x, npc.y));
    let to = targetAngle;
    while (to - s.visual.angle > Math.PI) to -= 2 * Math.PI;
    while (to - s.visual.angle < -Math.PI) to += 2 * Math.PI;
    if (Math.abs(s.visual.angle - to) < 0.02) {
      set({ pendingNpcTalk: null });
      openNpcDialogue(npcId);
      return;
    }
    get().startAnim(s.visual.x, s.visual.y, to, TURN_TO_NPC_MS);
  }

  /** Permanently unlock a door prop once it's been opened (key spent / lock
   *  picked / bashed) so a consumed key can't lock the party out on return. */
  function unlockDoorProp(propId: string) {
    set({
      props: get().props.map((p) =>
        p.id === propId ? { ...p, doorLocked: false, questDoor: false, doorJammed: false } : p,
      ),
    });
  }

  function setEnemyState(id: string, state: EnemyState) {
    set((s) => ({
      enemies: s.enemies.map((e) => (e.id === id ? { ...e, state } : e)),
    }));
  }

  /**
   * Single entry point for ALL damage to a hero — combat hits, traps, future
   * hazards. Applies HP/status and emits one unified feedback event
   * (floating number + portrait flash + KO banner, in or out of combat).
   */
  function damageHero(
    heroId: string,
    dmg: number,
    dtype: DamageType = 'physical',
    crit = false,
    sourceEnemy?: Enemy,
  ): number {
    const s = get();
    if (!s.party) return 0;
    const idx = s.party.findIndex((c) => c.id === heroId);
    const hero = s.party[idx];
    if (!hero || hero.status === 'dead') return 0;
    // Resistance first (elemental / physical sub-type), then the faith ward,
    // then real HP.
    const resistPct = getResist(hero, dtype);
    let toHp = Math.round(dmg * resistMultiplier(resistPct));
    let shield = hero.shield;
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
    // KO: cry + hero_ko together. Non-KO hit: impact + cry.
    if (ko) {
      playSfx('melee_hit');
      playHeroKoSfx(hero.gender);
    } else {
      playHeroHurtSfx(hero.gender);
    }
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
    // DamageFx drives the portrait flash + KO banner; the number goes through floaters.
    set({ party, damageFx: [...s.damageFx, fx] });
    pushFloater({
      kind: 'damage',
      dtype,
      crit,
      text: crit ? `−${toHp} КРИТ!` : `−${toHp}`,
      target: { kind: 'hero', partyIdx: idx },
    });
    // Directional camera recoil — skip poison ticks (spammy) and fully
    // shielded hits; gated by the same settings.shake toggle as combat shake.
    if (toHp > 0 && dtype !== 'poison' && useSettings.getState().shake) {
      startHitKick(crit ? 1.2 : 0.45 + fx.severity * 0.7);
    }
    if (ko) {
      appendLog({ kind: 'death', text: `${hero.name} без сознания.` });
    }
    if (sourceEnemy) applyCorrosionFrom(sourceEnemy, heroId);
    return resistPct;
  }

  /** Slime corrosion — refresh a flat defense penalty (does not stack). */
  function applyCorrosionFrom(enemy: Enemy, heroId: string) {
    const corr = ENEMIES[enemy.type].corrosion;
    if (!corr) return;
    const hero = get().party?.find((c) => c.id === heroId);
    if (!hero || hero.status !== 'ok') return;
    set({
      party: get().party!.map((c) =>
        c.id === heroId
          ? { ...c, defBuff: { amount: -corr.defensePenalty, turns: corr.turns } }
          : c,
      ),
    });
    appendLog({
      kind: 'info',
      text: `${hero.name}: коррозия (−${corr.defensePenalty} защиты, ${corr.turns} р.).`,
    });
    pushFloater({
      kind: 'status',
      text: `−${corr.defensePenalty} защ`,
      target: { kind: 'hero', partyIdx: get().party!.findIndex((c) => c.id === heroId) },
      t0: performance.now(),
    });
  }

  /** Apply typed damage to an enemy with its resistances. Returns the final
   *  (post-resist) amount and the resist% (for log wording). */
  function damageEnemyTyped(enemyId: string, raw: number, dtype: DamageType): { final: number; resistPct: number } {
    const enemy = get().enemies.find((e) => e.id === enemyId);
    if (!enemy) return { final: 0, resistPct: 0 };
    const resistPct = getResist(enemy, dtype);
    const final = Math.round(raw * resistMultiplier(resistPct));
    applyDamageToEnemy(enemyId, final);
    const shell = ENEMIES[enemy.type].shell;
    const after = get().enemies.find((e) => e.id === enemyId);
    if (final > 0 && shell && !enemy.shellBroken && dtype === shell.breakType && after && after.hp > 0) {
      set({
        enemies: get().enemies.map((e) =>
          e.id === enemyId
            ? { ...e, shellBroken: true, defense: shell.defenseAfterBreak }
            : e,
        ),
        specialBanners: [
          ...get().specialBanners,
          { id: ++specialBannerSeq, text: shell.breakText },
        ],
      });
      appendLog({ kind: 'crit', text: `${ENEMIES[enemy.type].name}: ${shell.breakText}!` });
      pushFloater({
        kind: 'status',
        text: shell.breakText,
        target: { kind: 'enemy', enemyId },
        t0: performance.now(),
      });
    }
    const regeneration = ENEMIES[enemy.type].regeneration;
    const afterShell = get().enemies.find((e) => e.id === enemyId);
    if (
      final > 0
      && regeneration
      && regeneration.blockedBy.includes(dtype)
      && afterShell
      && afterShell.hp > 0
    ) {
      const wasBlocked = afterShell.regenBlockedTurns > 0;
      set({
        enemies: get().enemies.map((e) =>
          e.id === enemyId
            ? { ...e, regenBlockedTurns: regeneration.blockTurns }
            : e,
        ),
      });
      if (!wasBlocked) {
        set({
          specialBanners: [
            ...get().specialBanners,
            { id: ++specialBannerSeq, text: 'РЕГЕНЕРАЦИЯ ОСТАНОВЛЕНА' },
          ],
        });
        appendLog({ kind: 'crit', text: `${ENEMIES[enemy.type].name}: регенерация остановлена!` });
      }
    }
    if (final > 0) {
      checkEnemyMilestones(enemyId);
      checkEnemySplit(enemyId);
    }
    return { final, resistPct };
  }

  /** Cap stun duration when the enemy def has `maxStunTurns`. */
  function clampEnemyStun(type: EnemyType, turns: number): number {
    const max = ENEMIES[type].maxStunTurns;
    return max != null ? Math.min(Math.max(0, turns), max) : Math.max(0, turns);
  }

  /** Apply weapon on-hit rider + unique aspect after a hero lands a melee blow. */
  function applyWeaponOnHit(
    hero: Character,
    weaponId: ItemId | undefined,
    enemyId: string,
    damageDealt: number,
  ) {
    if (!weaponId || damageDealt <= 0) return;
    const def = ITEMS[weaponId];
    const enemy = get().enemies.find((e) => e.id === enemyId);
    if (!enemy || enemy.hp <= 0) return;

    if (def.onHitRider && Math.random() < def.onHitRider.chance) {
      const rider = def.onHitRider;
      if (rider.status === 'stun') {
        set({
          enemies: get().enemies.map((e) =>
            e.id === enemyId
              ? { ...e, stunned: clampEnemyStun(e.type, Math.max(e.stunned, rider.turns)) }
              : e,
          ),
        });
        appendLog({ kind: 'info', text: `  ${ENEMIES[enemy.type].name} оглушён (${ITEMS[weaponId].name}).` });
      } else {
        set({
          enemies: get().enemies.map((e) =>
            e.id === enemyId
              ? { ...e, poison: { turns: rider.turns, power: rider.power ?? 2 } }
              : e,
          ),
        });
        appendLog({ kind: 'info', text: `  ${ENEMIES[enemy.type].name} отравлен (${ITEMS[weaponId].name}).` });
      }
    }

    if (def.aspect === 'vampirism') {
      const heal = Math.max(1, Math.floor(damageDealt * 0.25));
      const before = get().party?.find((c) => c.id === hero.id);
      applyHealToHero(hero.id, heal);
      const after = get().party?.find((c) => c.id === hero.id);
      const gained = before && after ? after.hp - before.hp : heal;
      if (gained > 0) {
        appendLog({
          kind: 'heal',
          text: `  ${hero.name}: ${ASPECT_LABEL.vampirism.name} +${gained} HP.`,
        });
        const partyIdx = get().party?.findIndex((c) => c.id === hero.id) ?? -1;
        if (partyIdx >= 0) {
          pushFloater({
            kind: 'heal',
            text: `+${gained}`,
            target: { kind: 'hero', partyIdx },
            t0: performance.now(),
          });
        }
      }
    }
  }

  /** Phase config from the deepest fired milestone that defines a phase
   *  (lowest hpRatio among fired — the last threshold crossed as HP falls). */
  function getEnemyPhaseConfig(enemy: Enemy): NonNullable<EnemyMilestone['phase']> | null {
    const fired = (ENEMIES[enemy.type].milestones ?? []).filter(
      (m) => m.phase && enemy.milestonesFired.includes(m.hpRatio),
    );
    if (fired.length === 0) return null;
    fired.sort((a, b) => a.hpRatio - b.hpRatio);
    return fired[0].phase ?? null;
  }

  /** Fire any unfired HP-ratio milestones now that the enemy's HP has dropped. */
  function checkEnemyMilestones(enemyId: string) {
    let enemy = get().enemies.find((e) => e.id === enemyId);
    if (!enemy || enemy.hp <= 0) return;
    const milestones = ENEMIES[enemy.type].milestones;
    if (!milestones?.length) return;
    const ratio = enemy.hp / enemy.hpMax;
    const toFire = milestones
      .filter((m) => !enemy!.milestonesFired.includes(m.hpRatio) && ratio <= m.hpRatio)
      .sort((a, b) => b.hpRatio - a.hpRatio);
    for (const m of toFire) {
      enemy = get().enemies.find((e) => e.id === enemyId);
      if (!enemy || enemy.hp <= 0) return;
      let next: Enemy = {
        ...enemy,
        milestonesFired: [...enemy.milestonesFired, m.hpRatio],
      };
      if (m.phase) {
        next = {
          ...next,
          phase: next.phase + 1,
          phaseTurn: 0,
          defense: m.phase.defense,
          resistsOverride: m.phase.resists ?? null,
          damageOverride: m.phase.damage ?? null,
          windup: null,
        };
      }
      if (m.thirst) {
        next = {
          ...next,
          lifestealOverride: m.thirst.lifesteal,
          accuracy: next.accuracy + (m.thirst.accuracyBonus ?? 0),
        };
      }
      set({
        enemies: get().enemies.map((e) => (e.id === enemyId ? next : e)),
        specialBanners: [
          ...get().specialBanners,
          { id: ++specialBannerSeq, text: m.banner },
        ],
      });
      appendLog({ kind: 'crit', text: m.log });
      if (m.summon) {
        spawnCombatSummons(m.summon.type, m.summon.count, true);
      }
    }
  }

  /** Slime split — once per fight when HP first drops to the threshold. */
  function checkEnemySplit(enemyId: string) {
    const enemy = get().enemies.find((e) => e.id === enemyId);
    if (!enemy || enemy.hp <= 0 || enemy.splitUsed) return;
    const split = ENEMIES[enemy.type].split;
    if (!split) return;
    if (enemy.hp / enemy.hpMax > split.hpRatio) return;

    set({
      enemies: get().enemies.map((e) =>
        e.id === enemyId ? { ...e, splitUsed: true } : e,
      ),
    });
    const spawned = spawnCombatSummons(split.offspringType, split.count, false);
    set({
      specialBanners: [
        ...get().specialBanners,
        { id: ++specialBannerSeq, text: split.banner },
      ],
    });
    appendLog({ kind: 'crit', text: split.log });
    if (spawned.length === 0) {
      appendLog({ kind: 'info', text: 'Нет места для новых слизей.' });
      return;
    }
    const cost = split.parentHpCost * spawned.length;
    appendLog({
      kind: 'info',
      text: `${ENEMIES[enemy.type].name} теряет ${cost} HP от деления (${spawned.length}).`,
    });
    // Direct HP cost — split already marked used, so this won't re-fire.
    applyDamageToEnemy(enemyId, cost);
  }

  /** Conjure minions onto free staging tiles and join them to the live fight. */
  function spawnCombatSummons(
    summonType: EnemyType,
    count: number,
    summoned = true,
  ): Enemy[] {
    const tiles = necroSummonSlots(count);
    if (tiles.length === 0) return [];
    const now = performance.now();
    const conjured = tiles.map((t) => makeEnemy(summonType, t.x, t.y, summoned));
    set((st) => {
      if (!st.combat) return st;
      return {
        enemies: [...st.enemies, ...conjured],
        combat: {
          ...st.combat,
          enemyIds: [...st.combat.enemyIds, ...conjured.map((e) => e.id)],
          waitingIds: [...st.combat.waitingIds, ...conjured.map((e) => e.id)],
          turnOrder: [
            ...st.combat.turnOrder,
            ...conjured.map((e) => ({ kind: 'enemy' as const, id: e.id })),
          ],
        },
      };
    });
    for (const e of conjured) {
      fireSummonVfx(enemyVfxScreenPos(e.id));
      pushVfx({
        kind: 'world-flash',
        id: vfxId(),
        x: e.x + 0.5,
        y: e.y + 0.5,
        r: 110,
        g: 215,
        b: 90,
        radius: 4.0,
        strength: 1.0,
        t0: now,
      });
    }
    return conjured;
  }


  /**
   * Award XP equally to alive heroes (status === 'ok'). Mutates each
   * affected hero's xp; if any hero crosses an XP threshold, promotes
   * them via applyLevelUp(). Diffs go on combat.loot.levelUps during a
   * fight (shown after victory) or pendingLevelUpOffer in the dungeon.
   */
  function mergeLevelUpDiffs(into: LevelUpDiff[], diff: LevelUpDiff): LevelUpDiff[] {
    const i = into.findIndex((d) => d.heroId === diff.heroId);
    if (i < 0) return [...into, diff];
    const cur = into[i]!;
    const attrDeltas: Partial<Record<Attribute, number>> = { ...cur.attrDeltas };
    for (const [k, v] of Object.entries(diff.attrDeltas) as [Attribute, number][]) {
      attrDeltas[k] = (attrDeltas[k] ?? 0) + v;
    }
    const next = [...into];
    next[i] = {
      ...cur,
      toLevel: diff.toLevel,
      attrDeltas,
      hpMaxDelta: cur.hpMaxDelta + diff.hpMaxDelta,
      manaMaxDelta: cur.manaMaxDelta + diff.manaMaxDelta,
      freePointsGained: cur.freePointsGained + diff.freePointsGained,
    };
    return next;
  }

  function levelUpOnce(c: Character): { next: Character; diff: LevelUpDiff } {
    const beforeAttrs = { ...c.attributes };
    const beforeHp = c.hpMax;
    const beforeMana = c.manaMax;
    const beforePending = c.pendingPoints;
    const fromLevel = c.level;
    const next = applyLevelUp(c);
    const attrDeltas: Partial<Record<Attribute, number>> = {};
    (Object.keys(beforeAttrs) as Attribute[]).forEach((a) => {
      const d = next.attributes[a] - beforeAttrs[a];
      if (d) attrDeltas[a] = d;
    });
    return {
      next,
      diff: {
        heroId: c.id,
        name: c.name,
        fromLevel,
        toLevel: next.level,
        attrDeltas,
        hpMaxDelta: next.hpMax - beforeHp,
        manaMaxDelta: next.manaMax - beforeMana,
        freePointsGained: next.pendingPoints - beforePending,
      },
    };
  }

  function awardPartyXp(amount: number): { totalXp: number; promotions: { name: string; level: number }[]; levelUps: LevelUpDiff[] } {
    const promotions: { name: string; level: number }[] = [];
    let levelUps: LevelUpDiff[] = [];
    let totalXp = 0;
    set((s) => {
      if (!s.party || amount <= 0) return s;
      const aliveIdx = s.party
        .map((c, i) => (c.status === 'ok' ? i : -1))
        .filter((i) => i >= 0);
      if (aliveIdx.length === 0) return s;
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
          const stepped = levelUpOnce(updated);
          updated = stepped.next;
          promotions.push({ name: updated.name, level: updated.level });
          levelUps = mergeLevelUpDiffs(levelUps, stepped.diff);
        }
        return updated;
      });
      const lastPromo = promotions[promotions.length - 1] ?? null;
      if (s.combat) {
        return {
          ...s,
          party: next,
          ...(levelUps.length
            ? {
                combat: {
                  ...s.combat,
                  loot: {
                    ...s.combat.loot,
                    levelUps: levelUps.reduce(
                      (acc, d) => mergeLevelUpDiffs(acc, d),
                      s.combat.loot.levelUps ?? [],
                    ),
                  },
                },
              }
            : {}),
          lastLevelUpAt: lastPromo ? performance.now() : s.lastLevelUpAt,
          lastLevelUpName: lastPromo?.name ?? s.lastLevelUpName,
          lastLevelUpLevel: lastPromo?.level ?? s.lastLevelUpLevel,
        };
      }
      return {
        ...s,
        party: next,
        ...(levelUps.length
          ? {
              pendingLevelUpOffer: levelUps.reduce(
                (acc, d) => mergeLevelUpDiffs(acc, d),
                s.pendingLevelUpOffer ?? [],
              ),
            }
          : {}),
        lastLevelUpAt: lastPromo ? performance.now() : s.lastLevelUpAt,
        lastLevelUpName: lastPromo?.name ?? s.lastLevelUpName,
        lastLevelUpLevel: lastPromo?.level ?? s.lastLevelUpLevel,
      };
    });
    for (const p of promotions) {
      logPlaytestLevelUp(p.name, p.level, get().currentMapId);
    }
    return { totalXp, promotions, levelUps };
  }

  function applyDamageToEnemy(enemyId: string, dmg: number) {
    let killedEnemy: Enemy | null = null;
    const lab = !!get().combat?.labMode;
    set((s) => ({
      enemies: s.enemies.map((e) => {
        if (e.id !== enemyId) return e;
        const raw = Math.max(0, e.hp - dmg);
        // Spell Lab mannequins never die — refill so AoE always has targets.
        if (lab && raw <= 0) {
          return { ...e, hp: e.hpMax, state: 'hit' as EnemyState, diedAt: null };
        }
        const hp = raw;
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
    if (lab) return;
    if (killedEnemy && (killedEnemy as Enemy).summoned) {
      // Conjured minion — no gold/XP/loot (can't farm the necromancer).
      appendLog({ kind: 'info', text: `${ENEMIES[(killedEnemy as Enemy).type].name} (призванный) рассыпается прахом.` });
    } else if (killedEnemy) {
      const def = ENEMIES[(killedEnemy as Enemy).type];
      const [min, max] = def.goldDrop;
      const goldDrop = Math.floor(Math.random() * (max - min + 1)) + min;
      const itemDrops = rollEnemyLoot(def);
      if (goldDrop > 0) gainGold(goldDrop);
      set((s) => {
        const next: Partial<typeof s> = {};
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
      // World flags: boss deaths drive Bayun's quest line.
      const killedType = (killedEnemy as Enemy).type;
      if (killedType === 'golem' || killedType === 'necromancer') {
        // NB: legacy bare keys (predate the dotted convention); kept as-is so
        // existing dialogue conditions & saves keep matching.
        get().setWorldFlag(killedType === 'golem' ? 'golem-slain' : 'necro-slain');
      }
      if (killedType === 'labyrinth-minotaur') {
        get().setWorldFlag('minotaur-slain');
        get().addItems([{ itemId: 'minotaur-horn', count: 1 }]);
        get().advanceQuest('cat-bargain', 1);
        appendLog({ kind: 'info', text: 'Вы добыли рог минотавра.' });
      }
      if (killedType === 'crimson-sorcerer') {
        get().setWorldFlag('crimson-slain');
        get().advanceQuest('cat-bargain', 2);
        appendLog({ kind: 'info', text: 'Багровый колдун пал.' });
      }
      if (killedType === 'night-lady') {
        get().setWorldFlag('night-lady-slain');
        const q = get().quests['quiet-niche'];
        if (q?.status === 'active') get().completeQuest('quiet-niche');
      }
      // A slain thief drops whatever it pilfered — returned to the party.
      const stolen = (killedEnemy as Enemy).stolenItems;
      if (stolen && stolen.length > 0) {
        const goldBack = stolen
          .filter((s) => s.itemId === 'gold')
          .reduce((n, s) => n + s.count, 0);
        const itemsBack = stolen.filter((s) => s.itemId !== 'gold');
        if (goldBack > 0) gainGold(goldBack);
        if (itemsBack.length > 0) get().addItems(itemsBack.map((s) => ({ ...s })));
        appendLog({
          kind: 'info',
          text: `Украденное возвращается: ${stolen
            .map((s) => (s.count > 1 ? `${ITEMS[s.itemId].name} ×${s.count}` : ITEMS[s.itemId].name))
            .join(', ')}.`,
        });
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
    }
  }

  function checkEndConditions(): 'victory' | 'wipe' | null {
    const s = get();
    if (!s.combat || !s.party) return null;
    if (s.combat.labMode) return null;
    const aliveEnemies = s.enemies.filter(
      (e) => s.combat!.enemyIds.includes(e.id) && e.hp > 0,
    );
    if (aliveEnemies.length === 0) return 'victory';
    const aliveParty = s.party.filter((c) => c.status === 'ok');
    if (aliveParty.length === 0) return 'wipe';
    return null;
  }

  /**
   * Once per new combat round: outsiders who are aggroed (or just spotted)
   * walk one tile toward the party. Then anyone next to the party OR next to
   * a living fighter already in the fight may JOIN (pack chain, cap 6).
   *
   * Join seating:
   *  - Prefer an empty FRONT slot (slide in — attackable immediately).
   *  - Else WAITING on the tile they stand on (no deep staging teleport).
   */
  function reinforceStep(now: number) {
    const s = get();
    if (!s.combat || s.combat.ended || s.combat.labMode || !s.map || !s.party) return;
    const map = s.map;
    const px = s.logical.x, py = s.logical.y;
    const ENEMY_CAP = 6;

    const fightIds = new Set<string>(s.combat.enemyIds);
    let fightCount = [...fightIds].filter((id) => {
      const e = s.enemies.find((x) => x.id === id);
      return !!e && e.hp > 0;
    }).length;

    const occKey = (x: number, y: number) => Math.round(y) * map.width + Math.round(x);
    const occupied = new Set<number>();
    for (const e of s.enemies) if (e.hp > 0) occupied.add(occKey(e.x, e.y));

    let frontSlots = s.combat.frontSlots.map((sl) => ({ ...sl }));
    let waitingIds = s.combat.waitingIds.slice();
    let enemyIds = s.combat.enemyIds.slice();
    let turnOrder = s.combat.turnOrder.slice();

    const moves = new Map<string, { x: number; y: number; fromX: number; fromY: number }>();
    const aggroed = new Set<string>();
    // Planned grid position after this pulse's walk (before formation slide).
    const at = new Map<string, { x: number; y: number }>();
    for (const e of s.enemies) if (e.hp > 0) at.set(e.id, { x: Math.round(e.x), y: Math.round(e.y) });

    // ── 1. Walk ─────────────────────────────────────────────────────────
    for (const e of s.enemies) {
      if (e.hp <= 0 || fightIds.has(e.id)) continue;
      const def = ENEMIES[e.type];
      const d2 = (px - e.x) ** 2 + (py - e.y) ** 2;
      const sees = d2 <= def.vision * def.vision && hasLineOfSight(map, e.x, e.y, px, py);
      if (!e.aggro && !sees) continue;
      if (!e.aggro && sees) aggroed.add(e.id);

      occupied.delete(occKey(e.x, e.y));
      const step = bfsStepToward(map, e.x, e.y, px, py, occupied);
      const nx = step ? step.x : e.x;
      const ny = step ? step.y : e.y;
      occupied.add(occKey(nx, ny));
      at.set(e.id, { x: nx, y: ny });
      if (step) moves.set(e.id, { x: nx, y: ny, fromX: e.x, fromY: e.y });
    }

    // Contact tiles for pack joins: party + every living fighter's grid seat,
    // plus each joiner's ARRIVAL tile (kept even if they slide into a front
    // slot — otherwise B standing behind A loses adjacency mid-pulse).
    const contact: { x: number; y: number }[] = [{ x: px, y: py }];
    for (const id of fightIds) {
      const e = s.enemies.find((x) => x.id === id);
      if (!e || e.hp <= 0) continue;
      contact.push({ x: Math.round(e.x), y: Math.round(e.y) });
    }

    const nearFight = (x: number, y: number) =>
      contact.some((a) => isCombatAdjacent(a.x, a.y, x, y));

    // ── 2. Join passes (chain: A joins → B next to A's arrival can join) ─
    let joined = 0;
    let progress = true;
    while (progress && fightCount < ENEMY_CAP) {
      progress = false;
      for (const e of s.enemies) {
        if (e.hp <= 0 || fightIds.has(e.id) || fightCount >= ENEMY_CAP) continue;
        if (!e.aggro && !aggroed.has(e.id)) continue;
        const pos = at.get(e.id);
        if (!pos || !nearFight(pos.x, pos.y)) continue;

        fightIds.add(e.id);
        fightCount++;
        joined++;
        progress = true;
        contact.push({ x: pos.x, y: pos.y });
        if (!enemyIds.includes(e.id)) enemyIds.push(e.id);
        turnOrder = [...turnOrder, { kind: 'enemy' as const, id: e.id }];

        const freeIdx = frontSlots.findIndex((sl) => !sl.enemyId);
        const from = moves.get(e.id) ?? { x: e.x, y: e.y, fromX: e.x, fromY: e.y };
        if (freeIdx >= 0) {
          const slot = frontSlots[freeIdx];
          frontSlots = frontSlots.map((sl, i) => (i === freeIdx ? { ...sl, enemyId: e.id } : sl));
          occupied.delete(occKey(pos.x, pos.y));
          occupied.add(occKey(slot.x, slot.y));
          moves.set(e.id, {
            x: slot.x,
            y: slot.y,
            fromX: from.fromX ?? e.x,
            fromY: from.fromY ?? e.y,
          });
          at.set(e.id, { x: Math.round(slot.x), y: Math.round(slot.y) });
          contact.push({ x: Math.round(slot.x), y: Math.round(slot.y) });
        } else {
          waitingIds = [...waitingIds, e.id];
        }
      }
    }

    if (moves.size === 0 && joined === 0 && aggroed.size === 0) return;

    set((st) => {
      if (!st.combat) return st;
      const enemies = st.enemies.map((e) => {
        let ne = e;
        if (aggroed.has(e.id) && !e.aggro) ne = { ...ne, aggro: true, aggroAt: now };
        const m = moves.get(e.id);
        if (m) ne = { ...ne, x: m.x, y: m.y, move: { fromX: m.fromX, fromY: m.fromY, t0: now, duration: 320 } };
        return ne;
      });
      const combat = joined > 0
        ? { ...st.combat, enemyIds, waitingIds, frontSlots, turnOrder }
        : st.combat;
      return { enemies, combat };
    });

    if (joined > 0) {
      appendLog({
        kind: 'info',
        text: joined === 1 ? 'Враг присоединяется к бою!' : `Подкрепление: +${joined} врага!`,
      });
    }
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

    let nextMark = s.combat.hunterMark;
    if (nextRound > s.combat.round && nextMark) {
      const left = nextMark.turns - 1;
      if (left <= 0) {
        const foe = s.enemies.find((e) => e.id === nextMark!.enemyId);
        appendLog({
          kind: 'info',
          text: foe
            ? `Метка с ${ENEMIES[foe.type].name} спадает.`
            : 'Метка спадает.',
        });
        nextMark = null;
      } else {
        nextMark = { ...nextMark, turns: left };
      }
    }
    // Mark dies with its target.
    if (nextMark && !isCombatantAlive({ kind: 'enemy', id: nextMark.enemyId })) {
      nextMark = null;
    }

    set({
      combat: {
        ...get().combat!,
        activeIdx: nextIdx,
        round: nextRound,
        awaitingHero: false,
        hunterMark: nextMark,
      },
      defending: clearDefendingForActor(get().defending, get().combat!.turnOrder[nextIdx]),
      guarding: clearGuardingForActor(get().guarding, get().combat!.turnOrder[nextIdx]),
    });

    // At the start of each new round, aggroed enemies outside the fight march in
    // and may JOIN as reinforcements (see reinforceStep).
    if (nextRound > s.combat.round) reinforceStep(performance.now());

    const ended = checkEndConditions();
    if (ended) {
      const cs = get();
      if (cs.combat && cs.party) {
        const types = cs.enemies
          .filter((e) => cs.combat!.enemyIds.includes(e.id))
          .map((e) => e.type);
        logPlaytestCombatEnd(
          ended,
          cs.currentMapId,
          types,
          cs.party,
          cs.combat.round,
          cs.combat.startedAt,
        );
      }
      set({ combat: { ...get().combat!, ended } });
      if (ended === 'victory') {
        appendLog({ kind: 'death', text: 'Победа.' });
        beginVictoryStinger();
        const haul = get().combat?.loot;
        if (haul && (haul.gold > 0 || haul.items.length > 0)) playVictoryLootGain();
      } else {
        appendLog({ kind: 'death', text: 'Партия пала.' });
        beginWipeStinger();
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
      // Poison ticks at the start of the hero's turn (independent of stun).
      if (hero && hero.poison && hero.poison.turns > 0) {
        const dmg = hero.poison.power;
        const remaining = hero.poison.turns - 1;
        set({
          party: get().party!.map((c) =>
            c.id === hero.id ? { ...c, poison: remaining > 0 ? { turns: remaining, power: c.poison!.power } : null } : c,
          ),
        });
        damageHero(hero.id, dmg, 'poison');
        const after = get().party?.find((c) => c.id === hero.id);
        const dealt = after
          ? hero.hp - after.hp + hero.shield - after.shield
          : dmg;
        appendLog({ kind: 'damage', text: `${hero.name} страдает от яда: ${dealt}.` });
        if (!after || after.status !== 'ok') { advanceTurn(); return; }
      }
      const h2 = get().party?.find((c) => c.id === ref.id);
      if (h2 && h2.stunned > 0) {
        appendLog({ kind: 'info', text: `${h2.name} оглушён и пропускает ход.` });
        set({ party: get().party!.map((c) => (c.id === h2.id ? { ...c, stunned: c.stunned - 1 } : c)) });
        advanceTurn();
        return;
      }
      // Tick down timed buffs at the start of the hero's turn.
      if (h2 && h2.atkBuff && h2.atkBuff.turns > 0) {
        const remaining = h2.atkBuff.turns - 1;
        set({
          party: get().party!.map((c) =>
            c.id === h2.id
              ? { ...c, atkBuff: remaining > 0 ? { amount: c.atkBuff!.amount, turns: remaining } : null }
              : c,
          ),
        });
      }
      if (h2 && h2.defBuff && h2.defBuff.turns > 0) {
        const remaining = h2.defBuff.turns - 1;
        set({
          party: get().party!.map((c) =>
            c.id === h2.id
              ? { ...c, defBuff: remaining > 0 ? { amount: c.defBuff!.amount, turns: remaining } : null }
              : c,
          ),
        });
      }
      const h3 = get().party?.find((c) => c.id === ref.id);
      if (h3 && h3.forcedDefend) {
        appendLog({
          kind: 'info',
          text: `${h3.name} в ужасе и пропускает ход.`,
        });
        set({
          party: get().party!.map((c) =>
            c.id === h3.id ? { ...c, forcedDefend: false } : c,
          ),
        });
        advanceTurn();
        return;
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
    const slots = s.combat?.frontSlots;
    if (!slots) return true;
    if (slots.some((slot) => slot.enemyId === ref.id)) return true;
    // A waiting enemy gets a turn ONLY when a front slot is free — it spends
    // that turn stepping into the slot (then attacks). If the line is full it
    // stays in the queue (skipped), so the player never takes hits from an
    // enemy that can't reach a slot.
    const waiting = s.combat?.waitingIds.includes(ref.id);
    return !!waiting && slots.some((slot) => !slot.enemyId);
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
    const foundEnemy = s.enemies.find((e) => e.id === ref.id);
    if (!foundEnemy || foundEnemy.hp <= 0) {
      advanceTurn();
      return;
    }
    // Cooldowns tick on the owner's turn before action selection. A value of
    // 2 therefore guarantees one intervening turn where the action is locked.
    const actionCooldowns = Object.fromEntries(
      Object.entries(foundEnemy.actionCooldowns).map(([kind, turns]) => [
        kind,
        Math.max(0, (turns ?? 0) - 1),
      ]),
    ) as Enemy['actionCooldowns'];
    let enemy: Enemy = {
      ...foundEnemy,
      actionCooldowns,
      // Guard lasts until the owner's next turn, whether or not it countered.
      guardBonus: 0,
      counterReady: false,
      // Off-balance (and similar) clears at the start of the owner's turn.
      tempDefenseMod: 0,
    };
    set({ enemies: get().enemies.map((e) => (e.id === enemy.id ? enemy : e)) });
    // A waiting enemy uses its OWN turn to step into a free front slot, then
    // attacks from it the same turn (move → strike). If the line is full it
    // keeps waiting (skips). `stepDelay` pushes the strike past the slide so the
    // lunge fires from the slot, not mid-stride.
    const slotted = s.combat.frontSlots.some((sl) => sl.enemyId === enemy.id);
    let stepDelay = 0;
    let originX = enemy.x, originY = enemy.y;
    if (!slotted) {
      const freeIdx = s.combat.frontSlots.findIndex((sl) => !sl.enemyId);
      if (freeIdx < 0) { advanceTurn(); return; } // no room — keep waiting
      const slot = s.combat.frontSlots[freeIdx];
      const STEP_IN_MS = 300;
      set((st) => st.combat ? {
        enemies: st.enemies.map((e) => e.id === enemy.id
          ? { ...e, x: slot.x, y: slot.y, move: { fromX: e.x, fromY: e.y, t0: now, duration: STEP_IN_MS } }
          : e),
        combat: {
          ...st.combat,
          frontSlots: st.combat.frontSlots.map((sl, i) => i === freeIdx ? { ...sl, enemyId: enemy.id } : sl),
          waitingIds: st.combat.waitingIds.filter((id) => id !== enemy.id),
        },
      } : st);
      stepDelay = STEP_IN_MS;
      originX = slot.x; originY = slot.y;
      appendLog({ kind: 'info', text: `${ENEMIES[enemy.type].name} выходит в передний ряд.` });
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
      const { final } = damageEnemyTyped(enemy.id, dmg, 'poison');
      appendLog({ kind: 'damage', text: `${ENEMIES[enemy.type].name} страдает от яда: ${final}.` });
      pushFloater({ kind: 'damage', dtype: 'poison', text: `−${final}`, target: { kind: 'enemy', enemyId: enemy.id }, t0: now });
      const after = get().enemies.find((e) => e.id === enemy.id);
      if (!after || after.hp <= 0) {
        advanceTurn();
        return;
      }
      enemy = after;
    }
    const regeneration = ENEMIES[enemy.type].regeneration;
    if (regeneration) {
      const current = get().enemies.find((e) => e.id === enemy.id);
      if (!current || current.hp <= 0) {
        advanceTurn();
        return;
      }
      if (current.regenBlockedTurns > 0) {
        enemy = { ...current, regenBlockedTurns: current.regenBlockedTurns - 1 };
        set({ enemies: get().enemies.map((e) => (e.id === enemy.id ? enemy : e)) });
      } else {
        const healed = healEnemy(current.id, regeneration.amount);
        if (healed > 0) {
          appendLog({ kind: 'heal', text: `${ENEMIES[enemy.type].name} восстанавливает ${healed} HP.` });
        }
        enemy = get().enemies.find((e) => e.id === current.id) ?? current;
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
    // Phase cadence — count own acting turns; storm may replace the pick.
    let forcedStorm = false;
    if (enemy.phase > 0) {
      const phaseTurn = enemy.phaseTurn + 1;
      enemy = { ...enemy, phaseTurn };
      set({ enemies: get().enemies.map((e) => (e.id === enemy.id ? enemy : e)) });
      const phaseCfg = getEnemyPhaseConfig(enemy);
      if (phaseCfg?.stormEvery && phaseTurn % phaseCfg.stormEvery === 0) {
        forcedStorm = true;
      }
    }
    // Special-attack selection is data-driven: walk actions in order, honour
    // eligibility/cooldowns, and take the first successful roll.
    const guardOk = (g?: EnemyActionGuard) =>
      g === 'summon-space' ? necroSummonSlots().length > 0
      : g === 'has-loot' ? get().inventory.some((st) => st.count > 0)
      : true;
    let attackKind: 'normal' | EnemyActionKind = 'normal';
    let targetForAction = target;
    if (enemy.windup) {
      attackKind = enemy.windup.action;
      targetForAction = s.party.find(
        (hero) => hero.id === enemy.windup!.targetId && hero.status === 'ok',
      ) ?? target;
      enemy = { ...enemy, windup: null };
      set({ enemies: get().enemies.map((e) => (e.id === enemy.id ? enemy : e)) });
    } else if (forcedStorm) {
      attackKind = 'storm';
    } else {
      for (const a of ENEMIES[enemy.type].actions ?? []) {
        const coolingDown = (enemy.actionCooldowns[a.kind] ?? 0) > 0;
        const usesSpent = a.maxUses != null && (enemy.actionUses[a.kind] ?? 0) >= a.maxUses;
        if (!coolingDown && !usesSpent && guardOk(a.requires) && Math.random() < a.chance) {
          attackKind = a.kind;
          enemy = {
            ...enemy,
            actionCooldowns: {
              ...enemy.actionCooldowns,
              [a.kind]: a.cooldown ?? 0,
            },
            actionUses: {
              ...enemy.actionUses,
              [a.kind]: (enemy.actionUses[a.kind] ?? 0) + 1,
            },
          };
          // Any `heavy` action telegraphs and spends this turn winding up.
          if (a.heavy) {
            const label = a.telegraph ?? 'ТЯЖЁЛЫЙ УДАР';
            enemy = {
              ...enemy,
              windup: { action: a.kind, targetId: target.id },
            };
            set({
              enemies: get().enemies.map((e) => (e.id === enemy.id ? enemy : e)),
              specialBanners: [
                ...get().specialBanners,
                { id: ++specialBannerSeq, text: `${label}: ${target.name}` },
              ],
            });
            appendLog({
              kind: 'crit',
              text: `${ENEMIES[enemy.type].name} готовит ${label.toLowerCase()} против ${target.name}.`,
            });
            advanceTurn();
            return;
          }
          set({ enemies: get().enemies.map((e) => (e.id === enemy.id ? enemy : e)) });
          break;
        }
      }
    }
    if (attackKind === 'charge') {
      beginChargeSequence(enemy, targetForAction.id, now + stepDelay);
      return;
    }
    setEnemyState(enemy.id, 'attack');
    // Preload this foe's SFX during windup.
    warmSfxId(`monster_${enemy.type}_attack`);
    warmSfxId(`monster_${enemy.type}_crit`);
    if (attackKind !== 'normal') {
      warmSfxId(monsterActionAbilitySfxId(enemy.type, attackKind));
    }
    warmSfxId(`monster_${enemy.type}_ability`);
    warmSfxId('melee_swing');
    warmSfxId('melee_hit');
    warmSfxId('enemy_hit_m');
    warmSfxId('enemy_hit_f');
    // Attack lunge — surge toward the party on a melee strike (not on ranged
    // specials like summon/steal), peaking at impact then pulling back.
    if (
      attackKind === 'normal'
      || attackKind === 'stun'
      || attackKind === 'swing'
      || attackKind === 'venom'
      || attackKind === 'heavy-strike'
      || attackKind === 'blood-bite'
    ) {
      playMonsterAttackSfx(enemy.type);
      const ddx = s.logical.x - originX, ddy = s.logical.y - originY;
      const dist = Math.hypot(ddx, ddy) || 1;
      const LUNGE = 0.5;
      // Lunge starts after the (optional) step-in slide so it fires from the slot.
      const lunge = { t0: now + stepDelay, dur: ACTION_END_MS, dvx: (ddx / dist) * LUNGE, dvy: (ddy / dist) * LUNGE };
      set({ enemies: get().enemies.map((e) => (e.id === enemy.id ? { ...e, lunge } : e)) });
    }
    const pending: PendingAction = {
      actor: { kind: 'enemy', id: enemy.id },
      target: attackKind === 'swing'
        || attackKind === 'summon'
        || attackKind === 'steal'
        || attackKind === 'guard'
        || attackKind === 'storm'
        ? null
        : { kind: 'hero', id: targetForAction.id },
      action: 'attack',
      attackKind,
      startedAt: now,
      applyAt: now + stepDelay + ACTION_APPLY_MS,
      endAt: now + stepDelay + ACTION_END_MS,
      resolved: false,
    };
    // Use get().combat (not the stale snapshot) so a same-turn slot claim above
    // isn't clobbered.
    set({ combat: { ...get().combat!, pending, awaitingHero: false } });
  }

  /** Heal an enemy (regen, future enemy heals). Caps at hpMax, emits the same
   *  green floating number used for hero heals, returns the actual amount. */
  function healEnemy(enemyId: string, amount: number): number {
    const enemy = get().enemies.find((e) => e.id === enemyId);
    if (!enemy || enemy.hp <= 0 || amount <= 0) return 0;
    const healed = Math.min(amount, enemy.hpMax - enemy.hp);
    if (healed <= 0) return 0;
    set({
      enemies: get().enemies.map((e) =>
        e.id === enemyId ? { ...e, hp: e.hp + healed } : e,
      ),
    });
    pushFloater({
      kind: 'heal',
      text: `+${healed}`,
      target: { kind: 'enemy', enemyId },
      t0: performance.now(),
    });
    return healed;
  }


  /** Lifesteal from HP actually removed from a hero (shield does not feed it). */
  function applyEnemyLifesteal(
    enemy: Enemy,
    hpDealt: number,
    actionKind?: EnemyActionKind | 'normal' | 'counter',
  ) {
    if (hpDealt <= 0 || actionKind === 'counter') return;
    const action = actionKind && actionKind !== 'normal'
      ? ENEMIES[enemy.type].actions?.find((a) => a.kind === actionKind)
      : undefined;
    const ratio = action?.lifesteal
      ?? enemy.lifestealOverride
      ?? ENEMIES[enemy.type].lifesteal
      ?? 0;
    if (ratio <= 0) return;
    const heal = Math.max(1, Math.floor(hpDealt * ratio));
    const healed = healEnemy(enemy.id, heal);
    if (healed > 0) {
      appendLog({
        kind: 'info',
        text: `${ENEMIES[enemy.type].name} вытягивает ${healed} HP.`,
      });
    }
  }

  /** Heal a hero by N HP (capped at hpMax). Healing does NOT revive — a downed
   *  (unconscious/dead) hero is untouched; bringing them back requires a revive
   *  spell or a revival consumable. */
  function applyHealToHero(heroId: string, amount: number) {
    set((s) => {
      if (!s.party) return s;
      const party = s.party.map((c) => {
        if (c.id !== heroId) return c;
        if (c.status !== 'ok') return c; // downed heroes need revival, not healing
        return { ...c, hp: Math.min(c.hpMax, c.hp + amount) };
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
    const enemyTargets = targets.filter((t) => t.kind === 'enemy');
    const enemyPositions = enemyTargets.map((t) => enemyVfxScreenPos(t.id));
    const enemyIds = enemyTargets.map((t) => t.id);
    const heroPositions = targets
      .filter((t) => t.kind === 'hero')
      .map((t) => heroPortraitPos(t.id));

    // Projectiles launch from beneath the caster's portrait (so the trail
    // rises out from under the party HUD instead of flying over it).
    const origin = casterId
      ? { x: heroPortraitPos(casterId).x, y: window.innerHeight - 18 }
      : undefined;

    playSpellVfx(spellId, { enemyPositions, enemyIds, heroPositions, origin });
  }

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
    const castStatVal = effectiveAttr(caster, castStat);
    const spellPower = effectiveStats(caster).spellPower;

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
    const flash = spellLight(def.id);

    switch (def.effect) {
      case 'damage': {
        const element = def.element ?? 'dark';
        for (const e of enemyTargets()) {
          const result = rollSpellEffect(def, castStatVal, spellPower);
          const markBonus =
            s.combat!.hunterMark?.enemyId === e.id && s.combat!.hunterMark.turns > 0
              ? MARK_DAMAGE_BONUS
              : 0;
          const { final, resistPct } = damageEnemyTyped(e.id, result.amount + markBonus, element);
          // Same hit layer as weapons (melee_hit + delayed crit scream).
          playEnemyHurtSfx(e.type, result.crit);
          const critTag = result.crit ? ' КРИТ!' : '';
          appendLog({ kind: result.crit ? 'crit' : 'damage', text: `  → ${ENEMIES[e.type].name}: ${final}.${critTag}${resistSuffix(element, resistPct)}` });
          pushFloater({ kind: 'damage', dtype: element, crit: result.crit, text: result.crit ? `−${final} КРИТ!` : `−${final}`, target: { kind: 'enemy', enemyId: e.id }, t0: now });
          pushVfx({ kind: 'shake', id: vfxId(), magnitude: result.crit ? 0.6 : 0.4, t0: now });
          pushVfx({ kind: 'world-flash', id: vfxId(), x: e.x + 0.5, y: e.y + 0.5, r: flash.r, g: flash.g, b: flash.b, radius: flash.radius, strength: 1.3, t0: now });
          // Status rider (frost stun / venom) — only on a target still alive.
          const after = get().enemies.find((x) => x.id === e.id);
          if (def.rider && after && after.hp > 0 && Math.random() < def.rider.chance) {
            if (def.rider.status === 'stun') {
              set({
                enemies: get().enemies.map((x) =>
                  x.id === e.id
                    ? { ...x, stunned: clampEnemyStun(e.type, Math.max(x.stunned, def.rider!.turns)) }
                    : x,
                ),
              });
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
          const result = rollSpellEffect(def, castStatVal, spellPower);
          appendLog({ kind: 'heal', text: `  → ${c.name}: +${result.amount} HP.` });
          pushFloater({ kind: 'heal', text: `+${result.amount}`, target: { kind: 'hero', partyIdx: heroIdx(c.id) }, t0: now });
          applyHealToHero(c.id, result.amount);
        }
        break;
      }
      case 'shield': {
        for (const c of heroTargets(false)) {
          const result = rollSpellEffect(def, castStatVal, spellPower);
          set({ party: get().party!.map((x) => (x.id === c.id ? { ...x, shield: Math.max(x.shield, result.amount) } : x)) });
          appendLog({ kind: 'info', text: `  → ${c.name}: щит ${result.amount}.` });
          pushFloater({ kind: 'shield', text: `⛨${result.amount}`, target: { kind: 'hero', partyIdx: heroIdx(c.id) }, t0: now });
        }
        break;
      }
      case 'buff-attack': {
        const amount = def.buffAttack ?? 0;
        const turns = def.duration ?? 3;
        for (const c of heroTargets(false)) {
          set({ party: get().party!.map((x) => (x.id === c.id ? { ...x, atkBuff: { amount, turns } } : x)) });
          pushFloater({ kind: 'status', text: `+${amount} атк`, target: { kind: 'hero', partyIdx: heroIdx(c.id) }, t0: now });
        }
        appendLog({ kind: 'info', text: `  Партия благословлена (+${amount} к атаке, ${turns} р.).` });
        break;
      }
      case 'revive': {
        for (const c of heroTargets(true)) {
          if (c.status === 'ok') continue; // already up
          const result = rollSpellEffect(def, castStatVal, spellPower);
          const hp = Math.min(c.hpMax, Math.max(1, result.amount));
          set({ party: get().party!.map((x) => (x.id === c.id ? { ...x, status: 'ok' as const, hp, stunned: 0 } : x)) });
          appendLog({ kind: 'heal', text: `  ${c.name} возвращается в строй (+${hp} HP).` });
          pushFloater({ kind: 'heal', text: `+${hp}`, target: { kind: 'hero', partyIdx: heroIdx(c.id) }, t0: now });
        }
        break;
      }
    }
  }

  /** Resolve data-driven enemy specials that need more than a plain strike. */
  function resolveEnemySpecial(enemy: Enemy, p: PendingAction) {
    const s = get();
    if (!s.party) return;
    const now = performance.now();
    const nm = ENEMIES[enemy.type].name.toUpperCase();
    // Charge plays ability SFX at sequence start (beginChargeSequence); don't repeat on strike.
    const chargeAnim = p.attackKind === 'charge' && !!p.chargePhase;
    if (!chargeAnim) {
      if (p.attackKind && p.attackKind !== 'normal' && p.attackKind !== 'counter') {
        playMonsterActionAbilitySfx(enemy.type, p.attackKind);
      } else {
        playMonsterAbilitySfx(enemy.type);
      }
    }
    // Big, noticeable announcement of what the enemy is pulling off.
    const announce = (text: string) =>
      set({ specialBanners: [...get().specialBanners, { id: ++specialBannerSeq, text }] });

    // Kobold pickpocket — prefers gold (partial purse), else a random bag item.
    if (p.attackKind === 'steal') {
      pushVfx({ kind: 'shake', id: vfxId(), magnitude: 0.5, t0: now });
      const inv = get().inventory.filter((st) => st.count > 0);
      if (inv.length === 0) {
        appendLog({ kind: 'info', text: `${ENEMIES[enemy.type].name} шарит по карманам, но ничего не урвал.` });
        return;
      }
      const goldStack = inv.find((st) => st.itemId === 'gold');
      const other = inv.filter((st) => st.itemId !== 'gold');
      const preferGold = !!goldStack && (other.length === 0 || Math.random() < 0.7);

      if (preferGold && goldStack) {
        const amount = rollGoldTheft(goldStack.count);
        const taken = takeGold(amount);
        if (taken <= 0) {
          appendLog({ kind: 'info', text: `${ENEMIES[enemy.type].name} шарит по карманам, но ничего не урвал.` });
          return;
        }
        announce(`${nm}: КРАЖА`);
        set({
          enemies: get().enemies.map((e) =>
            e.id === enemy.id
              ? { ...e, stolenItems: [...(e.stolenItems ?? []), { itemId: 'gold', count: taken }] }
              : e,
          ),
        });
        appendLog({
          kind: 'crit',
          text: `${ENEMIES[enemy.type].name} крадёт: Золото ×${taken}! (вернётся, если убить вора)`,
        });
        return;
      }

      const pick = other[Math.floor(Math.random() * other.length)] ?? inv[Math.floor(Math.random() * inv.length)];
      announce(`${nm}: КРАЖА`);
      set({
        inventory: get().inventory
          .map((st) => (st.itemId === pick.itemId ? { ...st, count: st.count - 1 } : st))
          .filter((st) => st.count > 0),
        enemies: get().enemies.map((e) =>
          e.id === enemy.id
            ? { ...e, stolenItems: [...(e.stolenItems ?? []), { itemId: pick.itemId, count: 1 }] }
            : e,
        ),
      });
      syncGoldFromInventory();
      appendLog({ kind: 'crit', text: `${ENEMIES[enemy.type].name} крадёт: ${ITEMS[pick.itemId].name}! (вернётся, если убить вора)` });
      return;
    }

    if (p.attackKind === 'summon') {
      const action = ENEMIES[enemy.type].actions?.find((a) => a.kind === 'summon');
      const summonType = action?.summonType ?? 'skeleton';
      const summonCount = action?.summonCount ?? 2;
      const tiles = necroSummonSlots(summonCount);
      if (tiles.length === 0) {
        appendLog({ kind: 'info', text: `${ENEMIES[enemy.type].name} тщетно взывает к мёртвым.` });
        return;
      }
      const label = action?.telegraph ?? 'ПРИЗЫВ';
      announce(`${nm}: ${label}`);
      appendLog({
        kind: 'crit',
        text: `${ENEMIES[enemy.type].name}: ${label} — появляются ${ENEMIES[summonType].name}!`,
      });
      spawnCombatSummons(summonType, summonCount);
      return;
    }

    if (p.attackKind === 'guard') {
      const action = ENEMIES[enemy.type].actions?.find((a) => a.kind === 'guard');
      const label = action?.telegraph ?? 'ЗАЩИТНАЯ СТОЙКА';
      announce(`${nm}: ${label}`);
      set({
        enemies: get().enemies.map((e) =>
          e.id === enemy.id
            ? {
                ...e,
                guardBonus: action?.defenseBonus ?? 4,
                counterReady: true,
              }
            : e,
        ),
      });
      appendLog({
        kind: 'crit',
        text: `${ENEMIES[enemy.type].name} принимает стойку: защита повышена, готов контрудар.`,
      });
      return;
    }

    if (p.attackKind === 'curse') {
      const action = ENEMIES[enemy.type].actions?.find((a) => a.kind === 'curse');
      let target = s.party.find((c) => c.id === p.target?.id && c.status === 'ok') ?? pickEnemyTarget(s.party);
      if (!target) return;
      const label = action?.telegraph ?? 'ПРОКЛЯТИЕ';
      announce(`${nm}: ${label}`);
      const amount = -(action?.atkDebuff ?? 3);
      const turns = action?.statusTurns ?? 2;
      const hadBlessing = !!(target.atkBuff && target.atkBuff.turns > 0 && target.atkBuff.amount > 0);
      const nextBuff = mergeCurseIntoAtkBuff(target.atkBuff, amount, turns);
      set({
        party: get().party!.map((c) =>
          c.id === target!.id ? { ...c, atkBuff: nextBuff } : c,
        ),
      });
      let curseLog: string;
      if (hadBlessing && nextBuff && nextBuff.amount > 0) {
        curseLog = `${ENEMIES[enemy.type].name} ослабляет благословение ${target.name}: ${amount} к атаке (осталось +${nextBuff.amount}, ${nextBuff.turns} р.).`;
      } else if (hadBlessing && !nextBuff) {
        curseLog = `${ENEMIES[enemy.type].name} снимает благословение с ${target.name}.`;
      } else {
        curseLog = `${ENEMIES[enemy.type].name} насылает ${label.toLowerCase()} на ${target.name}: ${amount} к атаке (${turns} р.).`;
      }
      appendLog({
        kind: 'crit',
        text: curseLog,
      });
      const idx = get().party!.findIndex((c) => c.id === target!.id);
      pushFloater({
        kind: 'status',
        text: `${amount} атк`,
        target: { kind: 'hero', partyIdx: idx },
        t0: now,
      });
      return;
    }


    if (p.attackKind === 'fear') {
      const action = ENEMIES[enemy.type].actions?.find((a) => a.kind === 'fear');
      let target = s.party.find((c) => c.id === p.target?.id && c.status === 'ok') ?? pickEnemyTarget(s.party);
      if (!target) return;
      const label = action?.telegraph ?? 'УЖАС';
      announce(`${nm}: ${label}`);
      if (statusResistTurns(target) > 0) {
        appendLog({
          kind: 'info',
          text: `${target.name} сопротивляется ужасу.`,
        });
        return;
      }
      set({
        party: get().party!.map((c) =>
          c.id === target!.id ? { ...c, forcedDefend: true } : c,
        ),
        specialBanners: [
          ...get().specialBanners,
          { id: ++specialBannerSeq, text: `${label}: ${target.name}` },
        ],
      });
      appendLog({
        kind: 'crit',
        text: `${ENEMIES[enemy.type].name} вселяет ужас в ${target.name} — пропустит следующий ход.`,
      });
      const idx = get().party!.findIndex((c) => c.id === target!.id);
      pushFloater({
        kind: 'status',
        text: 'УЖАС',
        target: { kind: 'hero', partyIdx: idx },
        t0: now,
      });
      return;
    }

    if (p.attackKind === 'storm') {
      const phaseCfg = getEnemyPhaseConfig(enemy);
      const action = ENEMIES[enemy.type].actions?.find((a) => a.kind === 'storm');
      const dice = phaseCfg?.stormDamage ?? action?.damageOverride ?? ENEMIES[enemy.type].damage;
      const dtype = phaseCfg?.stormType ?? action?.damageType ?? 'dark';
      const label = phaseCfg?.stormTelegraph ?? action?.telegraph ?? 'БУРЯ';
      announce(`${nm}: ${label}`);
      appendLog({ kind: 'crit', text: `${ENEMIES[enemy.type].name}: ${label}!` });
      pushVfx({ kind: 'shake', id: vfxId(), magnitude: 1.2, t0: now });
      for (const hero of s.party.filter((c) => c.status === 'ok')) {
        const o = rollAttack(enemy, hero, s.defending.has(hero.id), {
          damageOverride: dice,
          dtype,
          ignoreDefense: true,
        });
        if (o.miss) {
          appendLog({ kind: 'miss', text: `${ENEMIES[enemy.type].name} → ${hero.name}: промах.` });
          continue;
        }
        const hpBefore = hero.hp;
        const shieldBefore = hero.shield;
        const resistPct = damageHero(hero.id, o.damage, o.dtype, o.crit, enemy);
        const after = get().party?.find((c) => c.id === hero.id);
        const dealt = after
          ? hpBefore - after.hp + shieldBefore - after.shield
          : o.damage;
        appendLog({
          kind: o.crit ? 'crit' : 'damage',
          text: `${ENEMIES[enemy.type].name} → ${hero.name}: ${dealt}.${o.crit ? ' КРИТ!' : ''}${resistSuffix(o.dtype, resistPct)}`,
        });
      }
      return;
    }

    pushVfx({ kind: 'shake', id: vfxId(), magnitude: 1.1, t0: now });


    if (p.attackKind === 'blood-bite') {
      const action = ENEMIES[enemy.type].actions?.find((a) => a.kind === 'blood-bite');
      let target = s.party.find((c) => c.id === p.target?.id && c.status === 'ok') ?? pickEnemyTarget(s.party);
      if (!target) return;
      const guard = Object.entries(s.guarding).find(
        ([guardianId, protectedId]) => protectedId === target!.id && guardianId !== target!.id,
      );
      if (guard) {
        const guardian = s.party.find((c) => c.id === guard[0] && c.status === 'ok');
        if (guardian) {
          target = guardian;
          appendLog({ kind: 'info', text: `${guardian.name} принимает удар на себя.` });
        }
      }
      const label = action?.telegraph ?? 'КРОВАВЫЙ УКУС';
      announce(`${nm}: ${label}`);
      appendLog({ kind: 'crit', text: `${ENEMIES[enemy.type].name}: ${label}!` });
      const o = rollAttack(enemy, target, s.defending.has(target.id), {
        damageOverride: action?.damageOverride,
        dtype: action?.damageType,
        ignoreDefense: action?.ignoreDefense,
      });
      if (o.miss) {
        appendLog({ kind: 'miss', text: `${ENEMIES[enemy.type].name} → ${target.name}: промах.` });
        return;
      }
      const hpBefore = target.hp;
      const shieldBefore = target.shield;
      const resistPct = damageHero(target.id, o.damage, o.dtype, o.crit, enemy);
      const targetAfter = get().party?.find((c) => c.id === target!.id);
      const hpDealt = targetAfter ? Math.max(0, hpBefore - targetAfter.hp) : 0;
      const dealt = targetAfter
        ? hpBefore - targetAfter.hp + shieldBefore - targetAfter.shield
        : o.damage;
      appendLog({
        kind: o.crit ? 'crit' : 'damage',
        text: `${ENEMIES[enemy.type].name} → ${target.name}: ${dealt}.${o.crit ? ' КРИТ!' : ''}${resistSuffix(o.dtype, resistPct)}`,
      });
      applyEnemyLifesteal(enemy, hpDealt, 'blood-bite');
      return;
    }

    if (p.attackKind === 'swing') {
      const action = ENEMIES[enemy.type].actions?.find((a) => a.kind === 'swing');
      const label = action?.telegraph ?? 'РАЗМАХ';
      announce(`${nm}: ${label}`);
      appendLog({ kind: 'crit', text: `${ENEMIES[enemy.type].name}: ${label} — удар по всей партии!` });
      for (const hero of s.party.filter((c) => c.status === 'ok')) {
        const o = rollAttack(enemy, hero, s.defending.has(hero.id), {
          damageMult: action?.damageMult ?? 0.5,
        });
        if (o.miss) {
          appendLog({ kind: 'miss', text: `  → ${hero.name}: промах.` });
          continue;
        }
        const hpBefore = hero.hp;
        const shieldBefore = hero.shield;
        const resistPct = damageHero(hero.id, o.damage, o.dtype, o.crit, enemy);
        const after = get().party?.find((c) => c.id === hero.id);
        const dealt = after
          ? hpBefore - after.hp + shieldBefore - after.shield
          : o.damage;
        const hpDealt = after ? Math.max(0, hpBefore - after.hp) : 0;
        appendLog({
          kind: o.crit ? 'crit' : 'damage',
          text: `  → ${hero.name}: ${dealt}.${o.crit ? ' КРИТ!' : ''}${resistSuffix(o.dtype, resistPct)}`,
        });
        applyEnemyLifesteal(enemy, hpDealt, 'swing');
      }
      return;
    }

    if (p.attackKind === 'charge') {
      const action = ENEMIES[enemy.type].actions?.find((a) => a.kind === 'charge');
      let target = s.party.find((c) => c.id === p.target?.id && c.status === 'ok') ?? pickEnemyTarget(s.party);
      if (!target) return;
      const guard = Object.entries(s.guarding).find(
        ([guardianId, protectedId]) => protectedId === target!.id && guardianId !== target!.id,
      );
      if (guard) {
        const guardian = s.party.find((c) => c.id === guard[0] && c.status === 'ok');
        if (guardian) {
          target = guardian;
          appendLog({ kind: 'info', text: `${guardian.name} принимает удар на себя.` });
        }
      }
      const label = action?.telegraph ?? 'РАЗБЕГ';
      if (!p.chargePhase) {
        announce(`${nm}: ${label}`);
        appendLog({ kind: 'crit', text: `${ENEMIES[enemy.type].name}: ${label}!` });
      }
      const defending = s.defending.has(target.id);
      const o = rollAttack(enemy, target, defending, {
        damageOverride: action?.damageOverride,
        dtype: action?.damageType,
        ignoreDefense: action?.ignoreDefense,
      });
      if (o.miss) {
        appendLog({ kind: 'miss', text: `${ENEMIES[enemy.type].name} → ${target.name}: промах.` });
      } else {
        const hpBefore = target.hp;
        const shieldBefore = target.shield;
        const resistPct = damageHero(target.id, o.damage, o.dtype, o.crit, enemy);
        const targetAfter = get().party?.find((c) => c.id === target!.id);
        const dealt = targetAfter
          ? hpBefore - targetAfter.hp + shieldBefore - targetAfter.shield
          : o.damage;
        const hpDealt = targetAfter ? Math.max(0, hpBefore - targetAfter.hp) : 0;
        appendLog({
          kind: o.crit ? 'crit' : 'damage',
          text: `${ENEMIES[enemy.type].name} → ${target.name}: ${dealt}.${o.crit ? ' КРИТ!' : ''}${resistSuffix(o.dtype, resistPct)}`,
        });
        applyEnemyLifesteal(enemy, hpDealt, 'charge');
      }
      // Miss or braced target → the charger overextends and loses defense.
      if (o.miss || (!o.miss && defending)) {
        const penalty = action?.offBalancePenalty ?? 3;
        set({
          enemies: get().enemies.map((e) =>
            e.id === enemy.id ? { ...e, tempDefenseMod: -penalty } : e,
          ),
          specialBanners: [
            ...get().specialBanners,
            { id: ++specialBannerSeq, text: 'ПОТЕРЯ РАВНОВЕСИЯ' },
          ],
        });
        appendLog({
          kind: 'info',
          text: o.miss
            ? `${ENEMIES[enemy.type].name} промахивается и теряет равновесие (−${penalty} защиты до следующего хода).`
            : `${ENEMIES[enemy.type].name} бьёт в щит и теряет равновесие (−${penalty} защиты до следующего хода).`,
        });
      }
      return;
    }

    const action = ENEMIES[enemy.type].actions?.find((a) => a.kind === p.attackKind);
    // Targeted special — cover can intercept it just like a normal attack.
    let target = s.party.find((c) => c.id === p.target?.id && c.status === 'ok') ?? pickEnemyTarget(s.party);
    if (!target) return;
    const guard = Object.entries(s.guarding).find(
      ([guardianId, protectedId]) => protectedId === target!.id && guardianId !== target!.id,
    );
    if (guard) {
      const guardian = s.party.find((c) => c.id === guard[0] && c.status === 'ok');
      if (guardian) {
        target = guardian;
        appendLog({ kind: 'info', text: `${guardian.name} принимает удар на себя.` });
      }
    }
    const label = action?.telegraph ?? (p.attackKind === 'venom' ? 'ЯДОВИТЫЙ УКУС' : 'ОГЛУШАЮЩИЙ УДАР');
    announce(`${nm}: ${label}`);
    appendLog({ kind: 'crit', text: `${ENEMIES[enemy.type].name}: ${label}!` });
    const o = rollAttack(enemy, target, s.defending.has(target.id), {
      damageMult: action?.damageMult ?? 1,
    });
    if (o.miss) {
      appendLog({ kind: 'miss', text: `${ENEMIES[enemy.type].name} → ${target.name}: промах.` });
      return;
    }
    const hpBefore = target.hp;
    const shieldBefore = target.shield;
    const resistPct = damageHero(target.id, o.damage, o.dtype, o.crit, enemy);
    const targetAfter = get().party?.find((c) => c.id === target.id);
    const dealt = targetAfter
      ? hpBefore - targetAfter.hp + shieldBefore - targetAfter.shield
      : o.damage;
    const hpDealt = targetAfter ? Math.max(0, hpBefore - targetAfter.hp) : 0;
    appendLog({
      kind: o.crit ? 'crit' : 'damage',
      text: `${ENEMIES[enemy.type].name} → ${target.name}: ${dealt}.${o.crit ? ' КРИТ!' : ''}${resistSuffix(o.dtype, resistPct)}`,
    });
    applyEnemyLifesteal(enemy, hpDealt, p.attackKind);
    if (p.attackKind === 'venom' && Math.random() < (action?.statusChance ?? 1)) {
      const cur = get().party?.find((c) => c.id === target.id);
      if (cur && cur.status === 'ok') {
        const turns = Math.max(1, (action?.statusTurns ?? 2) - statusResistTurns(cur));
        const power = action?.statusPower ?? 2;
        set({
          party: get().party!.map((c) =>
            c.id === target!.id ? { ...c, poison: { turns, power } } : c,
          ),
        });
        appendLog({ kind: 'info', text: `${cur.name} отравлен.` });
        pushFloater({
          kind: 'status',
          text: 'ЯД',
          target: { kind: 'hero', partyIdx: get().party!.findIndex((c) => c.id === cur.id) },
          t0: performance.now(),
        });
      }
      return;
    }
    if (p.attackKind === 'stun' && Math.random() < (action?.statusChance ?? 0.3)) {
      const cur = get().party?.find((c) => c.id === target.id);
      // CON toughness can shrug off the stun entirely.
      if (cur && cur.status === 'ok' && statusResistTurns(cur) < (action?.statusTurns ?? 1)) {
        set({ party: get().party!.map((c) => (c.id === target!.id ? { ...c, stunned: action?.statusTurns ?? 1 } : c)) });
        appendLog({ kind: 'info', text: `${target.name} оглушён!` });
        const idx = get().party!.findIndex((c) => c.id === target.id);
        pushFloater({ kind: 'status', text: 'ОГЛУШЁН', target: { kind: 'hero', partyIdx: idx }, t0: performance.now() });
      }
    }
  }

  function enemyMeleeLunge(enemy: Enemy, t0: number, stepDelay = 0) {
    const s = get();
    const slot = s.combat?.frontSlots.find((sl) => sl.enemyId === enemy.id);
    const originX = slot?.x ?? enemy.x;
    const originY = slot?.y ?? enemy.y;
    return makeEnemyLungeFrom(originX, originY, t0 + stepDelay, ACTION_END_MS, 0.5, false);
  }

  function makeEnemyLungeFrom(
    originX: number,
    originY: number,
    t0: number,
    dur: number,
    magnitude: number,
    backward: boolean,
  ) {
    const s = get();
    const ddx = s.logical.x - originX;
    const ddy = s.logical.y - originY;
    const dist = Math.hypot(ddx, ddy) || 1;
    const sign = backward ? -1 : 1;
    return {
      t0,
      dur,
      dvx: sign * (ddx / dist) * magnitude,
      dvy: sign * (ddy / dist) * magnitude,
    };
  }

  function chargeOriginFor(enemy: Enemy): { x: number; y: number } {
    const slot = get().combat?.frontSlots.find((sl) => sl.enemyId === enemy.id);
    return { x: slot?.x ?? enemy.x, y: slot?.y ?? enemy.y };
  }

  function chargePending(
    enemyId: string,
    heroId: string,
    phase: ChargePhase,
    t0: number,
    endAt: number,
    resolved: boolean,
    applyAt: number,
  ): PendingAction {
    return {
      actor: { kind: 'enemy', id: enemyId },
      target: { kind: 'hero', id: heroId },
      action: 'attack',
      attackKind: 'charge',
      chargePhase: phase,
      startedAt: t0,
      applyAt,
      endAt,
      resolved,
    };
  }

  /** Minotaur charge execution — pump on the spot, back-step, then strike. */
  function beginChargeSequence(enemy: Enemy, heroId: string, t0: number) {
    warmSfxId(monsterActionAbilitySfxId(enemy.type, 'charge'));
    warmSfxId(`monster_${enemy.type}_ability`);
    warmSfxId(`monster_${enemy.type}_attack`);
    warmSfxId(`monster_${enemy.type}_crit`);
    warmSfxId('melee_hit');
    playMonsterActionAbilitySfx(enemy.type, 'charge');
    set({
      enemies: get().enemies.map((e) =>
        e.id === enemy.id ? { ...e, state: 'attack' as const, lunge: null } : e,
      ),
      combat: {
        ...get().combat!,
        pending: chargePending(
          enemy.id,
          heroId,
          'pump1',
          t0,
          t0 + CHARGE_PUMP_MS,
          true,
          t0 + CHARGE_PUMP_MS,
        ),
        awaitingHero: false,
      },
    });
  }

  function advanceChargePhase(p: PendingAction) {
    const enemy = get().enemies.find((e) => e.id === p.actor.id);
    const heroId = p.target?.kind === 'hero' ? p.target.id : null;
    if (!enemy || enemy.hp <= 0 || !heroId) {
      set({ combat: { ...get().combat!, pending: null } });
      advanceTurn();
      return;
    }
    const now = performance.now();
    const { x: originX, y: originY } = chargeOriginFor(enemy);
    const phase = p.chargePhase;
    if (phase === 'pump1') {
      const t0 = now;
      const lunge = makeEnemyLungeFrom(
        originX,
        originY,
        t0,
        CHARGE_BACK_MS,
        CHARGE_BACK_LUNGE,
        true,
      );
      set({
        enemies: get().enemies.map((e) =>
          e.id === enemy.id ? { ...e, state: 'attack' as const, lunge } : e,
        ),
        combat: {
          ...get().combat!,
          pending: chargePending(
            enemy.id,
            heroId,
            'back',
            t0,
            t0 + CHARGE_BACK_MS,
            true,
            t0 + CHARGE_BACK_MS,
          ),
        },
      });
      return;
    }
    if (phase === 'back') {
      const t0 = now;
      warmSfxId(`monster_${enemy.type}_attack`);
      warmSfxId(`monster_${enemy.type}_crit`);
      warmSfxId('melee_hit');
      playMonsterAttackSfx(enemy.type);
      const lunge = makeEnemyLungeFrom(
        originX,
        originY,
        t0,
        ACTION_END_MS,
        CHARGE_STRIKE_LUNGE,
        false,
      );
      set({
        enemies: get().enemies.map((e) =>
          e.id === enemy.id ? { ...e, state: 'attack' as const, lunge } : e,
        ),
        combat: {
          ...get().combat!,
          pending: chargePending(
            enemy.id,
            heroId,
            'strike',
            t0,
            t0 + ACTION_END_MS,
            false,
            t0 + ACTION_APPLY_MS,
          ),
        },
      });
    }
  }

  /** Hero melee landed into guard — roll now, animate after the hero swing ends. */
  function scheduleEnemyCounter(enemyId: string, hero: Character): boolean {
    const s = get();
    if (!s.combat) return false;
    const enemy = s.enemies.find((e) => e.id === enemyId);
    if (!enemy || enemy.hp <= 0 || !enemy.counterReady) return false;

    const guardAction = ENEMIES[enemy.type].actions?.find((a) => a.kind === 'guard');
    const outcome = rollAttack(enemy, hero, false, {
      damageMult: guardAction?.counterDamageMult ?? 0.5,
    });
    set({
      enemies: s.enemies.map((e) =>
        e.id === enemy.id ? { ...e, counterReady: false } : e,
      ),
      combat: {
        ...s.combat,
        queuedCounter: { enemyId: enemy.id, heroId: hero.id, outcome },
      },
    });
    return true;
  }

  /** Start the counter attack animation (hero swing already resolved). */
  function beginEnemyCounter(
    q: NonNullable<CombatState['queuedCounter']>,
  ): boolean {
    const s = get();
    if (!s.combat) return false;
    const enemy = s.enemies.find((e) => e.id === q.enemyId);
    if (!enemy || enemy.hp <= 0) {
      set({ combat: { ...s.combat, queuedCounter: null, pending: null } });
      advanceTurn();
      return false;
    }

    const now = performance.now();
    warmSfxId(`monster_${enemy.type}_attack`);
    warmSfxId(`monster_${enemy.type}_crit`);
    warmSfxId('melee_hit');
    playMonsterAttackSfx(enemy.type);
    const lunge = enemyMeleeLunge(enemy, now);
    set({
      enemies: s.enemies.map((e) => {
        if (e.id === enemy.id) return { ...e, state: 'attack' as const, lunge };
        if (e.hp > 0 && (e.state === 'hit' || e.state === 'attack')) {
          return { ...e, state: 'idle' as const };
        }
        return e;
      }),
      specialBanners: [
        ...get().specialBanners,
        { id: ++specialBannerSeq, text: 'КОНТРУДАР' },
      ],
      combat: {
        ...s.combat,
        queuedCounter: null,
        counterStrike: q,
        pending: {
          actor: { kind: 'enemy', id: enemy.id },
          target: { kind: 'hero', id: q.heroId },
          action: 'attack',
          attackKind: 'counter',
          startedAt: now,
          applyAt: now + ACTION_APPLY_MS,
          endAt: now + ACTION_END_MS,
          resolved: false,
        },
      },
    });
    return true;
  }

  function applyEnemyCounterStrike() {
    const s = get();
    const strike = s.combat?.counterStrike;
    if (!strike || !s.party) return;
    const enemy = s.enemies.find((e) => e.id === strike.enemyId);
    const hero = s.party.find((c) => c.id === strike.heroId);
    if (!enemy || !hero) return;

    const { outcome } = strike;
    const now = performance.now();
    if (outcome.miss) {
      appendLog({
        kind: 'miss',
        text: `${ENEMIES[enemy.type].name} контратакует ${hero.name}: промах.`,
      });
      const partyIdx = s.party.findIndex((c) => c.id === hero.id);
      pushFloater({
        kind: 'miss',
        text: 'мимо',
        target: { kind: 'hero', partyIdx },
        t0: now,
      });
      return;
    }

    pushVfx({
      kind: 'shake',
      id: vfxId(),
      magnitude: outcome.crit ? 1.0 : 0.5,
      t0: now,
    });
    const before = s.party.find((c) => c.id === hero.id);
    const counterResist = damageHero(hero.id, outcome.damage, outcome.dtype, outcome.crit, enemy);
    const after = get().party?.find((c) => c.id === hero.id);
    const counterDealt = before && after
      ? before.hp - after.hp + before.shield - after.shield
      : outcome.damage;
    appendLog({
      kind: outcome.crit ? 'crit' : 'damage',
      text: `${ENEMIES[enemy.type].name} контратакует ${hero.name}: ${counterDealt}.${outcome.crit ? ' КРИТ!' : ''}${resistSuffix(outcome.dtype, counterResist)}`,
    });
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

    // Guard counter — animation already playing; apply the pre-rolled strike.
    if (p.actor.kind === 'enemy' && p.attackKind === 'counter') {
      applyEnemyCounterStrike();
      set({
        combat: {
          ...get().combat!,
          pending: { ...p, resolved: true },
          counterStrike: null,
        },
      });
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
    if (p.actor.kind === 'enemy' && p.attackKind && p.attackKind !== 'normal' && p.attackKind !== 'counter') {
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
    const marked =
      p.target?.kind === 'enemy'
      && s.combat.hunterMark?.enemyId === p.target.id
      && s.combat.hunterMark.turns > 0;
    const outcome = rollAttack(actor, target, !!targetDefending, {
      accuracyBonus: marked && p.actor.kind === 'hero' ? MARK_HIT_BONUS : 0,
      damageBonus: marked && p.actor.kind === 'hero' ? MARK_DAMAGE_BONUS : 0,
    });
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
    let landedMeleeHit = false;

    if (outcome.miss) {
      appendLog({ kind: 'miss', text: `${actorName} → ${targetName}: промах.` });
      pushFloater({
        kind: 'miss',
        text: 'мимо',
        target: targetIsHero ? { kind: 'hero', partyIdx } : { kind: 'enemy', enemyId: p.target!.id },
        t0: now,
      });
    } else {
      const critTag = outcome.crit ? ' КРИТ!' : '';
      const shakeMag = outcome.crit ? 1.0 : 0.5;
      pushVfx({ kind: 'shake', id: vfxId(), magnitude: targetIsHero ? shakeMag : shakeMag * 0.6, t0: now });
      if (targetIsEnemy) {
        const foe = get().enemies.find((e) => e.id === p.target!.id);
        if (foe) playEnemyHurtSfx(foe.type, outcome.crit);
        else playSfx('melee_hit');
      }

      // Enemy hits show a number over the enemy; hero hits go through
      // damageHero (unified feedback). Resistance is applied at the sink.
      if (targetIsEnemy) {
        const { final, resistPct } = damageEnemyTyped(p.target!.id, outcome.damage, outcome.dtype);
        appendLog({
          kind: outcome.crit ? 'crit' : 'damage',
          text: `${actorName} → ${targetName}: ${final}.${critTag}${resistSuffix(outcome.dtype, resistPct)}`,
        });
        pushFloater({
          kind: 'damage',
          dtype: outcome.dtype,
          crit: outcome.crit,
          text: outcome.crit ? `−${final} КРИТ!` : `−${final}`,
          target: { kind: 'enemy', enemyId: p.target!.id },
          t0: now,
        });
        if (p.actor.kind === 'hero' && p.action === 'attack' && 'attributes' in actor) {
          applyWeaponOnHit(actor as Character, mainWeapon((actor as Character).equipment), p.target!.id, final);
          landedMeleeHit = true;
        }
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
        const beforeHero = s.party.find((c) => c.id === heroTargetId);
        const resistPct = damageHero(heroTargetId, outcome.damage, outcome.dtype, outcome.crit, p.actor.kind === 'enemy' ? actor as Enemy : undefined);
        const afterHero = get().party?.find((c) => c.id === heroTargetId);
        const dealt = beforeHero && afterHero
          ? beforeHero.hp - afterHero.hp + beforeHero.shield - afterHero.shield
          : outcome.damage;
        const hpDealt = beforeHero && afterHero
          ? Math.max(0, beforeHero.hp - afterHero.hp)
          : 0;
        appendLog({
          kind: outcome.crit ? 'crit' : 'damage',
          text: `${actorName} → ${targetName}: ${dealt}.${critTag}${resistSuffix(outcome.dtype, resistPct)}`,
        });
        if (p.actor.kind === 'enemy') {
          applyEnemyLifesteal(actor as Enemy, hpDealt, p.attackKind ?? 'normal');
        }
        // The necromancer's strike is venomous — poison the struck hero.
        if (p.actor.kind === 'enemy' && (actor as Enemy).type === 'necromancer') {
          const cur = get().party?.find((c) => c.id === heroTargetId);
          if (cur && cur.status === 'ok') {
            const turns = Math.max(1, 3 - statusResistTurns(cur)); // CON toughness
            set({ party: get().party!.map((c) => (c.id === heroTargetId ? { ...c, poison: { turns, power: 3 } } : c)) });
            appendLog({ kind: 'info', text: `  ${cur.name} отравлен.` });
          }
        }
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
      const actingHero = get().party?.find((c) => c.id === actor.id);
      const stillThere = get().enemies.find((e) => e.id === p.target!.id);
      if (
        actingHero?.status === 'ok'
        && heroStats.dualWield
        && heroStats.offhandDamage
        && stillThere
        && stillThere.hp > 0
      ) {
        const off = rollAttack(actor, stillThere, false, {
          damageOverride: heroStats.offhandDamage,
        });
        const now2 = performance.now();
        if (off.miss) {
          appendLog({ kind: 'miss', text: `${actorName} (вторая рука) → ${targetName}: промах.` });
          pushFloater({ kind: 'miss', text: 'мимо', target: { kind: 'enemy', enemyId: p.target!.id }, seq: 1, t0: now2 });
        } else {
          const critTag = off.crit ? ' КРИТ!' : '';
          const { final, resistPct } = damageEnemyTyped(p.target!.id, off.damage, off.dtype);
          playEnemyHurtSfx(stillThere.type, off.crit);
          appendLog({
            kind: off.crit ? 'crit' : 'damage',
            text: `${actorName} (вторая рука) → ${targetName}: ${final}.${critTag}${resistSuffix(off.dtype, resistPct)}`,
          });
          pushFloater({
            kind: 'damage', dtype: off.dtype, crit: off.crit,
            text: off.crit ? `−${final} КРИТ!` : `−${final}`,
            target: { kind: 'enemy', enemyId: p.target!.id }, seq: 1, t0: now2,
          });
          pushVfx({ kind: 'shake', id: vfxId(), magnitude: 0.3, t0: now2 });
          fireMeleeVfxForClass((actor as Character).classId, enemyVfxScreenPos(p.target!.id));
          applyWeaponOnHit(actor as Character, offhandWeapon(actor as Character), p.target!.id, final);
          landedMeleeHit = true;
        }
      }
    }

    if (
      landedMeleeHit
      && p.actor.kind === 'hero'
      && p.action === 'attack'
      && targetIsEnemy
      && 'attributes' in actor
    ) {
      scheduleEnemyCounter(p.target!.id, actor as Character);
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
    blocked: Set<string> = new Set(),
  ): { x: number; y: number; lateral: number }[] {
    const free = (x: number, y: number) => tileAt(map, x, y) !== 'wall' && !blocked.has(`${x},${y}`);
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
    const open = defs.filter(([d, , ox, oy]) => free(px + d * fdx + ox, py + d * fdy + oy));
    const built = open.map(([, rd, ox, oy, lateral]) => ({
      x: px + rd * fdx + ox,
      y: py + rd * fdy + oy,
      lateral,
    }));
    if (built.length > 0) return built;

    // Fallback for tight corridor: just the engagement tile (pushed).
    if (free(px + fdx, py + fdy)) {
      return [{ x: px + 1.25 * fdx, y: py + 1.25 * fdy, lateral: 0 }];
    }
    // Cornered: nothing straight ahead. Take ANY free neighbour, preferring the
    // one most in the facing direction — the fight must always have ≥1 slot.
    const neigh: { x: number; y: number; dot: number }[] = [];
    for (let oy = -1; oy <= 1; oy++) for (let ox = -1; ox <= 1; ox++) {
      if ((ox === 0 && oy === 0) || !free(px + ox, py + oy)) continue;
      neigh.push({ x: px + ox, y: py + oy, dot: ox * fdx + oy * fdy });
    }
    if (neigh.length > 0) {
      neigh.sort((a, b) => b.dot - a.dot);
      const n = neigh[0];
      return [{ x: px + (n.x - px) * 1.25, y: py + (n.y - py) * 1.25, lateral: 0 }];
    }
    // Fully walled in (shouldn't happen if an enemy reached us) — degenerate
    // slot on the engagement tile so combat still functions.
    return [{ x: px + 1.25 * fdx, y: py + 1.25 * fdy, lateral: 0 }];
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
    blocked: Set<string> = new Set(),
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
    return tiles.filter((c) => tileAt(map, c.x, c.y) !== 'wall' && !blocked.has(`${c.x},${c.y}`));
  }

  /** Free staging tiles available for conjured minions this turn.
   *  Empty when the fight is already at the enemy cap or there's no room. */
  function necroSummonSlots(count = 2): { x: number; y: number }[] {
    const s = get();
    if (!s.combat || !s.map) return [];
    const SUMMON_CAP = 6;
    const live = s.enemies.filter((e) => e.hp > 0).length;
    const room = SUMMON_CAP - live;
    if (room <= 0) return [];
    const staging = computeStagingTiles(s.map, s.logical.x, s.logical.y, s.logical.facing);
    const occupied = new Set(
      s.enemies.filter((e) => e.hp > 0).map((e) => `${Math.round(e.x)},${Math.round(e.y)}`),
    );
    const free = staging.filter((t) => !occupied.has(`${t.x},${t.y}`));
    return free.slice(0, Math.min(count, room));
  }

  /** Match enemies to front slots respecting which SIDE each enemy stands on
   *  (relative to the party's facing), not just raw distance — so an enemy on
   *  the right lands in the right slot. Optimal min-cost assignment (slots ≤ 3,
   *  so brute force is trivial); leftovers become the waiting queue. */
  function assignEnemiesToSlots(
    candidates: { x: number; y: number; lateral: number }[],
    allEnemies: Enemy[],
    px: number,
    py: number,
    facing: Facing,
  ): { slots: CombatSlot[]; waiting: string[] } {
    // No back rank any more — every enemy competes for the front line equally
    // (the row/back-rank mechanic was removed; all combatants can hit all).
    const enemies = allEnemies;
    const extraWaiting: string[] = [];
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
    const waiting = [...enemies.filter((_, i) => !used.has(i)).map((e) => e.id), ...extraWaiting];
    return { slots, waiting };
  }

  function checkSlotPromotion(now: number) {
    const s = get();
    if (!s.combat) return;
    let nextSlots = s.combat.frontSlots.slice();
    let nextWaiting = s.combat.waitingIds.slice();
    const moved = new Map<string, { x: number; y: number }>();
    let changed = false;

    const isLiving = (id: string | null | undefined) => {
      if (!id) return false;
      const e = s.enemies.find((en) => en.id === id);
      return !!e && e.hp > 0;
    };
    const livingFrontCount = () => nextSlots.filter((sl) => isLiving(sl.enemyId)).length;
    const livingWaiters = () => nextWaiting.some((id) => isLiving(id));

    // Phase 1: free dead seats. Normally after DEATH_HOLD so the corpse can
    // play out; IMMEDIATELY if the front has no living target but waiters are
    // queued — otherwise the hero turn softlocks (`performHeroAction` needs a
    // living front seat).
    for (let i = 0; i < nextSlots.length; i++) {
      const slot = nextSlots[i];
      if (!slot.enemyId) continue;
      const e = s.enemies.find((en) => en.id === slot.enemyId);
      if (!e) {
        nextSlots[i] = { ...slot, enemyId: null };
        changed = true;
        continue;
      }
      if (e.hp > 0 || e.diedAt == null) continue;
      const softlocked = livingFrontCount() === 0 && livingWaiters();
      if (!softlocked && now - e.diedAt < DEATH_HOLD_MS) continue;
      nextSlots[i] = { ...slot, enemyId: null };
      changed = true;
    }

    // Phase 2: slide waiters into empty front seats right away so they are
    // attackable (and the fight can't stall with only back-rank bodies).
    while (true) {
      const freeIdx = nextSlots.findIndex((sl) => !sl.enemyId);
      if (freeIdx < 0) break;
      const waiterId = nextWaiting.find((id) => isLiving(id));
      if (!waiterId) break;
      nextWaiting = nextWaiting.filter((id) => id !== waiterId);
      const slot = nextSlots[freeIdx];
      nextSlots[freeIdx] = { ...slot, enemyId: waiterId };
      moved.set(waiterId, { x: slot.x, y: slot.y });
      changed = true;
    }

    // Phase 3: a LONE survivor standing on a flank steps in to the centre
    // (one enemy off to the side looks odd). Only when a single enemy remains
    // and the centre is free — never a multi-enemy sideways shuffle. Gated to
    // round ≥ 2 so an enemy that just approached on a diagonal first SETTLES on
    // its near flank (round 1), then marches to the centre the NEXT round.
    const live = nextSlots.filter((sl) => isLiving(sl.enemyId));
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
          // Reinforcement / waiter steps into the freed front seat.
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
    ...createUiSlice(set, get),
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
    pendingNpcTalk: null,
    defending: new Set(),
    guarding: {},
    lastRestAt: null,
    gold: 0,
    lastGoldGainAt: null,
    lastGoldGainAmount: 0,
    inventory: [],
    seenItems: new Set(),
    bestiaryKnowledge: {},
    lastLootAt: null,
    lastLootSummary: null,
    lastSecretAt: null,
    lastSecretSummary: null,
    lootHaul: null,
    chestOpeningId: null,
    pendingLevelUpOffer: null,
    damageFx: [],
    pruneDamageFx: (now) => {
      const fx = get().damageFx;
      if (fx.length === 0) return;
      const fresh = fx.filter((d) => now - d.t0 < DAMAGE_FX_MS);
      if (fresh.length !== fx.length) set({ damageFx: fresh });
    },
    floaters: [],
    pruneFloaters: (now) => {
      const fl = get().floaters;
      if (fl.length === 0) return;
      const fresh = fl.filter((f) => now - f.t0 < floaterLifetime(f));
      if (fresh.length !== fl.length) set({ floaters: fresh });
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
      playSfx('quest_start');
      logPlaytestQuest(id, 'active', 0);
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
      playSfx('quest_complete');
      logPlaytestQuest(id, 'completed', cur.stageIdx);
      // Grant reward.
      const r = def.reward;
      if (r) {
        if (r.gold) gainGold(r.gold);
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
    hoveredNpcId: null,
    doorPropId: null,
    chestPromptId: null,
    campfirePromptId: null,
    restBeatCampfireId: null,
    currentMapId: 'm1-entry',
    mapStates: {},
    openedSecrets: new Set(),
    specialBanners: [],
    dismissSpecialBanner: (id) =>
      set({ specialBanners: get().specialBanners.filter((b) => b.id !== id) }),
    npcs: [],
    worldFlags: new Set<string>(),
    dialogue: null,
    shopVendorId: null,
    bayunShop: rollBayunShop(new Set()),
    shopRestockCount: 0,

    setParty: (party) => {
      set({ party });
      beginPlaytestSession(party);
    },
    setMap: (map) => set({ map }),
    setWorldFlag: (flag) => {
      if (get().worldFlags.has(flag)) return;
      set({ worldFlags: new Set(get().worldFlags).add(flag) });
      if (flag === 'demo-won') logPlaytestDemoComplete();
      runTriggers({ kind: 'flag-set', flag });
    },
    hasWorldFlag: (flag) => get().worldFlags.has(flag),
    pendingCutscene: null,
    playCutscene: (id) => set({ pendingCutscene: id }),
    dismissCutscene: () => {
      const id = get().pendingCutscene;
      set({ pendingCutscene: null });
      if (id === 'intro') get().startQuest('echo-in-halls');
      if (id === 'demo-outro') {
        get().completeQuest('cat-bargain');
        get().setWorldFlag('demo-won');
        if (isPlaytestTelemetryActive() || hasPlaytestLog()) {
          set({ pendingDemoComplete: true });
        } else {
          get().returnToMenu();
        }
      }
      if (id) logPlaytestCutsceneEnd(id);
    },
    pendingDemoComplete: false,
    finishDemoComplete: () => set({ pendingDemoComplete: false }),

    addItems: (stacks, opts) => {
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
        gold: goldCount(inv),
        ...(opts?.silent
          ? {}
          : {
              lastLootAt: performance.now(),
              lastLootSummary: summaryParts.join(', '),
            }),
      });
      // Match ToastHost: no loot chime mid-combat or when the haul modal owns the feedback.
      if (!opts?.silent && get().scene !== 'combat' && !get().lootHaul) {
        playSfx('loot_gain');
      }
    },

    clearLootHaul: () => {
      const chestId = get().lootHaul?.chestId;
      set({ lootHaul: null });
      if (!chestId) return;
      window.clearTimeout(chestLootVanishTimer);
      chestLootVanishTimer = window.setTimeout(() => {
        set((s) => ({
          props: s.props.map((p) =>
            p.id === chestId ? { ...p, looted: true } : p,
          ),
        }));
      }, CHEST_LOOT_VANISH_MS);
    },
    dismissLevelUpOffer: () => set({ pendingLevelUpOffer: null }),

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
      playSfx('item_equip');
      const slot = targetHand ?? def.slot ?? 'hand';
      logPlaytestEquip(heroId, hero.name, itemId, slot);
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
      playSfx('item_unequip');
      logPlaytestUnequip(heroId, hero.name, itemId, slot);
      return true;
    },

    markItemSeen: (itemId) => {
      const seen = get().seenItems;
      if (seen.has(itemId)) return;
      const next = new Set(seen);
      next.add(itemId);
      set({ seenItems: next });
    },

    // ── NPC dialogue ─────────────────────────────────────────────────────
    interactNpc: (npcId) => {
      const s = get();
      if (s.combat || s.dialogue || s.pendingEngage || s.pendingNpcTalk) return;
      const npc = s.npcs.find((n) => n.id === npcId && !n.gone && !n.hostile);
      if (!npc) return;
      if (!isCardinallyAdjacent(s.logical.x, s.logical.y, npc.x, npc.y)) return;
      const def = NPCS[npc.type];
      if (!DIALOGUES[def.dialogueId]) return;
      const facing = facingToward(s.logical.x, s.logical.y, npc.x, npc.y);
      // Greeting stops the proximity auto-trigger from firing every step.
      set({
        logical: { ...s.logical, facing },
        npcs: s.npcs.map((n) => (n.id === npcId ? { ...n, talkedTo: true } : n)),
        pendingNpcTalk: npcId,
      });
      // Step / turn still running — tickAnim will chain the face-toward + talk.
      if (get().anim) return;
      resumePendingNpcTalk();
    },

    chooseDialogueOption: (idx) => {
      const s = get();
      const d = s.dialogue;
      if (!d) return;
      const npc = s.npcs.find((n) => n.id === d.npcId);
      const def = npc ? NPCS[npc.type] : null;
      const dlg = def ? DIALOGUES[def.dialogueId] : null;
      const node = dlg?.nodes[d.nodeId];
      if (!dlg || !node) return;
      const opt = node.options[idx];
      if (!opt || !condMet(opt.cond, dialogueCtx())) return;

      // Record the player's line.
      set({ dialogue: { ...d, history: [...d.history, { speaker: 'player', text: opt.text }] } });
      applyDialogueEffects(opt.effects ?? [], d.npcId);
      // An effect (go-hostile) may have torn down the conversation.
      if (!get().dialogue) return;

      // Resolve where we go next (skill checks route success/fail; UI for the
      // odds is Phase 2 — the roll itself is live).
      let toId: string | 'end' | undefined = opt.to;
      if (opt.check) {
        const party = get().party ?? [];
        const attrVal = party.reduce((m, c) => Math.max(m, c.attributes[opt.check!.attr]), 0);
        const r = rollSkill(attrVal, opt.check.dc);
        toId = r.success ? opt.check.success : opt.check.fail;
      }
      if (!toId || toId === 'end') { get().closeDialogue(); return; }
      const nextNode = dlg.nodes[toId];
      if (!nextNode) { get().closeDialogue(); return; }
      applyDialogueEffects(nextNode.onEnter ?? [], d.npcId);
      if (!get().dialogue) return;
      const cur = get().dialogue!;
      set({
        dialogue: {
          npcId: d.npcId,
          nodeId: toId,
          history: [...cur.history, { speaker: nextNode.speaker ?? 'npc', text: nextNode.text }],
        },
      });
    },

    closeDialogue: () => set({ dialogue: null }),

    openShop: (vendorId) => {
      if (vendorId !== 'bayun') return;
      set({ shopVendorId: vendorId, dialogue: null });
      playSfx('ui_open');
      logPlaytestShopOpen(vendorId, get().currentMapId, goldCount(get().inventory));
    },
    closeShop: () => {
      const vendorId = get().shopVendorId;
      if (!vendorId) return;
      playSfx('ui_click');
      set({ shopVendorId: null });
      logPlaytestShopClose(vendorId, get().currentMapId);
    },
    refreshBayunShop: () => {
      set({
        bayunShop: rollBayunShop(get().worldFlags),
        shopRestockCount: get().shopRestockCount + 1,
      });
    },
    buyFromShop: (itemId) => {
      const s = get();
      if (!s.shopVendorId) return { ok: false, text: 'Торговля недоступна.' };
      const offer = s.bayunShop.find((o) => o.itemId === itemId);
      if (!offer || offer.stock <= 0) return { ok: false, text: 'Товар закончился.' };
      const def = ITEMS[itemId];
      if (!def) return { ok: false, text: 'Неизвестный предмет.' };
      const price = partyBuyPrice(def);
      if (goldCount(s.inventory) < price) return { ok: false, text: 'Недостаточно золота.' };
      if (!spendGold(price)) return { ok: false, text: 'Недостаточно золота.' };
      get().addItems([{ itemId, count: 1 }], { silent: true });
      const nextShop = s.bayunShop.map((o) =>
        o.itemId === itemId ? { ...o, stock: o.stock - 1 } : o,
      );
      set({ bayunShop: nextShop.filter((o) => o.stock > 0) });
      playSfx('loot_gain');
      return { ok: true, text: `Куплено: ${def.name} (−${price} золота).` };
    },
    sellToVendor: (itemId) => {
      const s = get();
      if (!s.shopVendorId) return { ok: false, text: 'Торговля недоступна.' };
      if (!canSellToVendor(itemId)) return { ok: false, text: 'Это не продать.' };
      const stack = s.inventory.find((st) => st.itemId === itemId);
      if (!stack || stack.count <= 0) return { ok: false, text: 'Предмета нет.' };
      const def = ITEMS[itemId];
      const price = partySellPrice(def);
      consumeOneItem(itemId);
      get().addItems([{ itemId: 'gold', count: price }], { silent: true });
      playSfx('loot_gain');
      return { ok: true, text: `Продано: ${def.name} (+${price} золота).` };
    },
    commitShopSell: (staged) => {
      const s = get();
      if (!s.shopVendorId) return { ok: false, text: 'Торговля недоступна.' };
      const entries = Object.entries(staged).filter(([, c]) => (c ?? 0) > 0) as [ItemId, number][];
      if (entries.length === 0) return { ok: false, text: 'Выберите, что продать.' };
      let totalGold = 0;
      for (const [itemId, count] of entries) {
        if (!canSellToVendor(itemId)) return { ok: false, text: 'Это не продать.' };
        const def = ITEMS[itemId];
        if (!def) return { ok: false, text: 'Неизвестный предмет.' };
        const have = sellableInventoryCount(itemId);
        if (have < count) return { ok: false, text: `Недостаточно: ${def.name}.` };
        totalGold += partySellPrice(def) * count;
      }
      let inv = [...s.inventory];
      for (const [itemId, count] of entries) {
        const idx = inv.findIndex((st) => st.itemId === itemId);
        if (idx < 0) return { ok: false, text: 'Предмета нет.' };
        const next = inv[idx].count - count;
        inv = inv
          .map((st, i) => (i === idx ? { ...st, count: next } : st))
          .filter((st) => st.count > 0);
      }
      set({ inventory: inv });
      get().addItems([{ itemId: 'gold', count: totalGold }], { silent: true });
      syncGoldFromInventory();
      playSfx('loot_gain');
      return { ok: true, text: `Продано за ${totalGold} золота.` };
    },
    commitShopBuy: (staged) => {
      const s = get();
      if (!s.shopVendorId) return { ok: false, text: 'Торговля недоступна.' };
      const entries = Object.entries(staged).filter(([, c]) => (c ?? 0) > 0) as [ItemId, number][];
      if (entries.length === 0) return { ok: false, text: 'Выберите, что купить.' };
      const stockById = new Map<ItemId, number>();
      for (const offer of s.bayunShop) {
        stockById.set(offer.itemId, (stockById.get(offer.itemId) ?? 0) + offer.stock);
      }
      let totalCost = 0;
      for (const [itemId, count] of entries) {
        const def = ITEMS[itemId];
        if (!def) return { ok: false, text: 'Товар недоступен.' };
        if ((stockById.get(itemId) ?? 0) < count) return { ok: false, text: `Мало на прилавке: ${def.name}.` };
        totalCost += partyBuyPrice(def) * count;
      }
      if (goldCount(s.inventory) < totalCost) return { ok: false, text: 'Недостаточно золота.' };
      if (!spendGold(totalCost)) return { ok: false, text: 'Недостаточно золота.' };
      const toAdd: InventoryStack[] = entries.map(([itemId, count]) => ({ itemId, count }));
      get().addItems(toAdd, { silent: true });
      const buyLeft = new Map<ItemId, number>();
      for (const [itemId, count] of entries) buyLeft.set(itemId, count);
      const nextShop = s.bayunShop.map((o) => {
        const need = buyLeft.get(o.itemId) ?? 0;
        if (need <= 0) return o;
        const take = Math.min(o.stock, need);
        buyLeft.set(o.itemId, need - take);
        return { ...o, stock: o.stock - take };
      }).filter((o) => o.stock > 0);
      set({ bayunShop: nextShop });
      playSfx('loot_gain');
      return { ok: true, text: `Куплено за ${totalCost} золота.` };
    },
    commitShopDeal: (stagedSell, stagedBuy) => {
      const s = get();
      if (!s.shopVendorId) return { ok: false, text: 'Торговля недоступна.' };
      const sellEntries = Object.entries(stagedSell).filter(([, c]) => (c ?? 0) > 0) as [ItemId, number][];
      const buyEntries = Object.entries(stagedBuy).filter(([, c]) => (c ?? 0) > 0) as [ItemId, number][];
      if (sellEntries.length === 0 && buyEntries.length === 0) {
        return { ok: false, text: 'Выберите обмен.' };
      }

      let sellGold = 0;
      for (const [itemId, count] of sellEntries) {
        if (!canSellToVendor(itemId)) return { ok: false, text: 'Это не продать.' };
        const def = ITEMS[itemId];
        if (!def) return { ok: false, text: 'Неизвестный предмет.' };
        const have = sellableInventoryCount(itemId);
        if (have < count) {
          return { ok: false, text: `Не хватает для обмена: ${def.name}.` };
        }
        sellGold += partySellPrice(def) * count;
      }

      let buyGold = 0;
      const stockById = new Map<ItemId, number>();
      for (const offer of s.bayunShop) {
        stockById.set(offer.itemId, (stockById.get(offer.itemId) ?? 0) + offer.stock);
      }
      for (const [itemId, count] of buyEntries) {
        const def = ITEMS[itemId];
        if (!def) return { ok: false, text: 'Товар недоступен.' };
        if ((stockById.get(itemId) ?? 0) < count) return { ok: false, text: `Мало на прилавке: ${def.name}.` };
        buyGold += partyBuyPrice(def) * count;
      }

      const netCost = buyGold - sellGold;
      if (goldCount(s.inventory) < netCost) {
        return { ok: false, text: 'Недостаточно золота для сделки.' };
      }

      let inv = [...s.inventory];
      for (const [itemId, count] of sellEntries) {
        const idx = inv.findIndex((st) => st.itemId === itemId);
        if (idx < 0) return { ok: false, text: 'Предмета нет.' };
        const next = inv[idx].count - count;
        inv = inv
          .map((st, i) => (i === idx ? { ...st, count: next } : st))
          .filter((st) => st.count > 0);
      }

      if (netCost > 0) {
        const gIdx = inv.findIndex((st) => st.itemId === 'gold');
        if (gIdx < 0 || inv[gIdx].count < netCost) {
          return { ok: false, text: 'Недостаточно золота для сделки.' };
        }
        const gNext = inv[gIdx].count - netCost;
        inv = inv
          .map((st, i) => (i === gIdx ? { ...st, count: gNext } : st))
          .filter((st) => st.count > 0);
      } else if (netCost < 0) {
        const gain = -netCost;
        const gIdx = inv.findIndex((st) => st.itemId === 'gold');
        if (gIdx >= 0) {
          inv = inv.map((st, i) => (i === gIdx ? { ...st, count: st.count + gain } : st));
        } else {
          inv.push({ itemId: 'gold', count: gain });
        }
      }

      for (const [itemId, count] of buyEntries) {
        const idx = inv.findIndex((st) => st.itemId === itemId);
        if (idx >= 0) {
          inv = inv.map((st, i) => (i === idx ? { ...st, count: st.count + count } : st));
        } else {
          inv.push({ itemId, count });
        }
      }

      const buyLeft = new Map<ItemId, number>();
      for (const [itemId, count] of buyEntries) buyLeft.set(itemId, count);
      const nextShop = s.bayunShop.map((o) => {
        const need = buyLeft.get(o.itemId) ?? 0;
        if (need <= 0) return o;
        const take = Math.min(o.stock, need);
        buyLeft.set(o.itemId, need - take);
        return { ...o, stock: o.stock - take };
      }).filter((o) => o.stock > 0);

      set({ inventory: inv, bayunShop: nextShop });
      syncGoldFromInventory();
      playSfx('loot_gain');
      logPlaytestShopDeal({
        vendorId: s.shopVendorId,
        zone: s.currentMapId,
        sell: sellEntries.map(([itemId, count]) => ({ itemId, count })),
        buy: buyEntries.map(([itemId, count]) => ({ itemId, count })),
        sellGold,
        buyGold,
        netCost,
        goldAfter: goldCount(inv),
      });
      const parts: string[] = [];
      if (sellGold > 0) parts.push(`продано +${sellGold}`);
      if (buyGold > 0) parts.push(`куплено −${buyGold}`);
      return { ok: true, text: parts.length ? `Сделка: ${parts.join(', ')}.` : 'Сделка совершена.' };
    },

    promptDoor: (propId) => {
      const prop = get().props.find((p) => p.id === propId);
      if (prop && (prop.doorLocked || prop.questDoor)) playSfx('door_locked');
      else playSfx('ui_open');
      set({ doorPropId: propId });
    },
    closeDoorPrompt: () => set({ doorPropId: null }),

    openDoor: (propId) => {
      const prop = get().props.find((p) => p.id === propId);
      if (!prop || prop.type !== 'door' || prop.opened) return;
      // Only an unlocked, non-quest door opens with a simple shove.
      if (prop.questDoor || prop.doorLocked) return;
      traverseDoor(prop);
    },

    toggleLeverAt: (x, y) => {
      const { map, currentMapId, openedSecrets, logical, enemies, npcs, props } = get();
      if (!map) return;
      const isLever =
        props.some((p) => p.type === 'lever' && p.x === x && p.y === y);
      if (!isLever) return;
      const link = leverTargetFor(currentMapId, x, y);
      if (!link) {
        set({
          lastSecretAt: performance.now(),
          lastSecretSummary: 'Рычаг ни к чему не подключён.',
        });
        playSfx('ui_click');
        return;
      }
      const wKey = secretKey(link.wallX, link.wallY);
      const wIdx = link.wallY * map.width + link.wallX;
      if (!map.secretWalls.has(wIdx)) {
        set({
          lastSecretAt: performance.now(),
          lastSecretSummary: 'Связанная стена не найдена.',
        });
        playSfx('ui_click');
        return;
      }

      const nextOpened = new Set(openedSecrets);
      const nextTiles = map.tiles.slice();
      const nextDecals = new Map(map.wallDecals);

      if (nextOpened.has(wKey)) {
        // Close
        if (
          cellOccupied(
            link.wallX,
            link.wallY,
            logical.x,
            logical.y,
            enemies,
            npcs,
          )
        ) {
          set({
            lastSecretAt: performance.now(),
            lastSecretSummary: 'Проход занят — стена не закрывается.',
          });
          playSfx('door_locked');
          return;
        }
        nextOpened.delete(wKey);
        nextTiles[wIdx] = 'wall';
        const nextMap = { ...map, tiles: nextTiles, wallDecals: nextDecals };
        syncLeverWallDecals(nextMap, currentMapId, nextOpened, props, leverTargetFor);
        set({
          map: nextMap,
          openedSecrets: nextOpened,
          lastSecretAt: performance.now(),
          lastSecretSummary: 'Тайный проход закрыт.',
        });
        if (useSettings.getState().shake) {
          const dir = slideDirForSecretWall(map, link.wallX, link.wallY);
          startSecretSlideFeel({
            magnitude: 0.45,
            biasX: dir === 'E' ? 0.6 : dir === 'W' ? -0.6 : 0,
          });
        }
        if (!playSfx('lever_close')) playSfx('ui_click');
        return;
      }

      // Open
      nextOpened.add(wKey);
      nextTiles[wIdx] = 'floor';
      const dir = slideDirForSecretWall(map, link.wallX, link.wallY);
      const nextMap = { ...map, tiles: nextTiles, wallDecals: nextDecals };
      syncLeverWallDecals(nextMap, currentMapId, nextOpened, props, leverTargetFor);
      set({
        map: nextMap,
        openedSecrets: nextOpened,
        lastSecretAt: performance.now(),
        lastSecretSummary: 'Тайный проход открыт.',
      });
      if (useSettings.getState().shake) {
        startSecretSlideFeel({
          magnitude: 0.6,
          biasX: dir === 'E' ? 0.85 : dir === 'W' ? -0.85 : 0,
        });
      }
      if (!playSfx('lever_open')) playSfx('door_open');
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
        unlockDoorProp(prop.id);
        traverseDoor(prop);
        return { ok: true, text: `${name} подходит. Дверь отворяется.` };
      }
      // Normal locked door: a silver key unlocks; player confirms with «Открыть».
      if (!prop.doorLocked) {
        return { ok: true, text: 'Дверь уже не заперта.' };
      }
      if (inventoryCount('silver-key') < 1) {
        return { ok: false, text: 'Нет серебряного ключа.' };
      }
      consumeOneItem('silver-key');
      unlockDoorProp(prop.id);
      return { ok: true, text: 'Серебряный ключ поворачивается в замке.' };
    },

    pickDoorLock: (propId) => {
      const { props, party } = get();
      const prop = props.find((p) => p.id === propId);
      if (!prop || prop.type !== 'door' || prop.opened || !prop.doorLocked || prop.questDoor) {
        return { ok: false, outcome: 'Здесь нечего взламывать.' };
      }
      if (prop.doorJammed) return { ok: false, outcome: 'Замок заклинило — только силой.' };
      const rogue = party ? bestRogue(party) : null;
      if (!rogue) return { ok: false, outcome: 'Нужен плут, чтобы вскрыть замок.' };
      const r = rollSkill(rogue.attributes.dex, DOOR_LOCK_DC);
      // Roll only — resolveSkillCheck applies unlock / jam after the strip.
      return skillCheckResult(
        r, rogue.attributes.dex, DOOR_LOCK_DC, 'ЛОВ',
        'дверь открыта',
        'замок заклинило',
        'pickDoorLock',
        propId,
      );
    },

    bashDoor: (propId) => {
      const { props, party } = get();
      const prop = props.find((p) => p.id === propId);
      if (!prop || prop.type !== 'door' || prop.opened || prop.questDoor) {
        return { ok: false, outcome: 'Эту дверь силой не взять.' };
      }
      const bruiser = party ? bestBruiser(party) : null;
      if (!bruiser) return { ok: false, outcome: 'Некому выламывать дверь.' };
      const r = rollSkill(bruiser.attributes.str, FORCE_DC);
      return skillCheckResult(
        r, bruiser.attributes.str, FORCE_DC, 'СИЛ',
        'дверь выломана',
        'дверь устояла',
        'bashDoor',
        propId,
      );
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
        return { ok: false, outcome: 'Сундук уже открыт.' };
      }
      const bruiser = party ? bestBruiser(party) : null;
      if (!bruiser) return { ok: false, outcome: 'Некому ломать сундук.' };
      const r = rollSkill(bruiser.attributes.str, FORCE_DC);
      return skillCheckResult(
        r, bruiser.attributes.str, FORCE_DC, 'СИЛ',
        'сундук вскрыт',
        'крышка устояла',
        'forceChest',
        propId,
      );
    },

    resolveSkillCheck: (result) => {
      if (!result.action || !result.propId || !result.check) return;
      const propId = result.propId;
      const prop = get().props.find((p) => p.id === propId);
      if (!prop) return;

      if (result.action === 'pickLock') {
        if (prop.type !== 'chest' || !prop.locked) return;
        if (result.ok) {
          set({ props: get().props.map((p) => (p.id === propId ? { ...p, locked: false } : p)) });
          return;
        }
        const sprungTrap = result.check.fumble && prop.trapped && !prop.disarmed;
        if (sprungTrap) springTrap();
        set({
          props: get().props.map((p) =>
            p.id === propId ? { ...p, lockBroken: true, disarmed: p.disarmed || sprungTrap } : p,
          ),
        });
        return;
      }

      if (result.action === 'disarmTrap') {
        if (prop.type !== 'chest' || !prop.trapped || prop.disarmed) return;
        if (result.ok) {
          set({ props: get().props.map((p) => (p.id === propId ? { ...p, disarmed: true } : p)) });
          return;
        }
        springTrap();
        set({ props: get().props.map((p) => (p.id === propId ? { ...p, disarmed: true } : p)) });
        return;
      }

      if (result.action === 'forceChest') {
        if (prop.type !== 'chest' || prop.opened) return;
        if (!result.ok) return;
        set({
          props: get().props.map((p) =>
            p.id === propId ? { ...p, locked: false, lockBroken: false } : p,
          ),
        });
        return;
      }

      if (result.action === 'pickDoorLock') {
        if (prop.type !== 'door' || !prop.doorLocked || prop.questDoor) return;
        if (result.ok) {
          unlockDoorProp(propId);
          return;
        }
        set({ props: get().props.map((p) => (p.id === propId ? { ...p, doorJammed: true } : p)) });
        return;
      }

      if (result.action === 'bashDoor') {
        if (prop.type !== 'door' || prop.questDoor) return;
        if (!result.ok) return;
        unlockDoorProp(propId);
      }
    },

    promptChest: (propId) => {
      playSfx('ui_open');
      set({ chestPromptId: propId, hoveredPropId: null });
    },
    closeChestPrompt: () => set({ chestPromptId: null, hoveredPropId: null }),

    promptCampfire: (propId) => {
      playSfx('ui_open');
      set({ campfirePromptId: propId, hoveredPropId: null });
    },
    closeCampfirePrompt: () => set({ campfirePromptId: null, hoveredPropId: null }),
    beginRestBeat: (propId) => {
      const { inventory, props } = get();
      const hasRations = inventory.some((s) => s.itemId === 'rations' && s.count > 0);
      if (!hasRations) return false;
      const campfire = props.find((p) => p.id === propId && p.type === 'campfire');
      if (!campfire) return false;
      set({ restBeatCampfireId: propId });
      return true;
    },
    clearRestBeat: () => set({ restBeatCampfireId: null }),

    pickLock: (propId) => {
      const { props, party } = get();
      const prop = props.find((p) => p.id === propId);
      if (!prop || prop.type !== 'chest' || !prop.locked) {
        return { ok: false, outcome: 'Замок уже не заперт.' };
      }
      const rogue = party ? bestRogue(party) : null;
      if (!rogue) return { ok: false, outcome: 'Нужен плут, чтобы вскрыть замок.' };
      const r = rollSkill(rogue.attributes.dex, LOCK_DC);
      const sprungTrap = !r.success && r.fumble && prop.trapped && !prop.disarmed;
      return skillCheckResult(
        r, rogue.attributes.dex, LOCK_DC, 'ЛОВ',
        'замок открыт',
        sprungTrap ? 'ловушка сработала' : 'замок заклинило',
        'pickLock',
        propId,
      );
    },

    disarmTrap: (propId) => {
      const { props, party } = get();
      const prop = props.find((p) => p.id === propId);
      if (!prop || prop.type !== 'chest' || !prop.trapped || prop.disarmed) {
        return { ok: false, outcome: 'Ловушки нет.' };
      }
      const rogue = party ? bestRogue(party) : null;
      if (!rogue) return { ok: false, outcome: 'Нужен плут, чтобы обезвредить ловушку.' };
      const r = rollSkill(rogue.attributes.dex, TRAP_DC);
      return skillCheckResult(
        r, rogue.attributes.dex, TRAP_DC, 'ЛОВ',
        'ловушка обезврежена',
        'ловушка сработала',
        'disarmTrap',
        propId,
      );
    },

    init: (map, mapId = 'm1-entry') => {
      endPlaytestSession('new_game');
      clearChestTimers();
      clearGrilleEyeSchedules();
      const facing: Facing = 1;
      const logical = { x: map.startX, y: map.startY, facing };
      const visited = new Set<number>();
      markVisited(visited, map, map.startX, map.startY);
      const enemies = map.enemySpawns.map((s) => makeEnemy(s.type, s.x, s.y));
      const npcs = map.npcSpawns.map((s) => makeNpc(s.type, s.x, s.y));
      const props = map.propSpawns.map((s) => makeProp(s.type, s.x, s.y, { locked: s.locked, trapped: s.trapped, lootTier: s.lootTier, doorLocked: s.doorLocked, questDoor: s.questDoor, keyId: s.keyId }));
      clearSave();
      set({
        currentMapId: mapId,
        mapStates: {},
        openedSecrets: new Set(),
        worldFlags: new Set<string>(),
        bestiaryKnowledge: {},
        dialogue: null,
        map,
        enemies,
        npcs,
        props,
        logical,
        visual: { x: map.startX + 0.5, y: map.startY + 0.5, angle: angleForFacing(facing) },
        anim: null,
        visited,
        combat: null,
        pendingEngage: null,
        pendingNpcTalk: null,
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
        lastSecretAt: null,
        lastSecretSummary: null,
        lootHaul: null,
        chestOpeningId: null,
        pendingLevelUpOffer: null,
        overlay: null,
        activeHeroIdx: 0,
        lastLevelUpAt: null,
        lastLevelUpName: null,
        lastLevelUpLevel: 0,
        doorPropId: null,
        quests: {},
        trackedQuestId: null,
        questToasts: [],
        pendingCutscene: null,
        pendingDemoComplete: false,
        shopVendorId: null,
        bayunShop: rollBayunShop(new Set()),
        shopRestockCount: 0,
      });
      // Starter quest queues after intro cutscene; cat-bargain starts at Bayun.
      runTriggers({ kind: 'game-start' });
    },

    enemyAggroStep: (tickWeight = 1) => {
      const s = get();
      if (s.combat || s.pendingEngage || s.pendingNpcTalk || s.dialogue || s.shopVendorId || !s.map || !s.party) return;
      const map = s.map;
      const px = s.logical.x;
      const py = s.logical.y;
      const now = performance.now();

      // Seeds = combat-adjacent AND line-of-sight from the party. Diagonal
      // Chebyshev contact around a wall corner has no LOS (see los.ts) — do
      // not start a fight that would turn the camera into the wall. Pack
      // buddies behind the seed are still pulled via expandCombatCluster.
      const inEngage = (e: { hp: number; x: number; y: number }) => {
        if (e.hp <= 0) return false;
        const ex = Math.round(e.x);
        const ey = Math.round(e.y);
        return isCombatAdjacent(px, py, ex, ey) && hasLineOfSight(map, px, py, ex, ey);
      };

      const queueEngage = (seeds: Enemy[]) => {
        const group = expandCombatCluster(seeds, get().enemies, 6);
        if (group.length === 0) return;
        const ids = new Set(group.map((e) => e.id));
        set({
          enemies: get().enemies.map((e) =>
            ids.has(e.id) && !e.aggro ? { ...e, aggro: true, aggroAt: now } : e),
        });
        // Face a LOS-visible fighter (seed), not a packmate behind the corner.
        const visible = group.filter((e) =>
          hasLineOfSight(map, px, py, Math.round(e.x), Math.round(e.y)));
        const focusPool = visible.length > 0 ? visible : group;
        const focus = focusPool.reduce((b, e) =>
          (px - e.x) ** 2 + (py - e.y) ** 2 < (px - b.x) ** 2 + (py - b.y) ** 2 ? e : b,
        focusPool[0]);
        set({ pendingEngage: { ids: group.map((e) => e.id), focusX: focus.x, focusY: focus.y }, pendingNpcTalk: null });
      };

      // 1. Already adjacent → engage pack (no pursuit this tick).
      const immediate = s.enemies.filter(inEngage);
      if (immediate.length > 0) {
        queueEngage(immediate);
        return;
      }

      // Story/quest NPCs greet when the party steps on an orthogonal neighbor
      // (no diagonal "corner" triggers). Player turns to face them, like combat.
      for (const n of s.npcs) {
        if (n.gone || n.hostile || n.talkedTo) continue;
        if (NPCS[n.type].behavior !== 'approach') continue;
        if (isCardinallyAdjacent(px, py, n.x, n.y)) {
          get().interactNpc(n.id);
          return;
        }
      }

      // 2. Nobody adjacent → aggro on sight + hunters step one tile toward the
      //    party. (Pursuit only when NOT engaging, so a step finishes cleanly.)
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
        if (!sees && aggro && d2 > (def.vision + 3) * (def.vision + 3)) { aggro = false; aggroAt = null; }

        if (!aggro) return e.aggro === aggro ? e : { ...e, aggro, aggroAt };

        // First sight: react in place; chase starts next tick.
        if (newlySpotted) return { ...e, aggro, aggroAt, moveTick: 0 };

        const tick = e.moveTick + tickWeight;
        if (tick < def.moveEvery) return { ...e, aggro, aggroAt, moveTick: tick };

        occupied.delete(e.y * map.width + e.x);
        const step = bfsStepToward(map, e.x, e.y, px, py, occupied);
        if (!step) {
          occupied.add(e.y * map.width + e.x);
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

      // 3. A hunter may have just stepped adjacent — pull his pack too.
      queueEngage(get().enemies.filter(inEngage));
    },

    /**
     * Build a "test room" — same dungeon as init() but pre-populates the
     * party with one of each class, all class spells, and decent stats.
     * Used from StartMenu's Test Room button to skip character creation
     * during VFX / combat / spell tuning sessions.
     */
    initTestRoom: (map, mapId = 'test-room') => {
      // 1. Run the standard init to set up world (enemies, props, position).
      get().init(map, mapId);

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
        // Knight ladder
        { itemId: 'sword',            count: 1 },
        { itemId: 'steel-sword',      count: 1 },
        { itemId: 'mace',             count: 1 },
        { itemId: 'temple-mace',      count: 1 },
        { itemId: 'axe',              count: 1 },
        { itemId: 'greatsword',       count: 1 },
        { itemId: 'warhammer',        count: 1 },
        { itemId: 'bone-crusher',     count: 1 },
        { itemId: 'bloodletter',      count: 1 },
        { itemId: 'iron-shield',      count: 1 },
        { itemId: 'plate-armor',      count: 1 },
        { itemId: 'chainmail',        count: 1 },
        // Rogue ladder
        { itemId: 'dagger',           count: 2 },
        { itemId: 'kris-knife',       count: 1 },
        { itemId: 'serpent-fang',     count: 1 },
        { itemId: 'rapier',           count: 1 },
        { itemId: 'leather-armor',    count: 1 },
        // Mage / Cleric ladder
        { itemId: 'apprentice-staff', count: 1 },
        { itemId: 'runed-staff',      count: 1 },
        { itemId: 'archmage-staff',   count: 1 },
        { itemId: 'void-staff',       count: 1 },
        { itemId: 'dawnbreaker',      count: 1 },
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
        { itemId: 'elixir-revive',    count: 2 },
        { itemId: 'rations',          count: 5 },
        // Keys — to exercise locked / quest doors in the sandbox
        { itemId: 'silver-key',       count: 2 },
        { itemId: 'monster-door-key', count: 1 },
        // Purse — stack in bag (GoldHud / kobold steal)
        { itemId: 'gold',             count: 50 },
      ];
      set({
        currentMapId: mapId,
        mapStates: {},
        openedSecrets: new Set(),
        party: testParty,
        inventory: testInventory,
        gold: goldCount(testInventory),
        seenItems: new Set(testInventory.map((s) => s.itemId)),
        scene: 'dungeon',
        // Sandbox quest with haul-style rewards — journal / tooltip QA.
        quests: {
          'sandbox-loot': { status: 'active', stageIdx: 0 },
        },
        trackedQuestId: 'sandbox-loot',
        questToasts: [
          { id: ++questToastSeq, text: 'Новый квест: Песочница наград', kind: 'started' as const },
        ],
      });
    },

    loadFromSave: () => {
      const save = loadSave();
      if (!save) return false;
      const restoredParty = save.party.map((c) => recomputeMaxes({
        ...c,
        equipment: migrateEquipment(c.equipment),
        spells: c.spells ?? [],
        skills: c.skills ?? [...CLASSES[c.classId].startingSkills],
        pendingPoints: c.pendingPoints ?? 0,
        row: c.row ?? defaultRow(c.classId),
        stunned: 0,
        shield: 0,
        atkBuff: null,
        defBuff: null,
        forcedDefend: false,
        poison: null,
      }));
      // Back-compat shim for enemies saved before pursuit/status fields existed.
      const fixEnemies = (es: Enemy[]): Enemy[] => es.map((e) => ({
        ...e,
        aggro: e.aggro ?? false,
        aggroAt: e.aggroAt ?? null,
        moveTick: e.moveTick ?? 0,
        move: e.move ?? null,
        stunned: e.stunned ?? 0,
        poison: e.poison ?? null,
        actionCooldowns: e.actionCooldowns ?? {},
        actionUses: e.actionUses ?? {},
        shellBroken: e.shellBroken ?? false,
        regenBlockedTurns: e.regenBlockedTurns ?? 0,
        guardBonus: e.guardBonus ?? 0,
        counterReady: e.counterReady ?? false,
        windup: e.windup ?? null,
        tempDefenseMod: e.tempDefenseMod ?? 0,
        phase: e.phase ?? 0,
        phaseTurn: e.phaseTurn ?? 0,
        milestonesFired: e.milestonesFired ?? [],
        damageOverride: e.damageOverride ?? null,
        resistsOverride: e.resistsOverride ?? null,
        splitUsed: e.splitUsed ?? false,
        lifestealOverride: e.lifestealOverride ?? null,
      }));
      const currentMapId = (save.currentMapId as MapId) ?? 'm1-entry';
      const map = buildMap(currentMapId);
      // Restore the live current room + cache every other visited room.
      const curSnap = save.maps[currentMapId];
      const mapStates: GameState['mapStates'] = {};
      for (const [id, snap] of Object.entries(save.maps)) {
        if (id === currentMapId) continue;
        mapStates[id] = {
          enemies: fixEnemies(snap.enemies),
          npcs: snap.npcs ?? [],
          props: snap.props,
          visited: new Set(snap.visited),
          openedSecrets: new Set(snap.openedSecrets ?? []),
        };
      }
      const openedSecrets = new Set(curSnap?.openedSecrets ?? []);
      applyOpenedSecrets(map, openedSecrets);
      const props = curSnap
        ? curSnap.props
        : map.propSpawns.map((s) =>
            makeProp(s.type, s.x, s.y, {
              locked: s.locked,
              trapped: s.trapped,
              doorLocked: s.doorLocked,
              questDoor: s.questDoor,
              keyId: s.keyId,
            }),
          );
      syncLeverWallDecals(map, currentMapId, openedSecrets, props, leverTargetFor);
      const loadedInv = mergeLegacyGold(save.inventory ?? [], save.gold ?? 0);
      set({
        currentMapId,
        mapStates,
        map,
        openedSecrets,
        party: restoredParty,
        enemies: curSnap ? fixEnemies(curSnap.enemies) : map.enemySpawns.map((s) => makeEnemy(s.type, s.x, s.y)),
        npcs: curSnap ? (curSnap.npcs ?? []) : map.npcSpawns.map((s) => makeNpc(s.type, s.x, s.y)),
        props,
        worldFlags: new Set(save.flags ?? []),
        bestiaryKnowledge: parseBestiarySave(save.bestiary),
        dialogue: null,
        logical: save.logical,
        visual: {
          x: save.logical.x + 0.5,
          y: save.logical.y + 0.5,
          angle: angleForFacing(save.logical.facing),
        },
        anim: null,
        visited: new Set(curSnap ? curSnap.visited : []),
        combat: null,
        pendingEngage: null,
        pendingNpcTalk: null,
        defending: new Set(),
        guarding: {},
        lastRestAt: null,
        gold: goldCount(loadedInv),
        lastGoldGainAt: null,
        lastGoldGainAmount: 0,
        inventory: loadedInv,
        seenItems: new Set(loadedInv.map((s) => s.itemId)),
        quests: save.quests ?? {},
        trackedQuestId:
          Object.entries(save.quests ?? {}).find(([, p]) => p.status === 'active')?.[0] ?? null,
        lastLootAt: null,
        lastLootSummary: null,
        lastSecretAt: null,
        lastSecretSummary: null,
        lootHaul: null,
        chestOpeningId: null,
        pendingLevelUpOffer: null,
        overlay: null,
        activeHeroIdx: 0,
        lastLevelUpAt: null,
        lastLevelUpName: null,
        lastLevelUpLevel: 0,
        doorPropId: null,
        pendingCutscene: null,
        shopVendorId: null,
        bayunShop: save.bayunShop ?? rollBayunShop(new Set(save.flags ?? [])),
        shopRestockCount: save.shopRestockCount ?? 0,
      });
      beginPlaytestSession(restoredParty);
      return true;
    },

    restartRunWithParty: () => {
      const prev = get();
      if (!prev.party) return;
      clearChestTimers();
      const bag = prev.inventory.map((s) => ({ ...s }));
      const seen = new Set(prev.seenItems);
      const healed = prev.party.map((c) => {
        const next = recomputeMaxes({
          ...c,
          attributes: { ...c.attributes },
          equipment: { ...c.equipment },
          spells: [...c.spells],
          skills: [...(c.skills ?? [])],
          status: 'ok',
          stunned: 0,
          shield: 0,
          atkBuff: null,
          defBuff: null,
          forcedDefend: false,
          poison: null,
        });
        return { ...next, hp: next.hpMax, mana: next.manaMax, status: 'ok' as const };
      });

      const map = buildMap('m1-entry');
      const facing: Facing = 1;
      const logical = { x: map.startX, y: map.startY, facing };
      const visited = new Set<number>();
      markVisited(visited, map, map.startX, map.startY);
      // No clearSave — caller only uses this when there is no campfire save.
      set({
        currentMapId: 'm1-entry',
        mapStates: {},
        openedSecrets: new Set(),
        worldFlags: new Set<string>(),
        bestiaryKnowledge: {},
        dialogue: null,
        map,
        enemies: map.enemySpawns.map((s) => makeEnemy(s.type, s.x, s.y)),
        npcs: map.npcSpawns.map((s) => makeNpc(s.type, s.x, s.y)),
        props: map.propSpawns.map((s) => makeProp(s.type, s.x, s.y, {
          locked: s.locked,
          trapped: s.trapped,
          lootTier: s.lootTier,
          doorLocked: s.doorLocked,
          questDoor: s.questDoor,
          keyId: s.keyId,
        })),
        logical,
        visual: { x: map.startX + 0.5, y: map.startY + 0.5, angle: angleForFacing(facing) },
        anim: null,
        visited,
        combat: null,
        pendingEngage: null,
        pendingNpcTalk: null,
        defending: new Set(),
        guarding: {},
        lastRestAt: null,
        party: healed,
        inventory: bag,
        gold: goldCount(bag),
        seenItems: seen,
        lastGoldGainAt: null,
        lastGoldGainAmount: 0,
        lastLootAt: null,
        lastLootSummary: null,
        lastSecretAt: null,
        lastSecretSummary: null,
        lootHaul: null,
        chestOpeningId: null,
        pendingLevelUpOffer: null,
        overlay: null,
        activeHeroIdx: 0,
        lastLevelUpAt: null,
        lastLevelUpName: null,
        lastLevelUpLevel: 0,
        doorPropId: null,
        quests: {},
        trackedQuestId: null,
        questToasts: [],
        pendingCutscene: null,
        shopVendorId: null,
        bayunShop: rollBayunShop(new Set()),
        shopRestockCount: 0,
        scene: 'dungeon',
      });
      runTriggers({ kind: 'game-start' });
    },

    setLogical: (next) => {
      const { map, visited, currentMapId } = get();
      if (!map) return;
      const nextVisited = new Set(visited);
      markVisited(nextVisited, map, next.x, next.y);
      set({ logical: next, visited: nextVisited });
      runTriggers({ kind: 'enter-tile', mapId: currentMapId, x: next.x, y: next.y });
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
      const {
        party, enemies, npcs, props, logical, visited, inventory, map,
        campfirePromptId, restBeatCampfireId,
      } = get();
      if (!party || !map) return false;
      // A camp costs one ration — no food, no rest/save.
      const rIdx = inventory.findIndex((s) => s.itemId === 'rations' && s.count > 0);
      if (rIdx < 0) return false;
      const campfireId = restBeatCampfireId ?? campfirePromptId;
      const campfire = props.find((p) => p.id === campfireId && p.type === 'campfire');
      if (!campfire) return false;

      const nextInv = inventory
        .map((s, i) => (i === rIdx ? { ...s, count: s.count - 1 } : s))
        .filter((s) => s.count > 0);
      const nextParty = party.map((c) => {
        if (c.status === 'dead') return c;
        return { ...c, hp: c.hpMax, mana: c.manaMax, status: 'ok' as const };
      });

      // Design Contract v1: respawn trash on this map outside the campfire bubble.
      const nextEnemies = respawnCurrentMapAfterRest(
        map,
        enemies,
        campfire.x,
        campfire.y,
        get().worldFlags,
      );

      set({
        party: nextParty,
        inventory: nextInv,
        gold: goldCount(nextInv),
        enemies: nextEnemies,
        lastRestAt: performance.now(),
        restBeatCampfireId: null,
      });
      get().refreshBayunShop();
      const { currentMapId, mapStates } = get();
      // Persist every visited room: the cached snapshots plus the live current
      // room (which isn't cached until the party leaves it).
      const maps: Record<
        string,
        { enemies: Enemy[]; npcs: Npc[]; props: Prop[]; visited: number[]; openedSecrets: string[] }
      > = {};
      for (const [id, snap] of Object.entries(mapStates)) {
        maps[id] = {
          enemies: snap.enemies,
          npcs: snap.npcs,
          props: snap.props,
          visited: Array.from(snap.visited),
          openedSecrets: Array.from(snap.openedSecrets ?? []),
        };
      }
      maps[currentMapId] = {
        enemies: nextEnemies,
        npcs,
        props,
        visited: Array.from(visited),
        openedSecrets: Array.from(get().openedSecrets),
      };
      writeSave({
        party: nextParty,
        logical,
        currentMapId,
        maps,
        gold: goldCount(nextInv),
        inventory: nextInv,
        quests: get().quests,
        flags: Array.from(get().worldFlags),
        bestiary: serializeBestiary(get().bestiaryKnowledge),
        bayunShop: get().bayunShop,
        shopRestockCount: get().shopRestockCount,
      });
      const rationsLeft = nextInv.find((s) => s.itemId === 'rations')?.count ?? 0;
      logPlaytestCampfire(currentMapId, nextParty, rationsLeft);
      return true;
    },

    tickAnim: (now) => {
      const { anim } = get();
      if (!anim) return;
      const t = (now - anim.t0) / anim.duration;
      if (t >= 1) {
        set({ visual: { ...anim.to }, anim: null });
        // Step / turn finished — deferred combat beats deferred talk.
        const pe = get().pendingEngage;
        if (pe && !get().combat) {
          set({ pendingEngage: null, pendingNpcTalk: null });
          get().startCombat(pe.ids, pe.focusX, pe.focusY);
          return;
        }
        resumePendingNpcTalk();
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

    startCombat: (enemyIds, faceX, faceY, opts) => {
      const labMode = !!opts?.labMode;
      const labKind = labMode ? (opts?.labKind === 'enemy' ? 'enemy' as const : 'spell' as const) : undefined;
      const { party, enemies, logical, visual, map } = get();
      if (!party || !map) return;
      const inFight = enemies.filter((e) => enemyIds.includes(e.id) && e.hp > 0);
      if (inFight.length === 0) return;

      fadeOutDungeonPresenceSfx();

      // Boss encounters may advance quest stages via on-death hooks.
      const dx = faceX - logical.x;
      const dy = faceY - logical.y;

      // Ambush check: was the triggering enemy BEHIND the party's facing at the
      // moment of engagement (it crept up out of view)? Dot of (enemy-party)
      // with the party's pre-engagement forward vector < 0 → surprise.
      const pf = logical.facing;
      const pfx = pf === 1 ? 1 : pf === 3 ? -1 : 0;
      const pfy = pf === 2 ? 1 : pf === 0 ? -1 : 0;
      const surprise = dx * pfx + dy * pfy < 0;

      // Orient toward the GROUP's centroid, not the nearest enemy — so a front+
      // side group orients to the whole cluster and the side-aware slot
      // assignment pulls flank enemies into the flanks, instead of the party
      // swinging onto one enemy and dragging the rest across.
      const cx = inFight.reduce((a, e) => a + e.x, 0) / inFight.length;
      const cy = inFight.reduce((a, e) => a + e.y, 0) / inFight.length;
      const facing = facingToward(logical.x, logical.y, cx, cy);

      const targetAngle = angleForFacing(facing);
      let to = targetAngle;
      while (to - visual.angle > Math.PI) to -= 2 * Math.PI;
      while (to - visual.angle < -Math.PI) to += 2 * Math.PI;

      // Tiles occupied by alive enemies NOT joining this fight — treat them
      // like walls so the formation never lands a fighter on a bystander
      // (e.g. a diagonal approach past a corner near another idle enemy).
      const blocked = new Set(
        enemies
          .filter((e) => e.hp > 0 && !enemyIds.includes(e.id))
          .map((e) => `${Math.round(e.x)},${Math.round(e.y)}`),
      );

      // Compute slot tiles in front of the party (skip walls + bystanders).
      const candidates = computeSlotCandidates(map, logical.x, logical.y, facing, blocked);
      const { slots, waiting } = assignEnemiesToSlots(candidates, inFight, logical.x, logical.y, facing);

      // Front slots (active). Waiters stay on the tile they already occupy —
      // no deep staging teleport (that parked overflow 3–5 tiles away and made
      // them look like bystanders / untargetable ghosts).
      const formation = new Map<string, { x: number; y: number }>();
      for (const slot of slots) {
        if (slot.enemyId) formation.set(slot.enemyId, { x: slot.x, y: slot.y });
      }
      for (const id of waiting) {
        const e = inFight.find((x) => x.id === id);
        if (e) formation.set(id, { x: e.x, y: e.y });
      }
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

      // Lab: heroes-only turn order (mannequins never act on their own).
      // Spell lab → casters; enemy lab → full party so melee/hit previews work.
      const turnOrder = labMode
        ? party
            .filter((c) => {
              if (c.status !== 'ok') return false;
              if (labKind === 'enemy') return true;
              return c.classId === 'mage' || c.classId === 'cleric';
            })
            .map((c) => ({ kind: 'hero' as const, id: c.id }))
        : buildTurnOrder(party, inFight, surprise ? { enemiesFirst: true } : {});
      if (labMode && turnOrder.length === 0) return;

      // Visual must finish travelling to the (new) logical tile centre even
      // if a step animation was mid-flight when combat triggered. Without
      // this the camera freezes between tiles and the formation appears
      // one extra tile ahead than it actually is.
      const targetVisualX = logical.x + 0.5;
      const targetVisualY = logical.y + 0.5;

      set({
        scene: 'combat',
        pendingEngage: null,
        pendingNpcTalk: null,
        // Clear any leftover combat statuses from a previous fight.
        party: party.map((c) => ({ ...c, stunned: 0, shield: 0, atkBuff: null, defBuff: null, forcedDefend: false, poison: null })),
        specialBanners: [],
        logical: { ...logical, facing },
        enemies: nextEnemies.map((e) =>
          enemyIds.includes(e.id)
            ? {
                ...e,
                defense: ENEMIES[e.type].defense,
                stunned: 0,
                poison: null,
                actionCooldowns: {},
                actionUses: {},
                shellBroken: false,
                regenBlockedTurns: 0,
                guardBonus: 0,
                counterReady: false,
                windup: null,
                tempDefenseMod: 0,
                phase: 0,
                phaseTurn: 0,
                milestonesFired: [],
                damageOverride: null,
                resistsOverride: null,
                splitUsed: false,
                lifestealOverride: null,
              }
            : e,
        ),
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
          loot: { gold: 0, xp: 0, items: [], promotions: [], levelUps: [] },
          hunterMark: null,
          labMode: labMode || undefined,
          labKind,
        },
        defending: new Set(),
        guarding: {},
      });

      activateCurrentTurn();
      if (!labMode) {
        logPlaytestCombatStart(
          get().currentMapId,
          inFight.map((e) => e.type),
          party,
          surprise,
        );
      }
    },

    startSpellLab: () => {
      get().initTestRoom(buildMap('test-room'));
      const s = get();
      if (!s.party || !s.map) return;

      // Prefer a few living showroom foes; pad with durable mannequins if needed.
      let picks = s.enemies.filter((e) => e.hp > 0).slice(0, 3);
      const need = 3 - picks.length;
      if (need > 0) {
        const types: EnemyType[] = ['skeleton', 'goblin', 'rat'];
        const px = s.logical.x;
        const py = s.logical.y;
        const extras: Enemy[] = [];
        for (let i = 0; i < need; i++) {
          const type = types[i % types.length]!;
          extras.push(makeEnemy(type, px + 1 + (i % 2), py - 1 - Math.floor(i / 2)));
        }
        set({ enemies: [...get().enemies, ...extras] });
        picks = [...picks, ...extras];
      }
      if (picks.length === 0) return;

      // Point at the cluster and freeze combat for free spell casting.
      const focus = picks[0]!;
      get().startCombat(
        picks.map((e) => e.id),
        focus.x,
        focus.y,
        { labMode: true, labKind: 'spell' },
      );
      appendLog({ kind: 'round', text: '— Лаборатория заклинаний —' });
      appendLog({ kind: 'info', text: 'Свободный каст. Враги-манекены не ходят и не умирают.' });
    },

    startEnemyLab: () => {
      get().initTestRoom(buildMap('test-room'));
      const s0 = get();
      if (!s0.party || !s0.map) return;

      // Melee heroes need starter weapons for attack previews.
      set({ party: s0.party.map((c) => withStarterGear(c)) });

      const px = s0.logical.x;
      const py = s0.logical.y;
      const showcase: EnemyType[] = [
        'kobold-scavenger',
        'gargoyle',
        'cave-troll',
      ];
      const spawned = showcase.map((type, i) =>
        makeEnemy(type, px + 1 + (i % 2), py - 1 - Math.floor(i / 2)),
      );
      set({ enemies: spawned });
      const focus = spawned[0]!;
      get().startCombat(
        spawned.map((e) => e.id),
        focus.x,
        focus.y,
        { labMode: true, labKind: 'enemy' },
      );
      appendLog({ kind: 'round', text: '— Лаборатория противников —' });
      appendLog({
        kind: 'info',
        text: 'Меняй типы в слотах. Атака / способность / хит / крит — превью. Герои ходят как в бою.',
      });
    },

    endCombat: () => {
      // Clear combat-transient statuses so wards/buffs don't leak into the
      // dungeon. (Poison/stun on enemies dies with them, but be tidy anyway.)
      const party = get().party;
      const levelUps = get().combat?.loot.levelUps ?? [];
      const prevOffer = get().pendingLevelUpOffer;
      const pendingLevelUpOffer = levelUps.length > 0
        ? levelUps.reduce((acc, d) => mergeLevelUpDiffs(acc, d), prevOffer ?? [])
        : prevOffer;
      set({
        scene: 'dungeon',
        combat: null,
        pendingEngage: null,
        pendingNpcTalk: null,
        defending: new Set(),
        guarding: {},
        hoveredEnemyId: null,
        specialBanners: [],
        pendingLevelUpOffer,
        party: party ? party.map((c) => ({ ...c, shield: 0, atkBuff: null, defBuff: null, forcedDefend: false, stunned: 0, poison: null })) : party,
        enemies: get().enemies.map((e) => ({
          ...e,
          stunned: 0,
          poison: null,
          regenBlockedTurns: 0,
          guardBonus: 0,
          counterReady: false,
          windup: null,
          tempDefenseMod: 0,
          phase: 0,
          phaseTurn: 0,
          milestonesFired: [],
          damageOverride: null,
          resistsOverride: null,
          splitUsed: false,
          lifestealOverride: null,
        })),
      });
      const g = get();
      if (g.hasWorldFlag('crimson-slain') && !g.hasWorldFlag('demo-won')) {
        g.playCutscene('demo-outro');
      }
      runTriggers({ kind: 'combat-end', mapId: get().currentMapId });
    },

    spendCharacteristicPoint: (heroId, attr) => {
      const s = get();
      if (!s.party) return;
      set({
        party: s.party.map((c) => {
          if (c.id !== heroId || c.pendingPoints <= 0) return c;
          if (c.attributes[attr] >= STAT_HARD_CAP) return c;
          return recomputeMaxes({
            ...c,
            attributes: { ...c.attributes, [attr]: c.attributes[attr] + 1 },
            pendingPoints: c.pendingPoints - 1,
          });
        }),
      });
    },

    setHoveredEnemy: (id) => set({ hoveredEnemyId: id }),
    setHoveredProp: (id) => set({ hoveredPropId: id }),
    setHoveredNpc: (id) => set({ hoveredNpcId: id }),

    /** Abandon the current run and return to the main menu (used after a
     *  party wipe). Combat state is cleared; the save on disk is untouched so
     *  the player can continue from their last campfire rest. */
    returnToMenu: (reason = 'menu') => {
      endPlaytestSession(reason);
      resetAudioFlow();
      clearChestTimers();
      set({
        scene: 'start',
        combat: null,
        pendingEngage: null,
        pendingNpcTalk: null,
        defending: new Set(),
        guarding: {},
        overlay: null,
        lootHaul: null,
        chestOpeningId: null,
        pendingLevelUpOffer: null,
        pendingDemoComplete: false,
        pendingCutscene: null,
        restBeatCampfireId: null,
        campfirePromptId: null,
      });
    },

    performHeroAction: (action, targetEnemyId, guardAllyId) => {
      const s0 = get();
      if (!s0.combat || s0.combat.pending || !s0.combat.awaitingHero || !s0.party) return;
      // Break softlock: dead front + living waiters → promote before targeting.
      checkSlotPromotion(performance.now());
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

      if (action === 'inspect') {
        // Mage-only: spend the turn to unlock one random unknown bestiary row.
        if (hero.classId !== 'mage') return;
        if (!targetEnemyId) return;
        const enemy = s.enemies.find((e) => e.id === targetEnemyId && e.hp > 0);
        if (!enemy) return;
        // Must be part of this fight (turn order), not a distant map foe.
        const inFight = s.combat!.turnOrder.some(
          (r) => r.kind === 'enemy' && r.id === enemy.id,
        );
        if (!inFight) return;
        if (isTypeFullyKnown(s.bestiaryKnowledge, enemy.type)) return;
        const field = pickRandomLockedField(s.bestiaryKnowledge, enemy.type);
        if (!field) return;
        const def = ENEMIES[enemy.type];
        const nextKnowledge = withUnlockedField(s.bestiaryKnowledge, enemy.type, field);
        const revealed = fieldValue(def, field);
        appendLog({
          kind: 'info',
          text: `${hero.name} изучает ${def.name}: ${fieldLabel(field)} — ${revealed}.`,
        });
        set({ bestiaryKnowledge: nextKnowledge });
        const pending: PendingAction = {
          actor: { kind: 'hero', id: hero.id },
          target: { kind: 'enemy', id: enemy.id },
          action: 'inspect',
          startedAt: now,
          applyAt: now + 100,
          endAt: now + 400,
          resolved: true,
        };
        set({ combat: { ...get().combat!, pending, awaitingHero: false } });
        return;
      }

      if (action === 'mark') {
        if (hero.classId !== 'rogue') return;
        if (!targetEnemyId) return;
        const enemy = s.enemies.find((e) => e.id === targetEnemyId && e.hp > 0);
        if (!enemy) return;
        const inFight = s.combat!.turnOrder.some(
          (r) => r.kind === 'enemy' && r.id === enemy.id,
        );
        if (!inFight) return;
        const def = ENEMIES[enemy.type];
        appendLog({
          kind: 'info',
          text: `${hero.name} метит ${def.name}: партия бьёт точнее (+${MARK_HIT_BONUS} к попаданию, +${MARK_DAMAGE_BONUS} урона, ${MARK_TURNS} р.).`,
        });
        set({
          combat: {
            ...get().combat!,
            hunterMark: { enemyId: enemy.id, turns: MARK_TURNS },
            pending: {
              actor: { kind: 'hero', id: hero.id },
              target: { kind: 'enemy', id: enemy.id },
              action: 'mark',
              startedAt: now,
              applyAt: now + 100,
              endAt: now + 400,
              resolved: true,
            },
            awaitingHero: false,
          },
        });
        return;
      }

      if (action === 'cleanse') {
        if (hero.classId !== 'cleric') return;
        const allyId = guardAllyId ?? hero.id;
        const ally = s.party.find((c) => c.id === allyId);
        if (!ally || ally.status === 'dead') return;
        if (!heroHasCleanableAilment(ally)) return;
        const { next, cleared } = applyCleanse(ally);
        appendLog({
          kind: 'heal',
          text: `${hero.name} снимает недуг с ${ally.name}: ${cleared.join(', ')}.`,
        });
        set({
          party: s.party.map((c) => (c.id === ally.id ? next : c)),
          combat: {
            ...get().combat!,
            pending: {
              actor: { kind: 'hero', id: hero.id },
              target: { kind: 'hero', id: ally.id },
              action: 'cleanse',
              startedAt: now,
              applyAt: now + 100,
              endAt: now + 400,
              resolved: true,
            },
            awaitingHero: false,
          },
        });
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
      {
        const swing = heroSwingStyle(hero);
        playHeroSwingSfx(swing);
        if (swing === 'dual') warmSfxId('melee_swing_dual');
        else if (swing === 'twohand') warmSfxId('melee_swing_twohand');
        else if (swing === 'staff') warmSfxId('melee_swing_staff');
        else warmSfxId('melee_swing');
      }
      warmSfxId(`monster_${enemy.type}_crit`);
      warmSfxId(`monster_${enemy.type}_hit`);
      warmSfxId('melee_hit');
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

    setLabCaster: (heroId) => {
      const s = get();
      if (!s.combat?.labMode || s.combat.pending || !s.combat.awaitingHero) return;
      const idx = s.combat.turnOrder.findIndex((r) => r.kind === 'hero' && r.id === heroId);
      if (idx < 0) return;
      set({ combat: { ...s.combat, activeIdx: idx } });
    },

    labSetFrontEnemy: (slotIndex, type) => {
      const s = get();
      if (!s.combat?.labMode || s.combat.labKind !== 'enemy' || s.combat.pending) return;
      if (!ENEMIES[type]) return;
      const slot = s.combat.frontSlots[slotIndex];
      if (!slot) return;
      const oldId = slot.enemyId;
      const neu = makeEnemy(type, slot.x, slot.y);
      neu.aggro = true;
      const nextEnemies = [
        ...s.enemies.filter((e) => e.id !== oldId),
        neu,
      ];
      const enemyIds = [
        ...s.combat.enemyIds.filter((id) => id !== oldId),
        neu.id,
      ];
      const frontSlots = s.combat.frontSlots.map((sl, i) =>
        i === slotIndex ? { ...sl, enemyId: neu.id } : sl,
      );
      set({
        enemies: nextEnemies,
        combat: { ...s.combat, enemyIds, frontSlots },
        hoveredEnemyId: neu.id,
      });
      appendLog({ kind: 'info', text: `Слот ${slotIndex + 1}: ${ENEMIES[type].name}.` });
    },

    labEnemyAttack: (enemyId) => {
      const s = get();
      if (!s.combat?.labMode || s.combat.labKind !== 'enemy') return;
      if (s.combat.pending || !s.combat.awaitingHero || !s.party) return;
      const enemy = s.enemies.find((e) => e.id === enemyId && e.hp > 0);
      if (!enemy) return;
      const inFight = s.combat.enemyIds.includes(enemyId)
        || s.combat.frontSlots.some((sl) => sl.enemyId === enemyId);
      if (!inFight) return;
      const target = s.party.find((c) => c.status === 'ok');
      if (!target) return;

      const now = performance.now();
      setEnemyState(enemy.id, 'attack');
      warmSfxId(`monster_${enemy.type}_attack`);
      warmSfxId(`monster_${enemy.type}_hit`);
      warmSfxId(`monster_${enemy.type}_crit`);
      warmSfxId('melee_hit');
      playMonsterAttackSfx(enemy.type);
      const ddx = s.logical.x - enemy.x;
      const ddy = s.logical.y - enemy.y;
      const dist = Math.hypot(ddx, ddy) || 1;
      const LUNGE = 0.5;
      const lunge = {
        t0: now,
        dur: ACTION_END_MS,
        dvx: (ddx / dist) * LUNGE,
        dvy: (ddy / dist) * LUNGE,
      };
      set({ enemies: get().enemies.map((e) => (e.id === enemy.id ? { ...e, lunge } : e)) });
      const pending: PendingAction = {
        actor: { kind: 'enemy', id: enemy.id },
        target: { kind: 'hero', id: target.id },
        action: 'attack',
        attackKind: 'normal',
        startedAt: now,
        applyAt: now + ACTION_APPLY_MS,
        endAt: now + ACTION_END_MS,
        resolved: false,
      };
      set({ combat: { ...get().combat!, pending, awaitingHero: false } });
      appendLog({ kind: 'info', text: `[lab] ${ENEMIES[enemy.type].name} → атака.` });
    },

    labEnemyAbility: (enemyId, actionKind) => {
      const s = get();
      if (!s.combat?.labMode || s.combat.labKind !== 'enemy') return;
      if (s.combat.pending || !s.combat.awaitingHero || !s.party) return;
      const enemy = s.enemies.find((e) => e.id === enemyId && e.hp > 0);
      if (!enemy) return;
      const inFight = s.combat.enemyIds.includes(enemyId)
        || s.combat.frontSlots.some((sl) => sl.enemyId === enemyId);
      if (!inFight) return;

      const actions = ENEMIES[enemy.type].actions ?? [];
      const special = actionKind
        ? actions.find((a) => a.kind === actionKind)
        : actions.find((a) => !a.heavy) ?? actions[0];
      if (!special) {
        if (actions.length === 0) {
          playMonsterAbilitySfx(enemy.type);
          set({
            specialBanners: [
              ...get().specialBanners,
              { id: ++specialBannerSeq, text: `${ENEMIES[enemy.type].name.toUpperCase()}: СПОСОБНОСТЬ` },
            ],
          });
          appendLog({ kind: 'info', text: `[lab] ${ENEMIES[enemy.type].name} → ability SFX (нет data-action).` });
        }
        return;
      }

      const target = s.party.find((c) => c.status === 'ok');
      const now = performance.now();
      warmSfxId(monsterActionAbilitySfxId(enemy.type, special.kind));
      warmSfxId(`monster_${enemy.type}_ability`);
      warmSfxId(`monster_${enemy.type}_attack`);
      const needsTarget = !(
        special.kind === 'swing'
        || special.kind === 'summon'
        || special.kind === 'steal'
        || special.kind === 'guard'
        || special.kind === 'storm'
      );
      if (needsTarget && !target) return;

      if (special.kind === 'charge' && target) {
        beginChargeSequence(enemy, target.id, now);
        set({ combat: { ...get().combat!, awaitingHero: false } });
        appendLog({
          kind: 'info',
          text: `[lab] ${ENEMIES[enemy.type].name} → ${special.telegraph ?? special.kind}.`,
        });
        return;
      }

      setEnemyState(enemy.id, 'attack');
      const meleeLunge =
        special.kind === 'stun'
        || special.kind === 'swing'
        || special.kind === 'venom'
        || special.kind === 'heavy-strike'
        || special.kind === 'blood-bite';
      if (meleeLunge) {
        playMonsterAttackSfx(enemy.type);
        const ddx = s.logical.x - enemy.x;
        const ddy = s.logical.y - enemy.y;
        const dist = Math.hypot(ddx, ddy) || 1;
        const LUNGE = 0.5;
        const lunge = {
          t0: now,
          dur: ACTION_END_MS,
          dvx: (ddx / dist) * LUNGE,
          dvy: (ddy / dist) * LUNGE,
        };
        set({ enemies: get().enemies.map((e) => (e.id === enemy.id ? { ...e, lunge } : e)) });
      }

      const pending: PendingAction = {
        actor: { kind: 'enemy', id: enemy.id },
        target: needsTarget && target ? { kind: 'hero', id: target.id } : null,
        action: 'attack',
        attackKind: special.kind,
        startedAt: now,
        applyAt: now + ACTION_APPLY_MS,
        endAt: now + ACTION_END_MS,
        resolved: false,
      };
      set({ combat: { ...get().combat!, pending, awaitingHero: false } });
      appendLog({
        kind: 'info',
        text: `[lab] ${ENEMIES[enemy.type].name} → ${special.telegraph ?? special.kind}.`,
      });
    },

    labStrikeEnemy: (enemyId, crit = false) => {
      const s = get();
      if (!s.combat?.labMode || s.combat.labKind !== 'enemy') return;
      if (s.combat.pending) return;
      const enemy = s.enemies.find((e) => e.id === enemyId && e.hp > 0);
      if (!enemy) return;
      const now = performance.now();
      setEnemyState(enemy.id, 'hit');
      warmSfxId(`monster_${enemy.type}_hit`);
      warmSfxId(`monster_${enemy.type}_crit`);
      playEnemyHurtSfx(enemy.type, !!crit);
      pushVfx({ kind: 'shake', id: vfxId(), magnitude: crit ? 1.0 : 0.5, t0: now });
      pushFloater({
        kind: 'damage',
        dtype: 'physical',
        crit: !!crit,
        text: crit ? 'КРИТ!' : 'хит',
        target: { kind: 'enemy', enemyId: enemy.id },
        t0: now,
      });
      startHitKick(crit ? 1.2 : 0.45);
      appendLog({
        kind: crit ? 'crit' : 'damage',
        text: `[lab] попадание по ${ENEMIES[enemy.type].name}${crit ? ' КРИТ!' : ''}.`,
      });
      // Lab-only: no combat pending clears `hit` — snap back to idle shortly.
      window.clearTimeout(labHitResetTimer);
      const id = enemy.id;
      labHitResetTimer = window.setTimeout(() => {
        const cur = get();
        if (!cur.combat?.labMode || cur.combat.labKind !== 'enemy') return;
        set({
          enemies: cur.enemies.map((e) =>
            e.id === id && e.hp > 0 && e.state === 'hit' ? { ...e, state: 'idle' } : e,
          ),
        });
      }, ACTION_END_MS);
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
      // Casting is gated by skill: mage spells need 'arcana', cleric 'divine'.
      const castSkill = def.school === 'mage' ? 'arcana' : 'divine';
      if (!hero.skills.includes(castSkill)) return;
      const manaCost = def.manaCost + activeManaTax(s.enemies);
      const lab = !!s.combat.labMode;
      if (!lab && hero.mana < manaCost) return;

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
      if (!lab) {
        set((cur) => ({
          party: cur.party!.map((c) =>
            c.id === hero.id ? { ...c, mana: Math.max(0, c.mana - manaCost) } : c,
          ),
        }));
      }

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
      playSpellSfx(spellId);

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
      if (kind === 'heal-hp') {
        if (target.status !== 'ok' || target.hp >= target.hpMax) return false;
      } else if (kind === 'heal-mana') {
        if (target.status !== 'ok' || target.manaMax === 0 || target.mana >= target.manaMax) return false;
      } else if (kind === 'revive') {
        if (target.status !== 'unconscious') return false;
      }
      playSfx('item_potion_drink');
      if (kind === 'heal-hp') playSfx('spell_heal');
      set((cur) => ({
        inventory: cur.inventory
          .map((st) => (st.itemId === itemId ? { ...st, count: st.count - 1 } : st))
          .filter((st) => st.count > 0),
        party: cur.party!.map((c) => {
          if (c.id !== heroId) return c;
          if (kind === 'heal-hp') {
            return { ...c, hp: Math.min(c.hpMax, c.hp + amount) };
          }
          if (kind === 'heal-mana') {
            return { ...c, mana: Math.min(c.manaMax, c.mana + amount) };
          }
          return {
            ...c,
            status: 'ok' as const,
            hp: Math.min(c.hpMax, amount),
            stunned: 0,
          };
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
      playSfx('scroll_learn');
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

      const { kind, amount } = itemDef.consumeEffect;
      if (kind === 'heal-hp' && (target.status !== 'ok' || target.hp >= target.hpMax)) return;
      if (kind === 'heal-mana' && (target.status !== 'ok' || target.manaMax === 0 || target.mana >= target.manaMax)) return;
      if (kind === 'revive' && target.status !== 'unconscious') return;

      // Consume item from inventory after validation
      set((cur) => ({
        inventory: cur.inventory
          .map((st) => st.itemId === itemId ? { ...st, count: st.count - 1 } : st)
          .filter((st) => st.count > 0),
      }));

      // Apply effect
      const now = performance.now();
      playSfx('item_potion_drink');
      if (kind === 'heal-hp') {
        playSfx('spell_heal');
        applyHealToHero(targetHeroId, amount);
        appendLog({ kind: 'heal', text: `${hero.name} применяет ${itemDef.name} на ${target.name}: +${amount} HP.` });
        pushFloater({ kind: 'heal', text: `+${amount}`, target: { kind: 'hero', partyIdx: s.party.findIndex((c) => c.id === targetHeroId) }, t0: now });
      } else if (kind === 'heal-mana') {
        set((cur) => ({
          party: cur.party!.map((c) =>
            c.id === targetHeroId ? { ...c, mana: Math.min(c.manaMax, c.mana + amount) } : c,
          ),
        }));
        appendLog({ kind: 'heal', text: `${hero.name} применяет ${itemDef.name} на ${target.name}: +${amount} маны.` });
        pushFloater({ kind: 'mana', text: `+${amount}`, target: { kind: 'hero', partyIdx: s.party.findIndex((c) => c.id === targetHeroId) }, t0: now });
      } else if (kind === 'revive') {
        set((cur) => ({
          party: cur.party!.map((c) =>
            c.id === targetHeroId ? { ...c, status: 'ok' as const, hp: Math.min(c.hpMax, amount), stunned: 0 } : c,
          ),
        }));
        appendLog({ kind: 'heal', text: `${hero.name} применяет ${itemDef.name}: ${target.name} возвращается в строй (+${amount} HP).` });
        pushFloater({ kind: 'heal', text: `+${amount}`, target: { kind: 'hero', partyIdx: s.party.findIndex((c) => c.id === targetHeroId) }, t0: now });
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
        const combat = get().combat!;
        const queued = combat.queuedCounter;
        if (
          queued
          && p.actor.kind === 'hero'
          && p.action === 'attack'
          && !combat.ended
        ) {
          beginEnemyCounter(queued);
          return;
        }

        if (p.attackKind === 'charge' && p.chargePhase && p.chargePhase !== 'strike') {
          advanceChargePhase(p);
          return;
        }

        set((st) => ({
          enemies: st.enemies.map((e) =>
            e.hp > 0 && (e.state === 'hit' || e.state === 'attack')
              ? { ...e, state: 'idle' }
              : e,
          ),
        }));
        // Enemy Lab previews (monster attack/ability) shouldn't burn the hero's turn.
        const labEnemyPreview =
          !!get().combat?.labMode
          && get().combat?.labKind === 'enemy'
          && p.actor.kind === 'enemy';
        if (labEnemyPreview) {
          set({ combat: { ...get().combat!, pending: null, awaitingHero: true } });
        } else {
          set({ combat: { ...get().combat!, pending: null } });
          advanceTurn();
        }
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

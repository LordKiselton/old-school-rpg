/**
 * Read-only helpers for the Playwright gameplay recorder (?demo=record).
 * Movement and UI clicks happen in the browser via Playwright; this API
 * exposes pathfinding and state queries only.
 */
import { useGame, type Facing, angleForFacing } from '../engine/state';
import { tileAt, type GameMap } from '../world/map';
import { findPath } from './helpers';
import { SPELLS } from '../data/spells';
import { projectToView, enemyVisualPos } from '../engine/projection';
import { CLASSES, type Attribute } from '../data/classes';
import { STAT_HARD_CAP } from '../party/character';

export interface RecordSnapshot {
  scene: string;
  x: number;
  y: number;
  facing: Facing;
  mapId: string;
  dialogue: boolean;
  doorPrompt: boolean;
  combat: boolean;
  pendingEngage: boolean;
  pendingNpcTalk: boolean;
  combatEnded: string | null;
  awaitingHero: boolean;
  questStatus: string | null;
}

function bestAdjacentGoal(map: GameMap, tx: number, ty: number): { x: number; y: number } | null {
  const { logical } = useGame.getState();
  const dirs = [[0, -1], [1, 0], [0, 1], [-1, 0]] as const;
  let best: { x: number; y: number; len: number } | null = null;
  for (const [dx, dy] of dirs) {
    const gx = tx + dx;
    const gy = ty + dy;
    if (tileAt(map, gx, gy) !== 'floor') continue;
    const path = findPath(map, logical.x, logical.y, gx, gy, false)
      ?? findPath(map, logical.x, logical.y, gx, gy, true);
    if (!path) continue;
    const len = path.length;
    if (!best || len < best.len) best = { x: gx, y: gy, len };
  }
  return best ? { x: best.x, y: best.y } : null;
}

/** One keyboard action to move one tile along `path[1]` from current pos. */
export function nextMoveAction(
  path: { x: number; y: number }[],
): { turn?: 'L' | 'R'; forward?: boolean } | null {
  if (path.length < 2) return null;
  const { logical } = useGame.getState();
  const nx = path[1].x;
  const ny = path[1].y;
  const dx = nx - logical.x;
  const dy = ny - logical.y;
  let want: Facing = 1;
  if (dy < 0) want = 0;
  else if (dx > 0) want = 1;
  else if (dy > 0) want = 2;
  else want = 3;

  if (logical.facing === want) return { forward: true };
  const diff = ((want - logical.facing + 4) % 4) as 0 | 1 | 2 | 3;
  return { turn: diff === 1 ? 'R' : 'L' };
}

export function installRecordApi(): void {
  window.__VK_RECORD__ = {
    snapshot(): RecordSnapshot {
      const s = useGame.getState();
      const q = s.quests['cat-bargain'];
      return {
        scene: s.scene,
        x: s.logical.x,
        y: s.logical.y,
        facing: s.logical.facing,
        mapId: s.currentMapId,
        dialogue: !!s.dialogue,
        doorPrompt: !!s.doorPropId,
        combat: !!s.combat,
        pendingEngage: !!s.pendingEngage,
        pendingNpcTalk: !!s.pendingNpcTalk,
        combatEnded: s.combat?.ended ?? null,
        awaitingHero: !!s.combat?.awaitingHero,
        questStatus: q?.status ?? null,
      };
    },

    pathTo(tx: number, ty: number): { x: number; y: number }[] | null {
      const s = useGame.getState();
      if (!s.map) return null;
      return findPath(s.map, s.logical.x, s.logical.y, tx, ty, false)
        ?? findPath(s.map, s.logical.x, s.logical.y, tx, ty, true);
    },

    pathNear(tx: number, ty: number): { x: number; y: number }[] | null {
      const s = useGame.getState();
      if (!s.map) return null;
      const goal = bestAdjacentGoal(s.map, tx, ty);
      if (!goal) return null;
      return findPath(s.map, s.logical.x, s.logical.y, goal.x, goal.y, false)
        ?? findPath(s.map, s.logical.x, s.logical.y, goal.x, goal.y, true);
    },

    nextMoveAction,

    talkToBayun(): boolean {
      const s = useGame.getState();
      const cat = s.npcs.find((n) => n.type === 'bayun' && !n.gone);
      if (!cat) return false;
      const dist = Math.max(Math.abs(s.logical.x - cat.x), Math.abs(s.logical.y - cat.y));
      if (dist > 1) return false;
      useGame.getState().interactNpc(cat.id);
      return true;
    },

    faceToward(tx: number, ty: number): 'L' | 'R' | null {
      const { logical } = useGame.getState();
      const dx = tx - logical.x;
      const dy = ty - logical.y;
      let want: Facing = logical.facing;
      if (Math.abs(dx) >= Math.abs(dy)) want = (dx >= 0 ? 1 : 3) as Facing;
      else want = (dy > 0 ? 2 : 0) as Facing;
      if (logical.facing === want) return null;
      const diff = ((want - logical.facing + 4) % 4) as 0 | 1 | 2 | 3;
      return diff === 1 ? 'R' : 'L';
    },

    smartCombatTurn(): 'attack' | 'cast' | 'heal' | 'item' | 'wait' {
      const s = useGame.getState();
      if (!s.combat?.awaitingHero || !s.party) return 'wait';
      const ref = s.combat.turnOrder[s.combat.activeIdx];
      if (ref.kind !== 'hero') return 'wait';
      const hero = s.party.find((c) => c.id === ref.id);
      if (!hero || hero.status !== 'ok') return 'wait';

      if (hero.classId === 'mage' && hero.spells.includes('magic-arrow') && hero.mana >= 3) {
        return 'cast';
      }
      if (hero.classId === 'cleric' && hero.spells.includes('cure-light-wounds')) {
        const hurt = s.party
          .filter((a) => a.status === 'ok' && a.hp / a.hpMax < 0.88)
          .sort((a, b) => a.hp / a.hpMax - b.hp / a.hpMax)[0];
        if (hurt && hero.mana >= 3) return 'heal';
      }
      const potionStack = s.inventory.find((st) => st.itemId === 'potion-health' && st.count > 0);
      if (potionStack && hero.hp / hero.hpMax < 0.5) return 'item';
      return 'attack';
    },

    slottedEnemyCount(): number {
      const s = useGame.getState();
      if (!s.combat) return 0;
      return s.combat.frontSlots.filter((sl) => {
        if (!sl.enemyId) return false;
        return s.enemies.some((e) => e.id === sl.enemyId && e.hp > 0);
      }).length;
    },

    /** Screen coords for clicking the front enemy via the combat viewport picker. */
    primaryEnemyClick(): { x: number; y: number } | null {
      const s = useGame.getState();
      if (!s.combat || !s.visual) return null;
      const layers = document.querySelectorAll('.combat-overlay-layer');
      const picker = layers[layers.length - 1] as HTMLElement | undefined;
      if (!picker) return null;
      const rect = picker.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return null;

      const now = performance.now();
      for (const sl of s.combat.frontSlots) {
        if (!sl.enemyId) continue;
        const e = s.enemies.find((x) => x.id === sl.enemyId && x.hp > 0);
        if (!e) continue;
        const vp = enemyVisualPos(e, now);
        const proj = projectToView(vp.x, vp.y, s.visual.x, s.visual.y, s.visual.angle);
        if (!proj) continue;
        const x = rect.left + proj.fracX * rect.width;
        const y = rect.top + (0.52 + proj.sizeFrac * 0.08) * rect.height;
        return { x, y };
      }
      return null;
    },

    /** Open door prompt when standing beside the door tile (party stays adjacent). */
    promptDoorAt(tx: number, ty: number): boolean {
      const s = useGame.getState();
      const doorProp = s.props.find((p) => p.type === 'door' && p.x === tx && p.y === ty);
      if (!doorProp) return false;
      const dist = Math.max(Math.abs(s.logical.x - tx), Math.abs(s.logical.y - ty));
      if (dist > 1) return false;
      if (s.doorPropId) return true;
      useGame.getState().promptDoor(doorProp.id);
      return true;
    },

    performSmartTurn(): boolean {
      const game = useGame.getState();
      if (!game.combat?.awaitingHero || !game.party) return false;
      const ref = game.combat.turnOrder[game.combat.activeIdx];
      if (ref.kind !== 'hero') return false;
      const hero = game.party.find((c) => c.id === ref.id);
      if (!hero || hero.status !== 'ok') return false;

      const potion = game.inventory.find((st) => st.itemId === 'potion-health' && st.count > 0);
      const criticalAlly = game.party
        .filter((a) => a.status === 'ok' && a.hp / a.hpMax < 0.6)
        .sort((a, b) => a.hp / a.hpMax - b.hp / b.hpMax)[0];
      if (potion && criticalAlly) {
        game.performHeroItem('potion-health', criticalAlly.id);
        return true;
      }
      if (potion && hero.hp / hero.hpMax < 0.65) {
        game.performHeroItem('potion-health', hero.id);
        return true;
      }

      const lowestEnemy = (): string | undefined => {
        let best: { id: string; hp: number } | null = null;
        for (const sl of game.combat!.frontSlots) {
          if (!sl.enemyId) continue;
          const e = game.enemies.find((x) => x.id === sl.enemyId && x.hp > 0);
          if (!e) continue;
          if (!best || e.hp < best.hp) best = { id: e.id, hp: e.hp };
        }
        return best?.id;
      };

      if (hero.classId === 'mage' && hero.spells.includes('magic-arrow')) {
        const def = SPELLS['magic-arrow'];
        const tid = lowestEnemy();
        if (tid && hero.mana >= def.manaCost) {
          game.performHeroSpell('magic-arrow', undefined, tid);
          return true;
        }
      }

      if (hero.classId === 'cleric' && hero.spells.includes('cure-light-wounds')) {
        const def = SPELLS['cure-light-wounds'];
        if (hero.mana >= def.manaCost) {
          const hurt = game.party
            .filter((a) => a.status === 'ok' && a.hp / a.hpMax < 0.88)
            .sort((a, b) => a.hp / a.hpMax - b.hp / b.hpMax)[0];
          if (hurt) {
            game.performHeroSpell('cure-light-wounds', hurt.id);
            return true;
          }
        }
      }

      const tid = lowestEnemy();
      if (tid) {
        game.performHeroAction('attack', tid);
        return true;
      }
      if (window.__VK_RECORD__!.slottedEnemyCount() === 0) return true;
      game.performHeroAction('defend', undefined, hero.id);
      return true;
    },

    golemTurnInDone(): boolean {
      const s = useGame.getState();
      if (!s.worldFlags.has('golem-slain')) return false;
      return s.inventory.some((st) => st.itemId === 'monster-door-key' && st.count > 0);
    },

    /** Close overlays without opening the Esc pause/settings menu. */
    closePanels(): void {
      const game = useGame.getState();
      if (game.combat) return;
      if (game.doorPropId) game.closeDoorPrompt();
      if (game.dialogue) game.closeDialogue();
      game.setOverlay(null);
    },

    spendAllLevelUpPoints(): void {
      const game = useGame.getState();
      if (!game.party) return;
      for (const c of game.party) {
        if (c.pendingPoints <= 0 || c.status === 'dead') continue;
        const cls = CLASSES[c.classId];
        let guard = 0;
        while (guard++ < 24) {
          const h = useGame.getState().party!.find((x) => x.id === c.id);
          if (!h || h.pendingPoints <= 0) break;
          const pick: Attribute =
            h.attributes[cls.primaryAttr] < STAT_HARD_CAP ? cls.primaryAttr : cls.secondaryAttr;
          if (h.attributes[pick] >= STAT_HARD_CAP) break;
          useGame.getState().spendCharacteristicPoint(c.id, pick);
        }
      }
    },

    healPartyAfterCombat(): void {
      const game = useGame.getState();
      if (!game.party || game.combat) return;
      for (const hero of game.party) {
        if (hero.status !== 'ok') continue;
        let h = game.party.find((c) => c.id === hero.id)!;
        while (h.hp / h.hpMax < 0.88) {
          const stack = useGame.getState().inventory.find(
            (st) => st.itemId === 'potion-health' && st.count > 0,
          );
          if (!stack) break;
          if (!useGame.getState().useConsumable('potion-health', h.id)) break;
          h = useGame.getState().party!.find((c) => c.id === hero.id)!;
        }
      }
      for (const hero of game.party) {
        if (hero.classId !== 'mage' && hero.classId !== 'cleric') continue;
        const h = useGame.getState().party!.find((c) => c.id === hero.id)!;
        if (h.manaMax > 0 && h.mana / h.manaMax < 0.45) {
          useGame.getState().useConsumable('potion-mana', h.id);
        }
      }
    },

    waitCombatReady(): boolean {
      const s = useGame.getState();
      if (!s.combat?.awaitingHero || s.combat.pending) return false;
      if (s.party?.some((c) => c.pendingPoints > 0)) return false;
      return true;
    },

    moveRecordCursor,

    waitIdle(): boolean {
      const s = useGame.getState();
      if (s.pendingEngage || s.pendingNpcTalk || s.pendingCutscene) return false;
      if (s.anim) {
        const elapsed = performance.now() - s.anim.t0;
        if (elapsed < s.anim.duration) return false;
      }
      return true;
    },

    /** Instant party placement for screenshot / showcase tooling. */
    teleport(x: number, y: number, facing: Facing = 1): void {
      const game = useGame.getState();
      if (game.combat) return;
      game.setLogical({ x, y, facing });
      useGame.setState({
        visual: { x: x + 0.5, y: y + 0.5, angle: angleForFacing(facing) },
        anim: null,
      });
    },

    playCutscene(id: string): void {
      useGame.getState().playCutscene(id);
    },

    listAliveEnemies(): { id: string; type: string; x: number; y: number }[] {
      return useGame.getState().enemies
        .filter((e) => e.hp > 0)
        .map((e) => ({ id: e.id, type: e.type, x: e.x, y: e.y }));
    },

    listNpcs(): { id: string; type: string; x: number; y: number }[] {
      return useGame.getState().npcs
        .filter((n) => !n.gone)
        .map((n) => ({ id: n.id, type: n.type, x: n.x, y: n.y }));
    },

    hideRecordCursor(hide = true): void {
      const cur = document.getElementById('record-cursor');
      if (cur) cur.style.display = hide ? 'none' : '';
    },

    setOverlay(id: 'inventory' | 'character' | 'spells' | 'quests' | 'map' | 'settings' | null): void {
      useGame.getState().setOverlay(id);
    },

    openBayunShop(): boolean {
      useGame.getState().openShop('bayun');
      return true;
    },

    promptCampfire(): boolean {
      const s = useGame.getState();
      const fire = s.props.find((p) => p.type === 'campfire');
      if (!fire) return false;
      s.promptCampfire(fire.id);
      return true;
    },

    /** Start combat with nearby enemies (Chebyshev ≤ 1 + LOS), for screenshots. */
    forceEngageNearby(): boolean {
      const s = useGame.getState();
      if (s.combat || !s.map) return false;
      const { x: px, y: py } = s.logical;
      const group = s.enemies.filter((e) => {
        if (e.hp <= 0) return false;
        const d = Math.max(Math.abs(e.x - px), Math.abs(e.y - py));
        return d <= 1;
      });
      if (group.length === 0) return false;
      const focus = group[0];
      useGame.getState().startCombat(
        group.map((e) => e.id),
        focus.x,
        focus.y,
      );
      return true;
    },
  };
}

declare global {
  interface Window {
    __VK_RECORD__?: {
      snapshot: () => RecordSnapshot;
      pathTo: (x: number, y: number) => { x: number; y: number }[] | null;
      pathNear: (x: number, y: number) => { x: number; y: number }[] | null;
      nextMoveAction: typeof nextMoveAction;
      talkToBayun: () => boolean;
      faceToward: (x: number, ty: number) => 'L' | 'R' | null;
      smartCombatTurn: () => 'attack' | 'cast' | 'heal' | 'item' | 'wait';
      slottedEnemyCount: () => number;
      primaryEnemyClick: () => { x: number; y: number } | null;
      promptDoorAt: (x: number, y: number) => boolean;
      performSmartTurn: () => boolean;
      moveRecordCursor: (x: number, y: number) => void;
      waitIdle: () => boolean;
      golemTurnInDone: () => boolean;
      closePanels: () => void;
      spendAllLevelUpPoints: () => void;
      healPartyAfterCombat: () => void;
      waitCombatReady: () => boolean;
      teleport: (x: number, y: number, facing?: Facing) => void;
      playCutscene: (id: string) => void;
      listAliveEnemies: () => { id: string; type: string; x: number; y: number }[];
      listNpcs: () => { id: string; type: string; x: number; y: number }[];
      hideRecordCursor: (hide?: boolean) => void;
      setOverlay: (id: 'inventory' | 'character' | 'spells' | 'quests' | 'map' | 'settings' | null) => void;
      openBayunShop: () => boolean;
      promptCampfire: () => boolean;
      forceEngageNearby: () => boolean;
    };
  }
}

export function enableRecordLayout(): void {
  document.documentElement.classList.add('demo-record');
  if (document.getElementById('record-cursor')) return;
  const cur = document.createElement('div');
  cur.id = 'record-cursor';
  cur.className = 'record-cursor';
  document.body.appendChild(cur);
  window.addEventListener('mousemove', (e) => {
    cur.style.transform = `translate(${e.clientX}px, ${e.clientY}px)`;
  });
}

export function moveRecordCursor(x: number, y: number): void {
  const cur = document.getElementById('record-cursor');
  if (cur) cur.style.transform = `translate(${x}px, ${y}px)`;
}

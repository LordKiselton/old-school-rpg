import { useGame, angleForFacing, type Facing } from './state';
import { tileAt, isBlocking } from '../world/map';
import { hasLineOfSight } from '../world/los';
import { isCombatAdjacent, expandCombatCluster } from '../world/adjacency';
import { playSfx } from './audio';
import {
  bumpDirForStep,
  startWallBump,
  type BumpDir,
} from './cameraFeel';
import { useSettings } from './settings';

const STEP_DURATION_MS = 350;
const TURN_DURATION_MS = 250;

type MoveAction = 'forward' | 'back' | 'strafeL' | 'strafeR';

function cameraFeelOn(): boolean {
  return useSettings.getState().shake;
}

type Action =
  | 'forward'
  | 'back'
  | 'strafeL'
  | 'strafeR'
  | 'turnL'
  | 'turnR'
  | 'inventory'
  | 'character'
  | 'spellbook'
  | 'journal'
  | 'map'
  | 'cancel';

const FORWARD_DELTA: Array<readonly [number, number]> = [
  [0, -1],
  [1, 0],
  [0, 1],
  [-1, 0],
];

export function initInput(): () => void {
  const handler = (e: KeyboardEvent) => {
    const state = useGame.getState();
    const action = mapKey(e);
    if (!action) return;
    e.preventDefault();

    // Door prompt is an interrupt — nothing else can happen while it's
    // open. Esc dismisses it, all other shortcuts are absorbed.
    if (state.doorPropId) {
      if (action === 'cancel') state.closeDoorPrompt();
      return;
    }
    if (state.chestPromptId) {
      if (action === 'cancel') state.closeChestPrompt();
      return;
    }
    if (state.lootHaul) {
      if (action === 'cancel') state.clearLootHaul();
      return;
    }
    if (state.chestOpeningId) {
      // Wait for the open beat — no input until the haul modal appears.
      return;
    }
    if (state.pendingLevelUpOffer || state.party?.some((c) => c.pendingPoints > 0)) {
      // Level-up modal owns input until dismissed (points spent + continue).
      return;
    }
    if (state.restBeatCampfireId) return;
    if (state.campfirePromptId) {
      if (action === 'cancel') state.closeCampfirePrompt();
      return;
    }
    if (state.shopVendorId) {
      if (action === 'cancel') state.closeShop();
      return;
    }
    // A conversation is an interrupt too — Esc ends it, everything else waits.
    if (state.dialogue) {
      if (action === 'cancel') state.closeDialogue();
      return;
    }

    // Overlay-aware shortcuts. I and C toggle their respective overlays
    // (and switch between them if the other is open). Esc always closes.
    if (action === 'inventory') {
      state.setOverlay(state.overlay === 'inventory' ? null : 'inventory');
      return;
    }
    if (action === 'character') {
      state.setOverlay(state.overlay === 'character' ? null : 'character');
      return;
    }
    if (action === 'spellbook') {
      state.setOverlay(state.overlay === 'spells' ? null : 'spells');
      return;
    }
    if (action === 'journal') {
      state.setOverlay(state.overlay === 'quests' ? null : 'quests');
      return;
    }
    if (action === 'map') {
      state.setOverlay(state.overlay === 'map' ? null : 'map');
      return;
    }
    if (action === 'cancel') {
      // Esc: close an open window first; otherwise open the pause menu —
      // but never pause mid-combat.
      if (state.shopVendorId) state.closeShop();
      else if (state.overlay) state.setOverlay(null);
      else if (!state.combat) state.setOverlay('settings');
      return;
    }
    // Movement blocked while any overlay is open, door prompt is up, or
    // combat is active.
    if (state.overlay) return;
    if (state.shopVendorId) return;
    if (state.doorPropId) return;
    if (state.combat) return;
    // Unspent level-up points → resolve the choice before moving on.
    if (state.party?.some((c) => c.pendingPoints > 0)) return;
    // A fight is queued and about to fire (after the current step) — freeze
    // input so the player can't slip another move in before it starts.
    if (state.pendingEngage || state.pendingNpcTalk) return;

    if (state.anim) {
      const elapsed = performance.now() - state.anim.t0;
      if (elapsed < state.anim.duration) return;
      useGame.setState({ visual: { ...state.anim.to }, anim: null });
    }
    apply(action);
  };
  window.addEventListener('keydown', handler);
  return () => window.removeEventListener('keydown', handler);
}

/**
 * Map a key event to a game action by PHYSICAL key (`e.code`), so controls
 * work regardless of keyboard layout/locale (e.g. a Russian layout reports
 * `e.key === 'ц'` for the W key, but `e.code` is always `'KeyW'`). Arrow keys
 * have stable codes too.
 */
function mapKey(e: KeyboardEvent): Action | null {
  switch (e.code) {
    case 'ArrowUp':
    case 'KeyW':
      return 'forward';
    case 'ArrowDown':
    case 'KeyS':
      return 'back';
    case 'ArrowLeft':
    case 'KeyA':
      return 'strafeL';
    case 'ArrowRight':
    case 'KeyD':
      return 'strafeR';
    case 'KeyQ':
      return 'turnL';
    case 'KeyE':
      return 'turnR';
    case 'KeyI':
      return 'inventory';
    case 'KeyC':
      return 'character';
    case 'KeyB':
      return 'spellbook';
    case 'KeyJ':
      return 'journal';
    case 'KeyM':
      return 'map';
    case 'Escape':
      return 'cancel';
  }
  return null;
}

function strafeDelta(facing: Facing, dir: 'L' | 'R'): readonly [number, number] {
  const f = ((dir === 'L' ? facing + 3 : facing + 1) % 4) as Facing;
  return FORWARD_DELTA[f];
}

function apply(action: Action) {
  const game = useGame.getState();
  if (!game.map) return;
  const { logical } = game;

  switch (action) {
    case 'forward':
    case 'back': {
      const [dx, dy] = FORWARD_DELTA[logical.facing];
      const sign = action === 'forward' ? 1 : -1;
      tryMove(logical.x + dx * sign, logical.y + dy * sign, action);
      return;
    }
    case 'strafeL':
    case 'strafeR': {
      const [dx, dy] = strafeDelta(logical.facing, action === 'strafeL' ? 'L' : 'R');
      tryMove(logical.x + dx, logical.y + dy, action);
      return;
    }
    case 'turnL':
    case 'turnR': {
      const delta = action === 'turnL' ? -1 : 1;
      const newFacing = (((logical.facing + delta) % 4) + 4) % 4 as Facing;
      game.setLogical({ ...logical, facing: newFacing });
      game.startAnim(game.visual.x, game.visual.y, angleForFacing(newFacing), TURN_DURATION_MS);
      // A turn is also a world tick, but a lighter one — hunters creep closer
      // at half a step's pace while you look around (turn ≠ full stride).
      useGame.getState().enemyAggroStep(0.5);
      return;
    }
  }
}

function tryEngage(triggerX: number, triggerY: number): boolean {
  const game = useGame.getState();
  if (!game.map) return false;
  const map = game.map;
  const px = game.logical.x;
  const py = game.logical.y;
  // Seeds: adjacent to the contact tile AND visible from the party.
  // Diagonal-around-corner adjacency without LOS used to start a fight while
  // facing a wall — keep pack expand, but only seed on clear sight.
  const seeds = game.enemies.filter((e) => {
    if (e.hp <= 0) return false;
    const ex = Math.round(e.x);
    const ey = Math.round(e.y);
    return isCombatAdjacent(triggerX, triggerY, ex, ey)
      && hasLineOfSight(map, px, py, ex, ey);
  });
  const group = expandCombatCluster(seeds, game.enemies, 6);
  if (group.length === 0) return false;
  // Face a visible seed when possible (not a pack buddy behind the corner).
  const visible = group.filter((e) =>
    hasLineOfSight(map, px, py, Math.round(e.x), Math.round(e.y)));
  const focusPool = visible.length > 0 ? visible : group;
  const focus = focusPool.reduce((b, e) =>
    (px - e.x) ** 2 + (py - e.y) ** 2 < (px - b.x) ** 2 + (py - b.y) ** 2 ? e : b,
  focusPool[0]);
  game.startCombat(group.map((e) => e.id), focus.x, focus.y);
  return true;
}

function bumpIfEnabled(dir: BumpDir) {
  if (cameraFeelOn()) startWallBump(dir);
}

function tryMove(nx: number, ny: number, move: MoveAction) {
  const game = useGame.getState();
  if (!game.map) return;
  const bumpDir = bumpDirForStep(move);
  const tile = tileAt(game.map, nx, ny);
  if (isBlocking(tile)) {
    // Door tiles block but interaction is allowed: walking INTO the door
    // pops the prompt (party stays where they were — door is part of the
    // wall, you choose to open or step away).
    if (tile === 'door') {
      const doorProp = game.props.find(
        (p) => p.type === 'door' && p.x === nx && p.y === ny,
      );
      if (doorProp) game.promptDoor(doorProp.id);
    } else if (tile === 'wall') {
      const leverProp = game.props.find(
        (p) => p.type === 'lever' && p.x === nx && p.y === ny,
      );
      if (leverProp) {
        game.toggleLeverAt(nx, ny);
      }
    }
    bumpIfEnabled(bumpDir);
    return;
  }
  // Passive showroom/scenery billboards can occupy a tile without becoming
  // enemies, NPCs, or interactable props.
  if (game.map.staticSpriteSpawns.some((s) => s.blocking && s.x === nx && s.y === ny)) {
    bumpIfEnabled(bumpDir);
    return;
  }
  // Walking into an enemy tile — engage on contact.
  const onTile = game.enemies.find(
    (e) => e.hp > 0 && e.x === nx && e.y === ny,
  );
  if (onTile) {
    bumpIfEnabled(bumpDir);
    tryEngage(nx, ny);
    return;
  }
  // Walking into an NPC — talk on contact (NPCs block the tile, like enemies).
  const npcOnTile = game.npcs.find((n) => !n.gone && n.x === nx && n.y === ny);
  if (npcOnTile) {
    bumpIfEnabled(bumpDir);
    game.interactNpc(npcOnTile.id);
    return;
  }
  // Move first, then check post-move adjacency. The combat scene transition
  // freezes movement, so if engagement fires the move animation simply runs
  // out under the combat overlay (no big deal visually).
  game.setLogical({ ...game.logical, x: nx, y: ny });
  game.startAnim(nx + 0.5, ny + 0.5, game.visual.angle, STEP_DURATION_MS);
  playSfx('step_stone');

  // The world takes its turn: enemies that can see the party aggro and step
  // toward it. Engagement (incl. walking up to a non-aggro enemy) is QUEUED as
  // pendingEngage and fired once this step's animation finishes — so the party
  // visibly arrives before the fight starts.
  useGame.getState().enemyAggroStep();
}

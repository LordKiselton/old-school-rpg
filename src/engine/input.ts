import { useGame, angleForFacing, type Facing } from './state';
import { tileAt, isBlocking } from '../world/map';
import { hasLineOfSight } from '../world/los';

const ENGAGE_RADIUS_SQ = 9; // 3 tiles

const STEP_DURATION_MS = 350;
const TURN_DURATION_MS = 250;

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
    if (state.campfirePromptId) {
      if (action === 'cancel') state.closeCampfirePrompt();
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
      if (state.overlay) state.setOverlay(null);
      return;
    }
    // Movement blocked while any overlay is open, door prompt is up, or
    // combat is active.
    if (state.overlay) return;
    if (state.doorPropId) return;
    if (state.combat) return;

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
      tryMove(logical.x + dx * sign, logical.y + dy * sign);
      return;
    }
    case 'strafeL':
    case 'strafeR': {
      const [dx, dy] = strafeDelta(logical.facing, action === 'strafeL' ? 'L' : 'R');
      tryMove(logical.x + dx, logical.y + dy);
      return;
    }
    case 'turnL':
    case 'turnR': {
      const delta = action === 'turnL' ? -1 : 1;
      const newFacing = (((logical.facing + delta) % 4) + 4) % 4 as Facing;
      game.setLogical({ ...logical, facing: newFacing });
      game.startAnim(game.visual.x, game.visual.y, angleForFacing(newFacing), TURN_DURATION_MS);
      return;
    }
  }
}

function tryEngage(triggerX: number, triggerY: number, focusX: number, focusY: number): boolean {
  const game = useGame.getState();
  if (!game.map) return false;
  const map = game.map;
  const group = game.enemies.filter((e) => {
    if (e.hp <= 0) return false;
    const dx = e.x - triggerX;
    const dy = e.y - triggerY;
    if (dx * dx + dy * dy > ENGAGE_RADIUS_SQ) return false;
    return hasLineOfSight(map, triggerX, triggerY, e.x, e.y);
  });
  if (group.length === 0) return false;
  game.startCombat(group.map((e) => e.id), focusX, focusY);
  return true;
}

function findAdjacentEnemy(nx: number, ny: number) {
  const game = useGame.getState();
  if (!game.map) return null;
  const map = game.map;
  // Chebyshev radius 1: 4 cardinal + 4 diagonal neighbors. Sort by squared
  // distance so we engage the geometrically closest first.
  const candidates = game.enemies
    .filter((e) => {
      if (e.hp <= 0) return false;
      const dx = Math.abs(e.x - nx);
      const dy = Math.abs(e.y - ny);
      return dx <= 1 && dy <= 1;
    })
    .map((e) => ({
      e,
      d2: (e.x - nx) ** 2 + (e.y - ny) ** 2,
    }))
    .sort((a, b) => a.d2 - b.d2);
  for (const { e } of candidates) {
    if (hasLineOfSight(map, nx, ny, e.x, e.y)) return e;
  }
  return null;
}

function tryMove(nx: number, ny: number) {
  const game = useGame.getState();
  if (!game.map) return;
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
    }
    return;
  }
  // Walking into an enemy tile — engage on contact.
  const onTile = game.enemies.find(
    (e) => e.hp > 0 && e.x === nx && e.y === ny,
  );
  if (onTile) {
    tryEngage(nx, ny, nx, ny);
    return;
  }
  // Move first, then check post-move adjacency. The combat scene transition
  // freezes movement, so if engagement fires the move animation simply runs
  // out under the combat overlay (no big deal visually).
  game.setLogical({ ...game.logical, x: nx, y: ny });
  game.startAnim(nx + 0.5, ny + 0.5, game.visual.angle, STEP_DURATION_MS);

  // Chests and campfires are click-to-interact (handled by ChestOverlay),
  // not triggered by movement.
  const adj = findAdjacentEnemy(nx, ny);
  if (adj) {
    tryEngage(nx, ny, adj.x, adj.y);
  }
}

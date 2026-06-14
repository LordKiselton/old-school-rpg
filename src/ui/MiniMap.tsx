import { useGame } from '../engine/state';

const ARROWS = ['^', '>', 'v', '<'];

export function MiniMap() {
  const map = useGame((s) => s.map);
  const px = useGame((s) => s.logical.x);
  const py = useGame((s) => s.logical.y);
  const facing = useGame((s) => s.logical.facing);
  const visited = useGame((s) => s.visited);
  const enemies = useGame((s) => s.enemies);
  const props = useGame((s) => s.props);
  const combat = useGame((s) => s.combat);
  if (!map) return null;

  const arrow = ARROWS[facing];
  const engagedIds = combat ? new Set(combat.enemyIds) : null;
  const slottedIds = combat
    ? new Set(combat.frontSlots.map((s) => s.enemyId).filter(Boolean) as string[])
    : null;
  const enemyAt = new Map<number, boolean>();
  for (const e of enemies) {
    if (e.hp <= 0) continue;
    if (engagedIds && engagedIds.has(e.id) && slottedIds && !slottedIds.has(e.id)) {
      continue;
    }
    const i = e.y * map.width + e.x;
    // Only reveal enemies the party has actually seen: their tile must be
    // explored (revealed via line-of-sight), or they're in the current fight.
    const inCurrentFight = !!engagedIds && engagedIds.has(e.id);
    if (!visited.has(i) && !inCurrentFight) continue;
    enemyAt.set(i, true);
  }
  const propAt = new Map<number, { type: string; opened?: boolean }>();
  for (const p of props) {
    propAt.set(p.y * map.width + p.x, { type: p.type, opened: p.opened });
  }

  return (
    <div className="minimap">
      {Array.from({ length: map.height }, (_, y) => (
        <div key={y} className="row">
          {Array.from({ length: map.width }, (_, x) => {
            if (x === px && y === py) {
              return (
                <span key={x} className="arrow">
                  {arrow}
                </span>
              );
            }
            const i = y * map.width + x;
            const isSlotEnemy = enemyAt.has(i);
            if (!visited.has(i) && !isSlotEnemy) return ' ';
            if (isSlotEnemy) {
              return (
                <span key={x} className="enemy-mark">
                  X
                </span>
              );
            }
            const propInfo = propAt.get(i);
            if (propInfo?.type === 'campfire') {
              return (
                <span key={x} className="campfire-mark">
                  ▲
                </span>
              );
            }
            if (propInfo?.type === 'chest') {
              return (
                <span
                  key={x}
                  className={`chest-mark${propInfo.opened ? ' opened' : ''}`}
                >
                  {propInfo.opened ? '□' : '■'}
                </span>
              );
            }
            if (propInfo?.type === 'door') {
              return (
                <span key={x} className="door-mark">
                  ▎
                </span>
              );
            }
            const tile = map.tiles[i];
            if (tile === 'wall') return '█';
            if (tile === 'door') return '+';
            return '·';
          })}
        </div>
      ))}
    </div>
  );
}

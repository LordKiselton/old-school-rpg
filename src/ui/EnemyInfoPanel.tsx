/** Combat enemy-info card — under minimap / above combat log. GDD §5 Inspect. */
import { useState } from 'react';
import { createPortal } from 'react-dom';
import { ENEMIES } from '../data/enemies';
import type { Enemy } from '../world/enemy';
import {
  BESTIARY_FIELDS,
  fieldLabel,
  fieldValue,
  formatTraitHint,
  isFieldUnlocked,
  type BestiaryKnowledge,
} from '../data/bestiary';

interface Props {
  enemies: Enemy[];
  focusId: string | null;
  knowledge: BestiaryKnowledge;
}

const TIP_W = 280;

function estimateTipHeight(body: string): number {
  const lines = body.split('\n').length;
  return Math.min(40 + lines * 32, Math.max(140, window.innerHeight - 24));
}

export function EnemyInfoPanel({ enemies, focusId, knowledge }: Props) {
  const [tip, setTip] = useState<{ title: string; body: string; x: number; y: number } | null>(null);

  if (enemies.length === 0) return null;
  const focus =
    (focusId && enemies.find((e) => e.id === focusId)) || enemies[0]!;
  const def = ENEMIES[focus.type];
  const traitKnown = isFieldUnlocked(knowledge, focus.type, 'trait');
  const traitHint = traitKnown ? formatTraitHint(def) : null;

  // Portal + viewport coords — parent has transform (ui-pop), so fixed-in-tree
  // would anchor wrong. Keep the tip to the RIGHT of the cursor.
  const tipH = tip ? estimateTipHeight(tip.body) : 120;
  const tipLeft = tip
    ? Math.min(tip.x + 18, window.innerWidth - TIP_W - 12)
    : 0;
  const tipTop = tip
    ? Math.min(Math.max(tip.y - 8, 12), window.innerHeight - tipH - 12)
    : 0;

  return (
    <div className="enemy-info">
      <div className="enemy-info-head">
        <div className="enemy-info-name">{def.name}</div>
        <div className="enemy-info-hp">
          HP {focus.hp}/{focus.hpMax}
        </div>
      </div>
      <ul className="enemy-info-rows">
        {BESTIARY_FIELDS.map((field) => {
          const known = isFieldUnlocked(knowledge, focus.type, field);
          const isTrait = field === 'trait' && known && traitHint;
          return (
            <li
              key={field}
              className={`${known ? 'known' : 'unknown'}${isTrait ? ' hint-row' : ''}`}
              onMouseEnter={
                isTrait
                  ? (e) => setTip({ ...traitHint, x: e.clientX, y: e.clientY })
                  : undefined
              }
              onMouseMove={
                isTrait
                  ? (e) => setTip((t) => (t ? { ...t, x: e.clientX, y: e.clientY } : t))
                  : undefined
              }
              onMouseLeave={isTrait ? () => setTip(null) : undefined}
            >
              <span className="k">{fieldLabel(field)}</span>
              <span className="v">{known ? fieldValue(def, field) : '???'}</span>
            </li>
          );
        })}
      </ul>
      {tip &&
        createPortal(
          <div className="stat-tooltip" style={{ left: tipLeft, top: tipTop, width: TIP_W }}>
            <div className="stat-tt-title">{tip.title}</div>
            <div className="stat-tt-body">{tip.body}</div>
          </div>,
          document.body,
        )}
    </div>
  );
}

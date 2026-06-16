/**
 * Unified game banner: the combat-start shout (БОЙ! / ЗАСАДА!) and the enemy
 * special-ability shouts (РАЗМАХ / ПРИЗЫВ / КРАЖА …) — one component, one
 * style (`.game-banner` + variant). Specials run through a short FIFO queue so
 * two in a row each get their moment instead of clobbering each other.
 */
import { useEffect } from 'react';
import { useGame } from '../engine/state';

/** Min on-screen time per ability shout before the next dequeues. */
const ABILITY_HOLD_MS = 1100;

export function GameBanner() {
  const startedAt = useGame((s) => s.combat?.startedAt);
  const surprise = useGame((s) => s.combat?.surprise ?? false);
  const inCombat = useGame((s) => s.combat != null);
  const queue = useGame((s) => s.specialBanners);
  const dismiss = useGame((s) => s.dismissSpecialBanner);

  const front = queue[0];
  useEffect(() => {
    if (!front) return;
    const tid = setTimeout(() => dismiss(front.id), ABILITY_HOLD_MS);
    return () => clearTimeout(tid);
  }, [front?.id, dismiss]);

  return (
    <>
      {startedAt != null && (
        // Keyed on startedAt so a new combat remounts and replays the animation.
        <div className={`game-banner ${surprise ? 'ambush' : 'combat'}`} key={`start-${startedAt}`}>
          {surprise ? 'ЗАСАДА!' : 'БОЙ!'}
        </div>
      )}
      {inCombat && front && (
        <div className="game-banner ability" key={`ability-${front.id}`}>
          {front.text}
        </div>
      )}
    </>
  );
}

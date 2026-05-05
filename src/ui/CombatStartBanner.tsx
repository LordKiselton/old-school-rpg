import { useGame } from '../engine/state';

export function CombatStartBanner() {
  const startedAt = useGame((s) => s.combat?.startedAt);
  if (startedAt == null) return null;
  // Keying on startedAt remounts the node when a new combat begins,
  // restarting the CSS animation from frame zero.
  return (
    <div className="combat-banner" key={startedAt}>
      БОЙ!
    </div>
  );
}

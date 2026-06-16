/**
 * Big, brief announcement when an enemy uses a special ability (golem swing /
 * stun, necromancer summon, goblin steal). Reuses the combat-banner style but
 * smaller and lower than the "БОЙ!" / "ЗАСАДА!" banner. Keyed by id so each
 * new special remounts and replays the animation.
 */
import { useGame } from '../engine/state';

export function AbilityBanner() {
  const banner = useGame((s) => s.specialBanner);
  const inCombat = useGame((s) => s.combat != null);
  if (!banner || !inCombat) return null;
  return (
    <div className="combat-banner ability" key={banner.id}>
      {banner.text}
    </div>
  );
}

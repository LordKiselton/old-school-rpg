/** Game title on menu / loading. Bitmap logo deferred — text for now. */
import { useSettings } from '../engine/settings';
import { gameTitle } from '../meta';

export function MenuBrandTitle() {
  const lang = useSettings((s) => s.lang);
  const title = gameTitle(lang);

  return <h1 className="start-title">{title}</h1>;
}

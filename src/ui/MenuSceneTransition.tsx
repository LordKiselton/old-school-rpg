import { useEffect, useState } from 'react';
import { StartMenu } from './StartMenu';
import { CharacterCreation } from './CharacterCreation';

/** Stepped swap timing — matches overlay panel-swap (old-school snap). */
export const MENU_POP_MS = 100;

type MenuScene = 'start' | 'creation';

/** Swaps start ↔ creation with stepped pop. Shell padding stays fixed (no layout jump). */
export function MenuSceneTransition({ scene }: { scene: MenuScene }) {
  const [active, setActive] = useState<MenuScene>(scene);
  const [phase, setPhase] = useState<'in' | 'out'>('in');

  useEffect(() => {
    if (scene === active) return;
    setPhase('out');
    const id = window.setTimeout(() => {
      setActive(scene);
      setPhase('in');
    }, MENU_POP_MS);
    return () => clearTimeout(id);
  }, [scene, active]);

  return (
    <div className={`menu-scene-chrome ui-pop-phase-${phase}`}>
      {active === 'start' ? <StartMenu /> : <CharacterCreation />}
    </div>
  );
}

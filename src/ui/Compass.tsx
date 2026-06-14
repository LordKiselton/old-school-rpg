import { useGame } from '../engine/state';

const LABELS = ['С', 'В', 'Ю', 'З'];
const ARROWS = ['↑', '→', '↓', '←'];

export function Compass() {
  const facing = useGame((s) => s.logical.facing);
  return (
    <div className="compass">
      {ARROWS[facing]} {LABELS[facing]}
    </div>
  );
}

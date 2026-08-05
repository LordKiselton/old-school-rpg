import ReactDOM from 'react-dom/client';
import { App } from './App';
import { useGame } from './engine/state';
import { buildMap } from './world/maps';
import { installPlaytestLifecycleHooks } from './playtest';
import './styles.css';

// Bootstrap with the dungeon map. Door transitions swap maps in-place via
// state.openDoor — they don't go through main.tsx.
const map = buildMap('m1-entry');
useGame.getState().setMap(map);
installPlaytestLifecycleHooks();

const rootEl = document.getElementById('root');
if (!rootEl) throw new Error('root element missing');

ReactDOM.createRoot(rootEl).render(<App />);

import ReactDOM from 'react-dom/client';
import { BootApp } from './BootApp';
import { useGame } from './engine/state';
import { buildMap } from './world/maps';
import { installPlaytestLifecycleHooks, isPlaytestTelemetryActive } from './playtest';
import './fonts.css';
import './styles.css';

// Bootstrap with the dungeon map. Door transitions swap maps in-place via
// state.openDoor — they don't go through main.tsx.
const map = buildMap('m1-entry');
useGame.getState().setMap(map);
if (isPlaytestTelemetryActive()) installPlaytestLifecycleHooks();

const rootEl = document.getElementById('root');
if (!rootEl) throw new Error('root element missing');

ReactDOM.createRoot(rootEl).render(<BootApp />);

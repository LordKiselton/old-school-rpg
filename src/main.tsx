import React from 'react';
import ReactDOM from 'react-dom/client';
import { App } from './App';
import { useGame } from './engine/state';
import { buildMap } from './world/maps';
import './styles.css';

// Bootstrap with the dungeon map. Door transitions swap maps in-place via
// state.openDoor — they don't go through main.tsx.
const map = buildMap('m1-dungeon');
useGame.getState().setMap(map);

const rootEl = document.getElementById('root');
if (!rootEl) throw new Error('root element missing');

ReactDOM.createRoot(rootEl).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);

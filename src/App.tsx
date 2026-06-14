import { useEffect } from 'react';
import { Viewport } from './ui/Viewport';
import { Hud } from './ui/Hud';
import { PartyHud } from './ui/PartyHud';
import { CombatHud } from './ui/CombatHud';
import { LowHpHaze } from './ui/LowHpHaze';
import { RestToast } from './ui/RestToast';
import { GoldHud } from './ui/GoldHud';
import { Inventory } from './ui/Inventory';
import { CharacterSheet } from './ui/CharacterSheet';
import { SpellsSheet } from './ui/SpellsSheet';
import { DoorPrompt } from './ui/DoorPrompt';
import { LootToast } from './ui/LootToast';
import { LevelUpToast } from './ui/LevelUpToast';
import { ParticleOverlay } from './ui/ParticleOverlay';
import { CharacterCreation } from './ui/CharacterCreation';
import { StartMenu } from './ui/StartMenu';
import { initInput } from './engine/input';
import { useGame } from './engine/state';

export function App() {
  const scene = useGame((s) => s.scene);
  const overlay = useGame((s) => s.overlay);

  useEffect(() => {
    if (scene !== 'dungeon' && scene !== 'combat') return;
    return initInput();
  }, [scene]);

  if (scene === 'start') {
    return <StartMenu />;
  }

  if (scene === 'creation') {
    return <CharacterCreation />;
  }

  return (
    <div className="app">
      <Viewport />
      <Hud />
      <LowHpHaze />
      {scene === 'combat' && <CombatHud />}
      <PartyHud />
      <GoldHud />
      <ParticleOverlay />
      <RestToast />
      <LootToast />
      <LevelUpToast />
      {overlay === 'inventory' && <Inventory />}
      {overlay === 'character' && <CharacterSheet />}
      {overlay === 'spells' && <SpellsSheet />}
      <DoorPrompt />
      {scene === 'dungeon' && (
        <div className="help">↑↓/WS — ход · ←→/AD — strafe · Q/E — поворот · I — инвентарь · C — лист · B — заклинания</div>
      )}
    </div>
  );
}

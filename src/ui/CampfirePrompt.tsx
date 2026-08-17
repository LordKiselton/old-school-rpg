/**
 * Campfire rest/save prompt. Resting fully restores the party and saves the
 * game, but costs one ration and lets darkness reclaim this map's far packs.
 */
import { useEffect } from 'react';
import { useGame } from '../engine/state';
import { playSfx } from '../engine/audio';
import { runCampfireRestSound } from '../engine/audio-flow';
import { PROPS } from '../data/props';
import { usePresence, OVERLAY_EXIT_MS } from './usePresence';

export function CampfirePrompt() {
  const liveCampfireId = useGame((s) => s.campfirePromptId);
  const { shown: campfirePromptId, phase } = usePresence(liveCampfireId, OVERLAY_EXIT_MS);
  const props = useGame((s) => s.props);
  const inventory = useGame((s) => s.inventory);
  const restParty = useGame((s) => s.restParty);
  const close = useGame((s) => s.closeCampfirePrompt);

  useEffect(() => {
    if (!campfirePromptId) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [campfirePromptId, close]);

  if (!campfirePromptId) return null;
  const prop = props.find((p) => p.id === campfirePromptId);
  if (!prop || prop.type !== 'campfire') return null;

  const rations = inventory.find((s) => s.itemId === 'rations')?.count ?? 0;

  return (
    <div className={`overlay-root ${phase}`} onClick={() => { playSfx('ui_click'); close(); }}>
      <div className="door-prompt interact-prompt" onClick={(e) => e.stopPropagation()}>
        <div className="door-prompt-art">
          <img src={PROPS.campfire.spritePath} alt="" />
        </div>
        <div className="door-prompt-body">
          <h2>Костёр</h2>
          <p className="door-prompt-text">
            Привал восстановит здоровье и ману партии. Игра будет сохранена. Отдых требует 1 паёк.
            Пока вы спите, монстры вернутся в эти залы.
            В запасе: {rations}.
          </p>
          <div className="door-prompt-buttons">
            <button
              className="door-btn primary"
              disabled={rations <= 0}
              onClick={() => {
                playSfx('ui_click');
                if (!restParty()) return;
                // Block BGM before the prompt unmounts, then close immediately.
                void runCampfireRestSound();
                close();
              }}
            >
              Отдохнуть (−1 паёк)
            </button>
            <button className="door-btn" onClick={() => { playSfx('ui_click'); close(); }}>
              Отойти
            </button>
          </div>
          {rations <= 0 && (
            <div className="door-prompt-hint">Нет пайка для привала</div>
          )}
        </div>
      </div>
    </div>
  );
}

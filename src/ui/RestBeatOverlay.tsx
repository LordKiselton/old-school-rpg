/**
 * Campfire rest vignette — large square camp art; player dismisses with «Далее».
 * Campfire BGM keeps playing until runCampfireRestSound hands off to dungeon.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { assetUrl } from '../engine/asset-url';
import { useGame } from '../engine/state';
import { playSfx } from '../engine/audio';
import { runCampfireRestSound } from '../engine/audio-flow';

const REST_CAMP_ART = '/ui/rest-camp.png';
const REST_TEXT = 'Партия отдыхает... Монстры вновь населили эти залы...';

const FADE_IN_MS = 280;
const FADE_OUT_MS = 320;

type Phase = 'in' | 'ready' | 'out';

export function RestBeatOverlay() {
  const active = useGame((s) => s.restBeatCampfireId);
  const restParty = useGame((s) => s.restParty);
  const clearRestBeat = useGame((s) => s.clearRestBeat);
  const [phase, setPhase] = useState<Phase>('in');
  const busy = useRef(false);
  const nextBtnRef = useRef<HTMLButtonElement>(null);
  const outTimer = useRef(0);

  const finish = useCallback(() => {
    if (busy.current || !useGame.getState().restBeatCampfireId) return;
    busy.current = true;
    window.clearTimeout(outTimer.current);
    setPhase('out');
    outTimer.current = window.setTimeout(() => {
      if (!restParty()) clearRestBeat();
      void runCampfireRestSound();
      busy.current = false;
    }, FADE_OUT_MS);
  }, [restParty, clearRestBeat]);

  useEffect(() => {
    if (!active) {
      window.clearTimeout(outTimer.current);
      busy.current = false;
      setPhase('in');
      return;
    }
    busy.current = false;
    setPhase('in');
    const readyId = window.setTimeout(() => {
      setPhase('ready');
      nextBtnRef.current?.focus({ preventScroll: true });
    }, FADE_IN_MS);
    return () => window.clearTimeout(readyId);
  }, [active]);

  useEffect(() => () => window.clearTimeout(outTimer.current), []);

  if (!active) return null;

  return (
    <div className={`rest-beat-root rest-beat--${phase}`}>
      <div className="rest-beat-panel">
        <div className="rest-beat-art">
          <img className="rest-beat-img" src={assetUrl(REST_CAMP_ART)} alt="" draggable={false} />
          <div className="rest-beat-vignette" aria-hidden />
        </div>
        <div className="rest-beat-foot">
          <p className="rest-beat-text">{REST_TEXT}</p>
          <button
            ref={nextBtnRef}
            type="button"
            className="settings-item rest-beat-next"
            onClick={() => {
              playSfx('ui_click');
              finish();
            }}
          >
            Далее
          </button>
        </div>
      </div>
    </div>
  );
}

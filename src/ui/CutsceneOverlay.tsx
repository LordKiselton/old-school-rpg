/**
 * Cutscene player — fullscreen cinematic panels with short fades between shots.
 * Caption sits on a bottom plate over the art; skip / counter match menu chrome.
 * On finish/skip: hold black, dismiss, then fade from darkness into the game.
 *
 * Caption chrome is OUTSIDE the fading stage so the plate never pops/jerks when
 * a cutscene opens (first paint used to flash idle → shot-in).
 */
import { useEffect, useRef, useState } from 'react';
import { useGame } from '../engine/state';
import { CUTSCENES } from '../data/cutscenes';
import { startTypewriterSfx, stopTypewriterSfx } from '../engine/audio';
import { assetUrl } from '../engine/asset-url';
import { useMenuFlow } from './menu-flow';

/** Slightly slower than before — long narrator lines need room to breathe. */
const TYPE_MS = 28;
const SHOT_FADE_MS = 260;
const CLOSE_FADE_MS = 380;

type Phase = 'idle' | 'shot-out' | 'shot-in' | 'closing';

export function CutsceneOverlay() {
  const id = useGame((s) => s.pendingCutscene);
  const dismiss = useGame((s) => s.dismissCutscene);
  const { holdBlack, fadeFromBlack } = useMenuFlow();
  const cutscene = id ? CUTSCENES[id] : null;

  const [shotIdx, setShotIdx] = useState(0);
  const [typed, setTyped] = useState(0);
  const [imgFailed, setImgFailed] = useState(false);
  /** Start in shot-in so the first paint never flashes full-opacity then snaps. */
  const [phase, setPhase] = useState<Phase>('shot-in');
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);
  const fadeTimer = useRef(0);
  const busy = useRef(false);

  const shot = cutscene?.shots[shotIdx] ?? null;
  const full = shot?.caption ?? '';
  const done = typed >= full.length;
  const total = cutscene?.shots.length ?? 0;

  useEffect(() => {
    setTyped(0);
    setImgFailed(false);
    if (!shot) return;
    if (full.length > 0) startTypewriterSfx();
    else stopTypewriterSfx();
    timer.current = setInterval(() => {
      setTyped((n) => {
        if (n >= full.length) {
          if (timer.current) clearInterval(timer.current);
          stopTypewriterSfx();
          return n;
        }
        return n + 1;
      });
    }, TYPE_MS);
    return () => {
      if (timer.current) clearInterval(timer.current);
      stopTypewriterSfx();
    };
  }, [shotIdx, full, shot]);

  useEffect(() => {
    if (done) stopTypewriterSfx();
  }, [done]);

  useEffect(() => {
    if (!id) return;
    setShotIdx(0);
    setTyped(0);
    setPhase('shot-in');
    busy.current = false;
    const t = window.setTimeout(() => setPhase('idle'), SHOT_FADE_MS);
    return () => window.clearTimeout(t);
  }, [id]);

  useEffect(() => () => window.clearTimeout(fadeTimer.current), []);

  if (!cutscene || !shot) return null;

  const closeToGame = () => {
    if (busy.current) return;
    busy.current = true;
    stopTypewriterSfx();
    setPhase('closing');
    fadeTimer.current = window.setTimeout(() => {
      holdBlack();
      fadeTimer.current = window.setTimeout(() => {
        const outro = id === 'demo-outro';
        dismiss();
        if (!outro) window.requestAnimationFrame(() => fadeFromBlack());
      }, 32);
    }, CLOSE_FADE_MS);
  };

  const advance = () => {
    if (busy.current || phase === 'closing' || phase === 'shot-out') return;
    if (!done) {
      setTyped(full.length);
      stopTypewriterSfx();
      return;
    }
    if (shotIdx >= cutscene.shots.length - 1) {
      closeToGame();
      return;
    }
    busy.current = true;
    setPhase('shot-out');
    fadeTimer.current = window.setTimeout(() => {
      setShotIdx((i) => i + 1);
      setPhase('shot-in');
      fadeTimer.current = window.setTimeout(() => {
        setPhase('idle');
        busy.current = false;
      }, SHOT_FADE_MS);
    }, SHOT_FADE_MS);
  };

  const skip = () => closeToGame();

  const stageClass =
    phase === 'shot-out' ? ' is-shot-out'
      : phase === 'shot-in' ? ' is-shot-in'
        : phase === 'closing' ? ' is-closing'
          : '';

  return (
    <div
      className={`cutscene-root${stageClass}${done ? ' is-ready' : ''}`}
      onClick={advance}
      role="presentation"
    >
      <div className="cutscene-stage">
        <div className="cutscene-frame">
          {!imgFailed ? (
            <img
              key={shotIdx}
              className="cutscene-img"
              src={assetUrl(shot.image)}
              alt=""
              onError={() => setImgFailed(true)}
            />
          ) : (
            <div key={shotIdx} className="cutscene-img cutscene-img-missing" />
          )}
          <div className="cutscene-vignette" aria-hidden />
        </div>
      </div>

      <div className="cutscene-caption">
        <div className="cutscene-caption-inner">
          <p className="cutscene-text">
            {full.slice(0, typed)}
            <span className={done ? 'cs-caret done' : 'cs-caret'}>▌</span>
          </p>
          <div className="cutscene-caption-foot">
            <span className="cutscene-counter">{shotIdx + 1} / {total}</span>
            <span className={`cutscene-advance${done ? ' is-on' : ''}`} aria-hidden>
              ▼
            </span>
          </div>
        </div>
      </div>

      <button
        type="button"
        className="cutscene-skip"
        onClick={(e) => { e.stopPropagation(); skip(); }}
      >
        Пропустить
      </button>

      <CutsceneEsc onEsc={skip} />
    </div>
  );
}

function CutsceneEsc({ onEsc }: { onEsc: () => void }) {
  useEffect(() => {
    const h = (e: KeyboardEvent) => { if (e.key === 'Escape') onEsc(); };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [onEsc]);
  return null;
}

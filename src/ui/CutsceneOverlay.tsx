/**
 * Cutscene player — fullscreen "comic panels" (image + typed caption) driven by
 * state.pendingCutscene. Ken Burns slow-zoom on each still, typewriter caption
 * (click completes, click again advances), Skip button + Esc to bail. On finish
 * or skip → dismissCutscene() reveals whatever scene is underneath (e.g. the
 * dungeon the intro dropped the party into).
 */
import { useEffect, useRef, useState } from 'react';
import { useGame } from '../engine/state';
import { CUTSCENES } from '../data/cutscenes';

const TYPE_MS = 22; // per-character typing cadence

export function CutsceneOverlay() {
  const id = useGame((s) => s.pendingCutscene);
  const dismiss = useGame((s) => s.dismissCutscene);
  const cutscene = id ? CUTSCENES[id] : null;

  const [shotIdx, setShotIdx] = useState(0);
  const [typed, setTyped] = useState(0); // chars revealed
  const [imgFailed, setImgFailed] = useState(false);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);

  const shot = cutscene?.shots[shotIdx] ?? null;
  const full = shot?.caption ?? '';
  const done = typed >= full.length;

  // Reset typewriter whenever the shot changes.
  useEffect(() => {
    setTyped(0);
    setImgFailed(false);
    if (!shot) return;
    timer.current = setInterval(() => {
      setTyped((n) => {
        if (n >= full.length) {
          if (timer.current) clearInterval(timer.current);
          return n;
        }
        return n + 1;
      });
    }, TYPE_MS);
    return () => { if (timer.current) clearInterval(timer.current); };
  }, [shotIdx, full, shot]);

  // Reset to the first shot each time a new cutscene starts.
  useEffect(() => { setShotIdx(0); }, [id]);

  if (!cutscene || !shot) return null;

  const advance = () => {
    if (!done) { setTyped(full.length); return; }      // 1st click: finish text
    if (shotIdx < cutscene.shots.length - 1) setShotIdx((i) => i + 1); // 2nd: next shot
    else dismiss();                                     // last shot → end
  };
  const skip = () => dismiss();

  return (
    <div className="cutscene-root" onClick={advance}>
      <div className="cutscene-frame">
        {!imgFailed ? (
          <img
            key={shotIdx}
            className="cutscene-img"
            src={shot.image}
            alt=""
            onError={() => setImgFailed(true)}
          />
        ) : (
          <div key={shotIdx} className="cutscene-img cutscene-img-missing" />
        )}
      </div>

      <div className="cutscene-caption">
        <p>{full.slice(0, typed)}<span className={done ? 'cs-caret done' : 'cs-caret'}>▌</span></p>
        <div className="cutscene-hint">
          {done
            ? (shotIdx < cutscene.shots.length - 1 ? 'клик — далее' : 'клик — начать')
            : 'клик — пропустить текст'}
        </div>
      </div>

      <button
        className="cutscene-skip"
        onClick={(e) => { e.stopPropagation(); skip(); }}
      >
        Пропустить ⏭
      </button>

      <CutsceneEsc onEsc={skip} />
    </div>
  );
}

/** Esc-to-skip, isolated so it doesn't re-bind on every typewriter tick. */
function CutsceneEsc({ onEsc }: { onEsc: () => void }) {
  useEffect(() => {
    const h = (e: KeyboardEvent) => { if (e.key === 'Escape') onEsc(); };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [onEsc]);
  return null;
}

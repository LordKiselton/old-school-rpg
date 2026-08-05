/**
 * Fixed-height skill-check strip for door/chest modals.
 * Idle: difficulty + empty result line. Play: d20 scrambles, then appends formula + outcome.
 */
import { useEffect, useRef, useState } from 'react';

export type CheckStripPlay = {
  d20: number;
  stat: number;
  total: number;
  ok: boolean;
  crit: boolean;
  fumble: boolean;
  outcome: string;
};

type Props = {
  dc: number;
  statLabel: string;
  play: CheckStripPlay | null;
  /** Fires once when the reveal (including append) finishes. */
  onDone?: () => void;
};

const SCRAMBLE_MS = 1100;
const APPEND_MS = 280;

export function CheckStrip({ dc, statLabel, play, onDone }: Props) {
  const [line, setLine] = useState('');
  const [tone, setTone] = useState<'idle' | 'rolling' | 'ok' | 'fail'>('idle');
  const gen = useRef(0);
  const onDoneRef = useRef(onDone);
  onDoneRef.current = onDone;

  useEffect(() => {
    if (!play) {
      gen.current += 1;
      setLine('');
      setTone('idle');
      return;
    }

    const my = ++gen.current;
    setTone('rolling');
    setLine(String(1 + Math.floor(Math.random() * 20)));

    const t0 = performance.now();
    let lastFlash = 0;
    let raf = 0;
    let appendTimer = 0;

    const startAppend = () => {
      if (gen.current !== my) return;
      setLine(String(play.d20));
      const full = play.crit
        ? `${play.d20} — крит! — ${play.outcome}`
        : play.fumble
          ? `${play.d20} — провал! — ${play.outcome}`
          : `${play.d20}+${play.stat}=${play.total} — ${play.outcome}`;

      const base = String(play.d20);
      const rest = full.slice(base.length);
      const steps = Math.max(1, rest.length);
      const stepMs = APPEND_MS / steps;
      let i = 0;
      appendTimer = window.setInterval(() => {
        if (gen.current !== my) {
          window.clearInterval(appendTimer);
          return;
        }
        i += 1;
        setLine(base + rest.slice(0, i));
        if (i >= steps) {
          window.clearInterval(appendTimer);
          appendTimer = 0;
          setTone(play.ok ? 'ok' : 'fail');
          onDoneRef.current?.();
        }
      }, stepMs);
    };

    const tick = (now: number) => {
      if (gen.current !== my) return;
      if (now - lastFlash > 70) {
        setLine(String(1 + Math.floor(Math.random() * 20)));
        lastFlash = now;
      }
      if (now - t0 >= SCRAMBLE_MS) startAppend();
      else raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(raf);
      if (appendTimer) window.clearInterval(appendTimer);
      gen.current += 1;
    };
  }, [play]);

  return (
    <div className={`check-strip ${tone}`}>
      <div className="check-strip-dc">
        Сложность <b>{dc}</b> · {statLabel}
      </div>
      <div className="check-strip-line" aria-live="polite">
        {line || '\u00a0'}
      </div>
    </div>
  );
}

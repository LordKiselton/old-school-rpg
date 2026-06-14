/**
 * Contained particle burst that rains down INSIDE a frame (item slot / hero
 * card): dots spawn along the top edge across the full width and fall to the
 * bottom, clipped to the frame (overflow: hidden) so nothing escapes.
 */
import { useMemo } from 'react';

export interface FxRect { left: number; top: number; width: number; height: number }

export function FrameFx({ rect, colors }: { rect: FxRect; colors: string[] }) {
  const dots = useMemo(
    () =>
      Array.from({ length: 30 }, () => ({
        left: Math.random() * 100,
        size: 2 + Math.random() * 3,
        delay: Math.random() * 450,
        dur: 650 + Math.random() * 320,
        color: colors[Math.floor(Math.random() * colors.length)],
      })),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );

  return (
    <div
      className="frame-fx"
      style={{ left: rect.left, top: rect.top, width: rect.width, height: rect.height }}
    >
      {dots.map((d, i) => (
        <span
          key={i}
          className="frame-fx-dot"
          style={{
            left: `${d.left}%`,
            width: d.size,
            height: d.size,
            background: d.color,
            animationDelay: `${d.delay}ms`,
            animationDuration: `${d.dur}ms`,
          }}
        />
      ))}
    </div>
  );
}

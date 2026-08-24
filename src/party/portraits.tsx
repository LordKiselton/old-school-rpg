import { useEffect, useState } from 'react';
import { CLASSES, type ClassId } from '../data/classes';
import type { Gender } from './character';
import { assetUrl } from '../engine/asset-url';

interface Props {
  classId: ClassId;
  gender: Gender;
  portraitId: number;
  size?: number;
}

/** Party HUD — keep in sync with `:root { --portrait-size }`. */
export const PORTRAIT_SIZE_PARTY = 96;

/** Character sheet only — ~2× party size; keep in sync with `--portrait-size-sheet`. */
export const PORTRAIT_SIZE_SHEET = 192;

export function Portrait({ classId, gender, portraitId, size = 80 }: Props) {
  const url = assetUrl(`/sprites/portraits/${classId}-${gender}-${portraitId}.png`);
  const [failed, setFailed] = useState(false);
  useEffect(() => setFailed(false), [url]);

  const cls = CLASSES[classId];
  const tone = gender === 'f' ? lighten(cls.color, 18) : darken(cls.color, 8);
  const variation = portraitId * 7;
  const bg = adjust(tone, variation - 14);

  const w = size;
  const h = Math.round(size * 1.2);

  return (
    <div
      className="portrait"
      style={{
        width: w,
        height: h,
        background: bg,
        boxShadow: `inset 0 0 0 2px ${darken(bg, 30)}`,
      }}
    >
      {failed ? (
        <>
          <div
            className="portrait-glyph"
            style={{ fontSize: Math.round(size * 0.55), color: darken(bg, 40) }}
          >
            {cls.glyph}
          </div>
          <div className="portrait-id">{portraitId + 1}</div>
        </>
      ) : (
        <img
          className="portrait-img"
          src={url}
          alt=""
          onError={() => setFailed(true)}
          draggable={false}
          style={{ width: '100%', height: '100%', objectFit: 'cover', objectPosition: 'center top', display: 'block' }}
        />
      )}
    </div>
  );
}

function adjust(hex: string, amount: number): string {
  const c = parseInt(hex.slice(1), 16);
  const r = clamp(((c >> 16) & 0xff) + amount);
  const g = clamp(((c >> 8) & 0xff) + amount);
  const b = clamp((c & 0xff) + amount);
  return '#' + ((r << 16) | (g << 8) | b).toString(16).padStart(6, '0');
}
function lighten(hex: string, amount: number) {
  return adjust(hex, amount);
}
function darken(hex: string, amount: number) {
  return adjust(hex, -amount);
}
function clamp(v: number) {
  return Math.max(0, Math.min(255, v));
}

/**
 * Main-menu / loading key-art: full-bleed storm plate + occasional lightning.
 */
import { useEffect, useState } from 'react';
import { assetUrl } from '../engine/asset-url';

const FLASH_MS = 720;
/** First strike soon after the menu appears; later strikes stay sparse. */
const FIRST_GAP_MS = 3000;
const GAP_MIN_MS = 7000;
const GAP_MAX_MS = 18000;

export function MenuKeyArt() {
  const [bgOk, setBgOk] = useState(true);
  const [flashing, setFlashing] = useState(false);

  useEffect(() => {
    if (!bgOk) return;
    if (typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      return;
    }

    let cancelled = false;
    let waitTimer = 0;
    let clearTimer = 0;
    let first = true;

    const schedule = () => {
      const delay = first
        ? FIRST_GAP_MS
        : GAP_MIN_MS + Math.random() * (GAP_MAX_MS - GAP_MIN_MS);
      first = false;
      waitTimer = window.setTimeout(() => {
        if (cancelled) return;
        setFlashing(true);
        clearTimer = window.setTimeout(() => {
          if (cancelled) return;
          setFlashing(false);
          schedule();
        }, FLASH_MS);
      }, delay);
    };

    schedule();
    return () => {
      cancelled = true;
      window.clearTimeout(waitTimer);
      window.clearTimeout(clearTimer);
    };
  }, [bgOk]);

  if (!bgOk) return null;

  return (
    <div
      className={`menu-bg-wrap${flashing ? ' menu-bg-wrap--flash' : ''}`}
      aria-hidden
    >
      <img
        className="menu-bg"
        src={assetUrl('/ui/menu-bg.png')}
        alt=""
        onError={() => setBgOk(false)}
      />
      <img
        className="menu-bg menu-bg--lightning"
        src={assetUrl('/ui/menu-bg-lightning.png')}
        alt=""
      />
      <div className="menu-lightning-bloom" />
    </div>
  );
}

import { useEffect, useState } from 'react';
import { App } from './App';
import { loadAllAssets } from './engine/assets';
import { preloadBootAudio, startBootMusic } from './engine/audio';
import { LoadingChrome } from './ui/LoadingChrome';
import { MenuKeyArt } from './ui/MenuKeyArt';

const BOOT_OUT_MS = 400;

/** Boot gate — preload audio + images before the main menu. */
export function BootApp() {
  const [ready, setReady] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [progress, setProgress] = useState(0);
  const [fadeIn, setFadeIn] = useState(false);

  useEffect(() => {
    const fadeTimer = window.setTimeout(() => setFadeIn(true), 32);
    return () => window.clearTimeout(fadeTimer);
  }, []);

  useEffect(() => {
    let audioFrac = 0;
    let imageFrac = 0;
    const bump = () => setProgress(Math.min(1, audioFrac * 0.55 + imageFrac * 0.45));

    void (async () => {
      try {
        await Promise.all([
          preloadBootAudio((f) => {
            audioFrac = f;
            bump();
          }),
          loadAllAssets((f) => {
            imageFrac = f;
            bump();
          }, 8000),
        ]);
      } catch (err) {
        console.warn('[boot]', err);
      }
      setProgress(1);
      setLeaving(true);
      window.setTimeout(() => {
        try {
          startBootMusic();
        } catch (err) {
          console.warn('[boot] music', err);
        }
        setReady(true);
      }, BOOT_OUT_MS);
    })();
  }, []);

  if (ready) return <App />;

  return (
    <div className="start-menu">
      <MenuKeyArt />
      <div className="menu-scrim" />
      <LoadingChrome progress={progress} leaving={leaving} />
      <div className={`boot-curtain${fadeIn ? ' boot-curtain--out' : ''}`} aria-hidden />
    </div>
  );
}

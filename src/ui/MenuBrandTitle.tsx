/** Game title / optional logo. Text first; logo only after a successful load. */
import { useEffect, useState } from 'react';
import { useSettings } from '../engine/settings';
import { gameTitle } from '../meta';
import type { Lang } from '../i18n';

function logoUrl(lang: Lang): string {
  return lang === 'en' ? '/ui/logo-en.png' : '/ui/logo-ru.png';
}

export function MenuBrandTitle() {
  const [logoOk, setLogoOk] = useState(false);
  const lang = useSettings((s) => s.lang);
  const title = gameTitle(lang);
  const src = logoUrl(lang);

  useEffect(() => {
    setLogoOk(false);
  }, [src]);

  return (
    <>
      {/* Probe off-layout — never show a broken-image icon. */}
      <img
        key={src}
        className="start-logo-probe"
        src={src}
        alt=""
        aria-hidden
        onLoad={() => setLogoOk(true)}
        onError={() => setLogoOk(false)}
      />
      {logoOk
        ? <img className="start-logo" src={src} alt={title} />
        : <h1 className="start-title">{title}</h1>}
    </>
  );
}

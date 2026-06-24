/**
 * Shared settings rows (language · fullscreen · screen-shake · dust · damage
 * numbers) — used by BOTH the main-menu settings panel and the in-game Esc
 * pause menu, so the two never drift apart. Renders a list of `.setting-row`
 * toggle buttons; the caller wraps them in its own panel/section.
 */
import { useState, useEffect } from 'react';
import { useSettings, type BoolSettings } from '../engine/settings';
import { useT, LANGS, LANG_LABEL } from '../i18n';

const TOGGLE_ROWS: { key: keyof BoolSettings; labelKey: string }[] = [
  { key: 'shake', labelKey: 'settings.shake' },
  { key: 'dust', labelKey: 'settings.dust' },
  { key: 'damageNumbers', labelKey: 'settings.damageNumbers' },
];

export function SettingsControls() {
  const settings = useSettings();
  const t = useT();
  const [isFullscreen, setIsFullscreen] = useState(false);

  useEffect(() => {
    const onChange = () => setIsFullscreen(!!document.fullscreenElement);
    document.addEventListener('fullscreenchange', onChange);
    onChange();
    return () => document.removeEventListener('fullscreenchange', onChange);
  }, []);

  const cycleLang = () => {
    const i = LANGS.indexOf(settings.lang);
    settings.setLang(LANGS[(i + 1) % LANGS.length]);
  };
  const toggleFullscreen = () => {
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    else document.documentElement.requestFullscreen().catch(() => {});
  };

  return (
    <>
      <button className="confirm setting-row" onClick={cycleLang}>
        <span>{t('settings.language')}</span>
        <span className="toggle on">{LANG_LABEL[settings.lang]}</span>
      </button>
      <button className="confirm setting-row" onClick={toggleFullscreen}>
        <span>{t('settings.fullscreen')}</span>
        <span className={`toggle ${isFullscreen ? 'on' : 'off'}`}>
          {isFullscreen ? t('common.on') : t('common.off')}
        </span>
      </button>
      {TOGGLE_ROWS.map((row) => (
        <button key={row.key} className="confirm setting-row" onClick={() => settings.toggle(row.key)}>
          <span>{t(row.labelKey)}</span>
          <span className={`toggle ${settings[row.key] ? 'on' : 'off'}`}>
            {settings[row.key] ? t('common.on') : t('common.off')}
          </span>
        </button>
      ))}
    </>
  );
}

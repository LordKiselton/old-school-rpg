import { useState, useEffect } from 'react';
import { useSettings, type BoolSettings } from '../engine/settings';
import { playSfx } from '../engine/audio';
import { useT, LANGS, LANG_LABEL } from '../i18n';
import {
  hasPlaytestLog,
  downloadPlaytestLog,
  clearPlaytestLog,
  isPlaytestTelemetryActive,
} from '../playtest';

const TOGGLE_ROWS: { key: keyof BoolSettings; labelKey: string }[] = [
  { key: 'music', labelKey: 'settings.music' },
  { key: 'shake', labelKey: 'settings.shake' },
  { key: 'dust', labelKey: 'settings.dust' },
  { key: 'damageNumbers', labelKey: 'settings.damageNumbers' },
];

export function SettingsControls() {
  const settings = useSettings();
  const t = useT();
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [playtestLog, setPlaytestLog] = useState(hasPlaytestLog());
  const telemetryOn = isPlaytestTelemetryActive();

  useEffect(() => {
    const onChange = () => setIsFullscreen(!!document.fullscreenElement);
    document.addEventListener('fullscreenchange', onChange);
    onChange();
    return () => document.removeEventListener('fullscreenchange', onChange);
  }, []);

  const cycleLang = () => {
    playSfx('ui_click');
    const i = LANGS.indexOf(settings.lang);
    settings.setLang(LANGS[(i + 1) % LANGS.length]);
  };
  const toggleFullscreen = () => {
    playSfx('ui_click');
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    else document.documentElement.requestFullscreen().catch(() => {});
  };

  const onExportPlaytest = () => {
    playSfx('ui_click');
    if (downloadPlaytestLog()) setPlaytestLog(hasPlaytestLog());
  };

  const onClearPlaytest = () => {
    playSfx('ui_click');
    clearPlaytestLog();
    setPlaytestLog(false);
  };

  return (
    <>
      <button type="button" className="settings-item" onClick={cycleLang}>
        <span>{t('settings.language')}</span>
        <span className="toggle on">{LANG_LABEL[settings.lang]}</span>
      </button>
      <button type="button" className="settings-item" onClick={toggleFullscreen}>
        <span>{t('settings.fullscreen')}</span>
        <span className={`toggle ${isFullscreen ? 'on' : 'off'}`}>
          {isFullscreen ? t('common.on') : t('common.off')}
        </span>
      </button>
      {TOGGLE_ROWS.map((row) => (
        <button
          key={row.key}
          type="button"
          className="settings-item"
          onClick={() => {
            playSfx('ui_click');
            settings.toggle(row.key);
          }}
        >
          <span>{t(row.labelKey)}</span>
          <span className={`toggle ${settings[row.key] ? 'on' : 'off'}`}>
            {settings[row.key] ? t('common.on') : t('common.off')}
          </span>
        </button>
      ))}
      {(playtestLog || telemetryOn) && (
        <button type="button" className="settings-item" onClick={onExportPlaytest} disabled={!playtestLog}>
          <span className="settings-item-stack">
            <span>{t('settings.playtestExport')}</span>
            <span className="settings-sub">{t('settings.playtestExport.sub')}</span>
          </span>
        </button>
      )}
      {playtestLog && (
        <button type="button" className="settings-item settings-item--test" onClick={onClearPlaytest}>
          {t('settings.playtestClear')}
        </button>
      )}
    </>
  );
}

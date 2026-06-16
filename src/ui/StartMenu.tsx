import { useState, useEffect } from 'react';
import { loadSave, consumeSaveNotice } from '../engine/save';
import { useGame } from '../engine/state';
import { buildMap } from '../world/maps';
import { buildReferenceParty } from '../data/reference-party';
import { STARTER_PARTY_ITEMS } from '../party/character';
import { useSettings, type BoolSettings } from '../engine/settings';
import { useT, LANGS, LANG_LABEL } from '../i18n';
import { MenuBackdrop } from './MenuBackdrop';

// TODO: pick the final name (see the options offered in chat) and swap here.
const GAME_TITLE = 'Аркана';

function formatSavedAt(ts: number): string {
  const d = new Date(ts);
  const pad = (n: number) => n.toString().padStart(2, '0');
  return `${pad(d.getDate())}.${pad(d.getMonth() + 1)} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

type Panel = 'main' | 'start' | 'settings';

const SETTING_ROWS: { key: keyof BoolSettings; labelKey: string }[] = [
  { key: 'shake', labelKey: 'settings.shake' },
  { key: 'dust', labelKey: 'settings.dust' },
  { key: 'damageNumbers', labelKey: 'settings.damageNumbers' },
];

export function StartMenu() {
  // Run once on mount: loadSave() may set a notice (e.g. an outdated save was
  // dropped), which consumeSaveNotice() then reads. Order is significant.
  const [save] = useState(() => loadSave());
  const [saveNotice] = useState(() => consumeSaveNotice());
  const [panel, setPanel] = useState<Panel>('main');
  const settings = useSettings();
  const t = useT();
  const cycleLang = () => {
    const i = LANGS.indexOf(settings.lang);
    settings.setLang(LANGS[(i + 1) % LANGS.length]);
  };
  const [isFullscreen, setIsFullscreen] = useState(false);

  useEffect(() => {
    const onChange = () => setIsFullscreen(!!document.fullscreenElement);
    document.addEventListener('fullscreenchange', onChange);
    onChange();
    return () => document.removeEventListener('fullscreenchange', onChange);
  }, []);

  const toggleFullscreen = () => {
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    else document.documentElement.requestFullscreen().catch(() => {});
  };

  const onRecommended = () => {
    const game = useGame.getState();
    game.init(buildMap('m1-dungeon'));
    game.setParty(buildReferenceParty());
    game.addItems(STARTER_PARTY_ITEMS.map((s) => ({ ...s })));
    game.setScene('dungeon');
    game.playCutscene('intro'); // intro plays over the freshly-loaded dungeon
  };
  const onCreate = () => useGame.getState().setScene('creation');
  const onLoad = () => {
    const ok = useGame.getState().loadFromSave();
    if (ok) useGame.getState().setScene('dungeon');
  };
  const onTestRoom = () => useGame.getState().initTestRoom(buildMap('test-room'));
  const onExit = () => {
    // Works in packaged (Tauri/Electron) builds; browsers usually block it.
    window.close();
  };

  return (
    <div className="start-menu">
      <MenuBackdrop />
      <div className="start-inner">
        <h1 className="start-title">{GAME_TITLE}</h1>

        {panel === 'main' && saveNotice === 'outdated' && (
          <div className="start-notice">{t('menu.saveOutdated')}</div>
        )}

        {panel === 'main' && (
          <div className="start-buttons">
            <button className="confirm" onClick={() => setPanel('start')}>{t('menu.startGame')}</button>
            <button className="confirm" onClick={onLoad} disabled={!save}>
              {t('menu.loadGame')}
              {save && <span className="start-meta">{t('menu.savedAt')} {formatSavedAt(save.savedAt)}</span>}
            </button>
            <button className="confirm test-room-btn" onClick={onTestRoom}>
              {t('menu.testRoom')}
              <span className="start-meta">{t('menu.testRoom.sub')}</span>
            </button>
            <button className="confirm" onClick={() => setPanel('settings')}>{t('menu.settings')}</button>
            <button className="confirm" onClick={onExit}>{t('menu.exit')}</button>
          </div>
        )}

        {panel === 'start' && (
          <div className="start-buttons">
            <button className="confirm" onClick={onRecommended}>
              {t('menu.recommended')}
              <span className="start-meta">{t('menu.recommended.sub')}</span>
            </button>
            <button className="confirm" onClick={onCreate}>
              {t('menu.createParty')}
              <span className="start-meta">{t('menu.createParty.sub')}</span>
            </button>
            <button className="confirm back-btn" onClick={() => setPanel('main')}>{t('menu.back')}</button>
          </div>
        )}

        {panel === 'settings' && (
          <div className="start-buttons settings-list">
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
            {SETTING_ROWS.map((row) => (
              <button
                key={row.key}
                className="confirm setting-row"
                onClick={() => settings.toggle(row.key)}
              >
                <span>{t(row.labelKey)}</span>
                <span className={`toggle ${settings[row.key] ? 'on' : 'off'}`}>
                  {settings[row.key] ? t('common.on') : t('common.off')}
                </span>
              </button>
            ))}
            <button className="confirm back-btn" onClick={() => setPanel('main')}>{t('menu.back')}</button>
          </div>
        )}
      </div>
    </div>
  );
}

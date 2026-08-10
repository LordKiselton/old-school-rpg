import { useState, useCallback } from 'react';
import { loadSave, consumeSaveNotice } from '../engine/save';
import { useGame } from '../engine/state';
import { playSfx } from '../engine/audio';
import { buildMap } from '../world/maps';
import { buildReferenceParty } from '../data/reference-party';
import { STARTER_PARTY_ITEMS } from '../party/character';
import { useT } from '../i18n';
import { SettingsControls } from './SettingsControls';
import { MENU_POP_MS } from './MenuSceneTransition';
import { useMenuFlow } from './menu-flow';
import { MenuBrandTitle } from './MenuBrandTitle';

const TAGLINES = [
  'Опять кто-то решил, что он герой.',
  'Бумаги говорят, башня пуста. Бумаги, как водится, врут.',
  'Четверо входят. Сколько выйдет — зависит от тебя.',
  'Не герои. Просто те, у кого кончились варианты получше.',
];

function formatSavedAt(ts: number): string {
  const d = new Date(ts);
  const pad = (n: number) => n.toString().padStart(2, '0');
  return `${pad(d.getDate())}.${pad(d.getMonth() + 1)} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

type Panel = 'main' | 'start' | 'settings' | 'tools';

/** Main-menu chrome only — key-art / frame live in the App menu shell. */
export function StartMenu() {
  const [save] = useState(() => loadSave());
  const [saveNotice] = useState(() => consumeSaveNotice());
  const [panel, setPanel] = useState<Panel>('main');
  const [panelPhase, setPanelPhase] = useState<'in' | 'out'>('in');
  const [tagline] = useState(() => TAGLINES[Math.floor(Math.random() * TAGLINES.length)]);
  const t = useT();
  const { enterGame } = useMenuFlow();

  const switchPanel = useCallback((next: Panel) => {
    playSfx('ui_click');
    setPanelPhase('out');
    window.setTimeout(() => {
      setPanel(next);
      setPanelPhase('in');
    }, MENU_POP_MS);
  }, []);

  const onRecommended = () => {
    playSfx('ui_click');
    enterGame(() => {
      const game = useGame.getState();
      game.init(buildMap('m1-entry'));
      game.setParty(buildReferenceParty());
      game.addItems(STARTER_PARTY_ITEMS.map((s) => ({ ...s })), { silent: true });
      game.setScene('dungeon');
      game.playCutscene('intro');
    });
  };
  const onCreate = () => {
    playSfx('ui_click');
    useGame.getState().setScene('creation');
  };
  const onLoad = () => {
    playSfx('ui_click');
    enterGame(() => {
      const ok = useGame.getState().loadFromSave();
      if (ok) useGame.getState().setScene('dungeon');
    });
  };
  const onTestRoom = () => {
    playSfx('ui_click');
    enterGame(() => {
      useGame.getState().initTestRoom(buildMap('test-room'));
    });
  };
  const onSpellLab = () => {
    playSfx('ui_click');
    enterGame(() => {
      useGame.getState().startSpellLab();
    });
  };
  const onEnemyLab = () => {
    playSfx('ui_click');
    enterGame(() => {
      useGame.getState().startEnemyLab();
    });
  };
  const onMapEditor = () => {
    playSfx('ui_click');
    useGame.getState().setScene('map-editor');
  };
  const onSoundTool = () => {
    playSfx('ui_click');
    useGame.getState().setScene('sound-tool');
  };
  const onExit = () => {
    playSfx('ui_click');
    window.close();
  };

  return (
    <div className="start-chrome">
      <div className="start-inner">
        <header className="start-brand">
          <MenuBrandTitle />
          <div className="start-tagline">{tagline}</div>
        </header>

        <div className="start-panel">
          <div className="start-notice-slot" aria-live="polite">
            {panel === 'main' && saveNotice === 'outdated' && (
              <div className="start-notice">{t('menu.saveOutdated')}</div>
            )}
          </div>

          <div className={`menu-panel-slot ui-pop-phase-${panelPhase}`}>
            <div className="menu-panel">
              <div className="menu-body">
                {panel === 'main' && (
                  <>
                    <button type="button" className="settings-item" onClick={() => switchPanel('start')}>
                      {t('menu.startGame')}
                    </button>
                    <button type="button" className="settings-item" onClick={onLoad} disabled={!save}>
                      <span className="settings-item-stack">
                        <span>{t('menu.loadGame')}</span>
                        {save && <span className="settings-sub">{t('menu.savedAt')} {formatSavedAt(save.savedAt)}</span>}
                      </span>
                    </button>
                    <button type="button" className="settings-item settings-item--test" onClick={() => switchPanel('tools')}>
                      <span className="settings-item-stack">
                        <span>{t('menu.tools')}</span>
                        <span className="settings-sub">{t('menu.tools.sub')}</span>
                      </span>
                    </button>
                    <button type="button" className="settings-item" onClick={() => switchPanel('settings')}>
                      {t('menu.settings')}
                    </button>
                    <button type="button" className="settings-item" onClick={onExit}>
                      {t('menu.exit')}
                    </button>
                  </>
                )}

                {panel === 'start' && (
                  <>
                    <button type="button" className="settings-item" onClick={onRecommended}>
                      <span className="settings-item-stack">
                        <span>{t('menu.recommended')}</span>
                        <span className="settings-sub">{t('menu.recommended.sub')}</span>
                      </span>
                    </button>
                    <button type="button" className="settings-item" onClick={onCreate}>
                      <span className="settings-item-stack">
                        <span>{t('menu.createParty')}</span>
                        <span className="settings-sub">{t('menu.createParty.sub')}</span>
                      </span>
                    </button>
                    <button type="button" className="settings-item settings-item--back" onClick={() => switchPanel('main')}>
                      ← {t('menu.back')}
                    </button>
                  </>
                )}

                {panel === 'tools' && (
                  <>
                    <button type="button" className="settings-item settings-item--test" onClick={onTestRoom}>
                      <span className="settings-item-stack">
                        <span>{t('menu.testRoom')}</span>
                        <span className="settings-sub">{t('menu.testRoom.sub')}</span>
                      </span>
                    </button>
                    <button type="button" className="settings-item settings-item--test" onClick={onSpellLab}>
                      <span className="settings-item-stack">
                        <span>{t('menu.spellLab')}</span>
                        <span className="settings-sub">{t('menu.spellLab.sub')}</span>
                      </span>
                    </button>
                    <button type="button" className="settings-item settings-item--test" onClick={onEnemyLab}>
                      <span className="settings-item-stack">
                        <span>{t('menu.enemyLab')}</span>
                        <span className="settings-sub">{t('menu.enemyLab.sub')}</span>
                      </span>
                    </button>
                    {import.meta.env.DEV && (
                      <button type="button" className="settings-item settings-item--test" onClick={onMapEditor}>
                        <span className="settings-item-stack">
                          <span>{t('menu.mapEditor')}</span>
                          <span className="settings-sub">{t('menu.mapEditor.sub')}</span>
                        </span>
                      </button>
                    )}
                    {import.meta.env.DEV && (
                      <button type="button" className="settings-item settings-item--test" onClick={onSoundTool}>
                        <span className="settings-item-stack">
                          <span>{t('menu.soundTool')}</span>
                          <span className="settings-sub">{t('menu.soundTool.sub')}</span>
                        </span>
                      </button>
                    )}
                    <button type="button" className="settings-item settings-item--back" onClick={() => switchPanel('main')}>
                      ← {t('menu.back')}
                    </button>
                  </>
                )}

                {panel === 'settings' && (
                  <>
                    <SettingsControls />
                    <button type="button" className="settings-item settings-item--back" onClick={() => switchPanel('main')}>
                      ← {t('menu.back')}
                    </button>
                  </>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
      <div className="start-version">v0.0.1</div>
    </div>
  );
}

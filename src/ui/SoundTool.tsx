/**
 * In-game sound tool (dev): bind inbox files to catalog slots and hot-reload
 * into the live audio bus via public/audio/manifest.json.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useGame } from '../engine/state';
import {
  applyAudioManifest,
  defaultSlotVolume,
  getMusicBinding,
  getSfxBinding,
  getSlotVolume,
  hasSlotVolumeOverride,
  playSlotPreview,
  playSfxSlot,
  reloadAudioManifest,
  setMusic,
  setSlotVolumeLive,
  stopAllSounds,
  SLOT_VOLUME_MAX,
  type MusicId,
} from '../engine/audio';
import { AUDIO_SLOTS, type AudioSlotDef } from '../data/audio-catalog';

type InboxFile = {
  name: string;
  size: number;
  mtimeMs: number;
  hash?: string;
  boundSlots?: string[];
};

type InboxFolder = {
  name: string;
};

type LibraryFile = {
  folder: 'sfx' | 'music';
  name: string;
  size: number;
  mtimeMs: number;
  hash?: string;
  url: string;
  boundSlots?: string[];
};

type FileSourceTab = 'inbox' | 'library' | 'orphans';

type ManifestPayload = {
  version?: number;
  sfx?: Record<string, string | string[]>;
  music?: Record<string, string>;
  volume?: Record<string, number>;
  sources?: Record<string, { inbox: string; hash: string }>;
};

type AuditReport = {
  unusedInCode: {
    id: string;
    label: string;
    group: string;
    kind: 'sfx' | 'music';
    planned?: boolean;
  }[];
  orphanCalls: {
    id: string;
    sites: { file: string; line: number; snippet: string }[];
  }[];
  patterns: { name: string; covers: string; active: boolean }[];
  scannedFiles: number;
};

function formatSize(n: number): string {
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / (1024 * 1024)).toFixed(2)} MB`;
}

function bindingPaths(entry: string | readonly string[] | undefined): string[] {
  if (!entry) return [];
  return typeof entry === 'string' ? [entry] : [...entry];
}

function slotStatus(slot: AudioSlotDef): 'ok' | 'missing' | 'planned' {
  const bound = slot.kind === 'music'
    ? getMusicBinding(slot.id as MusicId)
    : getSfxBinding(slot.id);
  const paths = bindingPaths(bound);
  // Planned slots can be bound for authoring, but gameplay may not call them yet.
  if (slot.planned && paths.length === 0) return 'planned';
  if (paths.length === 0) return 'missing';
  return 'ok';
}

function matchesQuery(text: string, query: string): boolean {
  if (!query) return true;
  return text.toLocaleLowerCase('ru').includes(query);
}

function libraryKey(f: { folder: string; name: string }): string {
  return `${f.folder}/${f.name}`;
}

function inboxDisplayName(relPath: string): string {
  const i = relPath.lastIndexOf('/');
  return i >= 0 ? relPath.slice(i + 1) : relPath;
}

function inboxAudioUrl(relPath: string): string {
  return `/audio/_inbox/${relPath.split('/').map(encodeURIComponent).join('/')}`;
}

function inboxPathSegments(relPath: string): string[] {
  if (!relPath) return [];
  return relPath.split('/').filter(Boolean);
}

export function SoundTool() {
  const setScene = useGame((s) => s.setScene);
  const [inbox, setInbox] = useState<InboxFile[]>([]);
  const [inboxFolders, setInboxFolders] = useState<InboxFolder[]>([]);
  const [inboxPath, setInboxPath] = useState('');
  const [library, setLibrary] = useState<LibraryFile[]>([]);
  const [fileTab, setFileTab] = useState<FileSourceTab>('inbox');
  const [selectedSlot, setSelectedSlot] = useState<string>(AUDIO_SLOTS[0]?.id ?? '');
  const [selectedInbox, setSelectedInbox] = useState<string | null>(null);
  const [selectedLibraryKey, setSelectedLibraryKey] = useState<string | null>(null);
  const [filter, setFilter] = useState<'all' | 'missing' | 'ok'>('all');
  const [slotQuery, setSlotQuery] = useState('');
  const [fileQuery, setFileQuery] = useState('');
  const [unboundOnly, setUnboundOnly] = useState(false);
  const [mode, setMode] = useState<'replace' | 'variant'>('replace');
  const [selectedBound, setSelectedBound] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState('Готово');
  const [tick, setTick] = useState(0);
  const [volDraft, setVolDraft] = useState(1);
  const [audit, setAudit] = useState<AuditReport | null>(null);
  const [auditBusy, setAuditBusy] = useState(false);
  const volSaveTimer = useRef<number | null>(null);
  const inboxPathRef = useRef(inboxPath);
  inboxPathRef.current = inboxPath;

  const slot = useMemo(
    () => AUDIO_SLOTS.find((s) => s.id === selectedSlot) ?? AUDIO_SLOTS[0]!,
    [selectedSlot],
  );

  // Sync slider when selection / manifest changes.
  useEffect(() => {
    setVolDraft(getSlotVolume(slot.id, slot.kind));
  }, [slot.id, slot.kind, tick]);

  const refresh = useCallback(async (opts?: { skipManifest?: boolean; inboxAt?: string }) => {
    const atPath = opts?.inboxAt ?? inboxPathRef.current;
    try {
      if (!opts?.skipManifest) await reloadAudioManifest();
      const inboxQs = new URLSearchParams();
      if (atPath) inboxQs.set('path', atPath);
      inboxQs.set('t', String(Date.now()));
      const [inboxRes, libRes] = await Promise.all([
        fetch(`/__sound-tool/inbox?${inboxQs}`, { cache: 'no-store' }),
        fetch(`/__sound-tool/library?t=${Date.now()}`, { cache: 'no-store' }),
      ]);
      const inboxCt = inboxRes.headers.get('content-type') ?? '';
      const libCt = libRes.headers.get('content-type') ?? '';
      if (!inboxRes.ok || !inboxCt.includes('application/json')
        || !libRes.ok || !libCt.includes('application/json')) {
        setStatus('API звуков недоступен — перезапусти Vite (npm run dev)');
        return;
      }
      const inboxData = (await inboxRes.json()) as {
        path?: string;
        folders?: InboxFolder[];
        files?: InboxFile[];
      };
      const libData = (await libRes.json()) as { files: LibraryFile[] };
      const inboxFiles = inboxData.files ?? [];
      const inboxDirs = inboxData.folders ?? [];
      const libFiles = libData.files ?? [];
      setInboxPath(inboxData.path ?? atPath);
      setInboxFolders(inboxDirs);
      setInbox(inboxFiles);
      setLibrary(libFiles);
      setSelectedInbox((prev) => {
        if (prev && inboxFiles.some((f) => f.name === prev)) return prev;
        return inboxFiles[0]?.name ?? null;
      });
      setSelectedLibraryKey((prev) => {
        if (prev && libFiles.some((f) => libraryKey(f) === prev)) return prev;
        return libFiles[0] ? libraryKey(libFiles[0]) : null;
      });
      const orphans = libFiles.filter((f) => !(f.boundSlots && f.boundSlots.length > 0)).length;
      const inboxLabel = atPath ? `${atPath}/` : '';
      setStatus(
        `Inbox ${inboxLabel}${inboxFiles.length}${inboxDirs.length ? ` · папок ${inboxDirs.length}` : ''} · в игре ${libFiles.length} · сироты ${orphans}`,
      );
      setTick((n) => n + 1);
    } catch {
      setStatus('Не удалось обновить список — перезапусти Vite');
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const inboxBreadcrumbs = useMemo(() => inboxPathSegments(inboxPath), [inboxPath]);

  const navigateInbox = useCallback((nextPath: string) => {
    setInboxPath(nextPath);
    setSelectedInbox(null);
    void refresh({ inboxAt: nextPath });
  }, [refresh]);

  const openInboxInExplorer = useCallback(async () => {
    if (busy) return;
    setBusy(true);
    setStatus('Открываю папку…');
    try {
      const res = await fetch('/__sound-tool/open-inbox', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ path: inboxPath }),
      });
      const data = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !data.ok) {
        setStatus(`Не удалось открыть: ${data.error ?? res.status}`);
        return;
      }
      setStatus(inboxPath ? `Открыта папка _inbox/${inboxPath}` : 'Открыта папка _inbox');
    } catch (err) {
      setStatus(err instanceof Error ? err.message : 'open failed');
    } finally {
      setBusy(false);
    }
  }, [busy, inboxPath]);

  const slotQ = slotQuery.trim().toLocaleLowerCase('ru');
  const fileQ = fileQuery.trim().toLocaleLowerCase('ru');

  const groups = useMemo(() => {
    const map = new Map<string, AudioSlotDef[]>();
    for (const s of AUDIO_SLOTS) {
      const st = slotStatus(s);
      if (filter === 'missing' && st === 'ok') continue;
      if (filter === 'ok' && st !== 'ok') continue;
      if (slotQ && !matchesQuery(`${s.label} ${s.id} ${s.group}`, slotQ)) continue;
      const list = map.get(s.group) ?? [];
      list.push(s);
      map.set(s.group, list);
    }
    return [...map.entries()];
    // eslint-disable-next-line react-hooks/exhaustive-deps -- tick forces re-eval after manifest reload
  }, [filter, tick, slotQ]);

  const filteredInbox = useMemo(() => {
    let list = inbox;
    if (unboundOnly) list = list.filter((f) => !(f.boundSlots && f.boundSlots.length > 0));
    if (fileQ) list = list.filter((f) => matchesQuery(f.name, fileQ));
    return list;
  }, [inbox, fileQ, unboundOnly]);

  const filteredInboxFolders = useMemo(() => {
    if (!fileQ) return inboxFolders;
    return inboxFolders.filter((d) => matchesQuery(d.name, fileQ));
  }, [inboxFolders, fileQ]);

  const filteredLibrary = useMemo(() => {
    let list = library;
    if (fileTab === 'orphans') {
      list = list.filter((f) => !(f.boundSlots && f.boundSlots.length > 0));
    } else if (unboundOnly) {
      list = list.filter((f) => !(f.boundSlots && f.boundSlots.length > 0));
    }
    if (fileQ) {
      list = list.filter((f) => matchesQuery(`${f.folder}/${f.name}`, fileQ));
    }
    return list;
  }, [library, fileQ, unboundOnly, fileTab]);

  const orphanCount = useMemo(
    () => library.filter((f) => !(f.boundSlots && f.boundSlots.length > 0)).length,
    [library],
  );

  const selectedLibrary = useMemo(
    () => library.find((f) => libraryKey(f) === selectedLibraryKey) ?? null,
    [library, selectedLibraryKey],
  );

  const boundPaths = bindingPaths(
    slot.kind === 'music' ? getMusicBinding(slot.id as MusicId) : getSfxBinding(slot.id),
  );
  const hasBinding = boundPaths.length > 0;
  const multiOk = slot.kind === 'sfx';
  const boundKey = boundPaths.join('\0');

  useEffect(() => {
    setSelectedBound((prev) => {
      if (prev && boundPaths.includes(prev)) return prev;
      return boundPaths[0] ?? null;
    });
    // Default to replace — user must explicitly pick «Добавить в слот» for variants.
    setMode('replace');
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only when slot or binding set changes
  }, [slot.id, boundKey, multiOk]);

  const canBind = fileTab === 'inbox' ? !!selectedInbox : !!selectedLibrary;

  const integrate = async (bindMode: 'replace' | 'variant' = mode) => {
    if (busy || !canBind) return;
    const useVariant = bindMode === 'variant' && multiOk;
    setBusy(true);
    setStatus(fileTab === 'inbox' ? 'Интеграция…' : 'Привязка…');
    try {
      const body = fileTab === 'inbox'
        ? {
          slotId: slot.id,
          kind: slot.kind,
          folder: slot.folder ?? (slot.kind === 'music' ? 'music' : 'sfx'),
          fileStem: slot.fileStem,
          inboxFile: selectedInbox,
          from: 'inbox' as const,
          mode: useVariant ? 'variant' as const : 'replace' as const,
        }
        : {
          slotId: slot.id,
          kind: slot.kind,
          folder: selectedLibrary!.folder,
          libraryFile: selectedLibrary!.name,
          from: 'library' as const,
          mode: useVariant ? 'variant' as const : 'replace' as const,
        };
      const res = await fetch('/__sound-tool/integrate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        error?: string;
        path?: string;
        converted?: boolean;
        format?: string;
        from?: string;
        manifest?: ManifestPayload;
      };
      if (!res.ok || !data.ok) {
        setStatus(`Ошибка: ${data.error ?? res.status}`);
        return;
      }
      if (data.manifest) applyAudioManifest(data.manifest);
      else await reloadAudioManifest();
      await refresh({ skipManifest: true });
      if (data.path) {
        setSelectedBound(data.path);
        playSlotPreview(data.path, slot.id, slot.kind);
      }
      if (slot.kind === 'music') setMusic(slot.id as MusicId);
      const fmt = data.format ? `.${data.format}` : '';
      const conv = data.converted ? ' · WAV→OGG' : '';
      const how = data.from === 'library' ? ' (rebind)' : '';
      const howMode = useVariant ? ' · +вариация' : ' · замена';
      setStatus(`Привязано ${slot.id} → ${data.path}${fmt ? ` (${fmt})` : ''}${conv}${how}${howMode}`);
    } catch (err) {
      setStatus(err instanceof Error ? err.message : 'integrate failed');
    } finally {
      setBusy(false);
    }
  };

  const unbind = async (path?: string | null) => {
    if (busy || !hasBinding) return;
    const only = path?.trim() || null;
    if (only && !boundPaths.includes(only)) return;
    setBusy(true);
    setStatus(only ? 'Удаление из слота…' : 'Отвязка…');
    try {
      const res = await fetch('/__sound-tool/unbind', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          slotId: slot.id,
          kind: slot.kind,
          ...(only ? { path: only } : {}),
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        error?: string;
        manifest?: ManifestPayload;
      };
      if (!res.ok || !data.ok) {
        setStatus(`Ошибка: ${data.error ?? res.status}`);
        return;
      }
      if (data.manifest) applyAudioManifest(data.manifest);
      else await reloadAudioManifest();
      await refresh({ skipManifest: true });
      setStatus(only ? `Убрано из ${slot.id}: ${only}` : `Отвязано всё: ${slot.id}`);
    } catch (err) {
      setStatus(err instanceof Error ? err.message : 'unbind failed');
    } finally {
      setBusy(false);
    }
  };

  const persistVolume = useCallback(async (slotId: string, value: number | null) => {
    try {
      const res = await fetch('/__sound-tool/volume', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ slotId, volume: value }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        error?: string;
        volume?: number | null;
        manifest?: ManifestPayload;
      };
      if (!res.ok || !data.ok) {
        setStatus(`Громкость: ${data.error ?? res.status}`);
        return;
      }
      if (data.manifest) applyAudioManifest(data.manifest);
      else await reloadAudioManifest();
      setTick((n) => n + 1);
      const pct = Math.round((data.volume ?? defaultSlotVolume(slotId, slot.kind)) * 100);
      setStatus(
        data.volume === null || data.volume === undefined
          ? `Громкость ${slotId}: сброс`
          : `Громкость ${slotId}: ${pct}%`,
      );
    } catch (err) {
      setStatus(err instanceof Error ? err.message : 'volume failed');
    }
  }, [slot.kind]);

  const onVolumeInput = (raw: number) => {
    const v = Math.max(0, Math.min(SLOT_VOLUME_MAX, raw));
    setVolDraft(v);
    setSlotVolumeLive(slot.id, v);
    if (volSaveTimer.current !== null) window.clearTimeout(volSaveTimer.current);
    volSaveTimer.current = window.setTimeout(() => {
      volSaveTimer.current = null;
      void persistVolume(slot.id, v);
    }, 280);
  };

  const resetVolume = () => {
    if (volSaveTimer.current !== null) {
      window.clearTimeout(volSaveTimer.current);
      volSaveTimer.current = null;
    }
    const def = defaultSlotVolume(slot.id, slot.kind);
    setVolDraft(def);
    setSlotVolumeLive(slot.id, null);
    void persistVolume(slot.id, null);
  };

  useEffect(() => () => {
    if (volSaveTimer.current !== null) window.clearTimeout(volSaveTimer.current);
  }, []);

  const runAudit = async () => {
    setAuditBusy(true);
    setStatus('Аудит кода…');
    try {
      const res = await fetch('/__sound-tool/audit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          slots: AUDIO_SLOTS.map((s) => ({
            id: s.id,
            kind: s.kind,
            label: s.label,
            group: s.group,
            planned: s.planned,
          })),
        }),
      });
      const ct = res.headers.get('content-type') ?? '';
      if (!res.ok || !ct.includes('application/json')) {
        setStatus('Аудит недоступен — перезапусти Vite');
        return;
      }
      const data = (await res.json()) as { ok?: boolean; error?: string; report?: AuditReport };
      if (!data.ok || !data.report) {
        setStatus(`Аудит: ${data.error ?? 'ошибка'}`);
        return;
      }
      setAudit(data.report);
      setStatus(
        `Аудит: ${data.report.unusedInCode.length} без вызова · ${data.report.orphanCalls.length} без слота · ${data.report.scannedFiles} файлов`,
      );
    } catch (err) {
      setStatus(err instanceof Error ? err.message : 'audit failed');
    } finally {
      setAuditBusy(false);
    }
  };

  const back = () => {
    stopAllSounds();
    setScene('start');
  };

  const volPct = Math.round(volDraft * 100);
  const volMaxPct = Math.round(SLOT_VOLUME_MAX * 100);
  const volOverridden = hasSlotVolumeOverride(slot.id);

  return (
    <div className="sound-tool">
      <header className="sound-tool-top">
        <div className="sound-tool-brand">
          <strong>Звук</strong>
          <span>слоты · библиотека · интеграция</span>
        </div>
        <div className="sound-tool-filters">
          <button type="button" className={filter === 'all' ? 'is-on' : ''} onClick={() => setFilter('all')}>Все</button>
          <button type="button" className={filter === 'missing' ? 'is-on' : ''} onClick={() => setFilter('missing')}>Пустые</button>
          <button type="button" className={filter === 'ok' ? 'is-on' : ''} onClick={() => setFilter('ok')}>С файлом</button>
        </div>
        <label className="sound-tool-search">
          <span className="sound-tool-search-label">Слоты</span>
          <input
            type="search"
            value={slotQuery}
            onChange={(e) => setSlotQuery(e.target.value)}
            placeholder="поиск слота…"
            autoComplete="off"
          />
        </label>
        <div className="sound-tool-actions">
          <button type="button" className="sound-tool-btn" onClick={() => void refresh()} disabled={busy}>Обновить</button>
          <button
            type="button"
            className="sound-tool-btn"
            disabled={auditBusy}
            onClick={() => void runAudit()}
          >
            Аудит кода
          </button>
          <button
            type="button"
            className="sound-tool-btn"
            onClick={() => {
              stopAllSounds();
              setStatus('Остановлено');
            }}
          >
            ■ Стоп
          </button>
          <button type="button" className="sound-tool-btn sound-tool-btn--ghost" onClick={back}>В меню</button>
        </div>
      </header>

      <div className="sound-tool-body">
        <aside className="sound-tool-slots">
          {groups.length === 0 ? (
            <p className="sound-tool-empty is-muted">Нет слотов по запросу</p>
          ) : (
            groups.map(([group, slots]) => (
              <div key={group} className="sound-tool-group">
                <div className="sound-tool-group-title">{group}</div>
                {slots.map((s) => {
                  const st = slotStatus(s);
                  return (
                    <button
                      key={s.id}
                      type="button"
                      className={`sound-tool-slot${selectedSlot === s.id ? ' is-selected' : ''}`}
                      onClick={() => setSelectedSlot(s.id)}
                    >
                      <span className={`sound-tool-dot sound-tool-dot--${st}`} />
                      <span className="sound-tool-slot-label">{s.label}</span>
                      <span className="sound-tool-slot-id">{s.id}</span>
                    </button>
                  );
                })}
              </div>
            ))
          )}
        </aside>

        <main className="sound-tool-main">
          <section className="sound-tool-card">
            <h2>{slot.label}</h2>
            <p className="sound-tool-meta">
              <code>{slot.id}</code>
              {' · '}
              {slot.kind}
              {multiOk ? ' · можно несколько' : ' · один трек'}
              {slot.variants ? ' · random в игре' : ''}
              {slot.planned ? ' · ещё не в геймплее' : ''}
            </p>

            {!hasBinding ? (
              <p className="sound-tool-paths">
                <span className="is-muted">Файл не привязан</span>
              </p>
            ) : (
              <div className="sound-tool-bound">
                <div className="sound-tool-bound-head">
                  <span>
                    В слоте
                    <span className="is-muted"> · {boundPaths.length}</span>
                  </span>
                  {boundPaths.length > 1 ? (
                    <span className="sound-tool-vol-badge">random в игре</span>
                  ) : null}
                </div>
                {boundPaths.length > 1 ? (
                  <p className="sound-tool-hint sound-tool-hint--tight">
                    В слоте несколько файлов — игра выбирает случайно. Чтобы остался только новый звук, нажми
                    {' '}
                    <strong>Заменить слот</strong>
                    , не «Добавить».
                  </p>
                ) : null}
                <ul className="sound-tool-bound-list" role="listbox" aria-label="Файлы слота">
                  {boundPaths.map((p, i) => {
                    const name = p.split('/').pop() ?? p;
                    const selected = selectedBound === p;
                    return (
                      <li key={p}>
                        <button
                          type="button"
                          role="option"
                          aria-selected={selected}
                          className={`sound-tool-bound-item${selected ? ' is-selected' : ''}`}
                          onClick={() => setSelectedBound(p)}
                          onDoubleClick={() => playSlotPreview(p, slot.id, slot.kind)}
                          title={p}
                        >
                          <span className="sound-tool-bound-idx">{i + 1}</span>
                          <span className="sound-tool-bound-name">{name}</span>
                          <span className="sound-tool-bound-path is-muted">{p}</span>
                        </button>
                        <button
                          type="button"
                          className="sound-tool-bound-preview"
                          title="Превью"
                          aria-label={`Превью ${name}`}
                          onClick={() => {
                            setSelectedBound(p);
                            playSlotPreview(p, slot.id, slot.kind);
                          }}
                        >
                          ▶
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </div>
            )}

            <div className="sound-tool-row">
              <button
                type="button"
                className="sound-tool-btn sound-tool-btn--primary"
                disabled={!selectedBound && !hasBinding}
                onClick={() => {
                  if (selectedBound) {
                    playSlotPreview(selectedBound, slot.id, slot.kind);
                    return;
                  }
                  if (slot.kind === 'music') setMusic(slot.id as MusicId);
                  else if (!playSfxSlot(slot.id)) setStatus('Нет файла для превью');
                }}
              >
                ▶ {selectedBound && boundPaths.length > 1 ? 'Выбранный' : 'Слушать'}
              </button>
              <button
                type="button"
                className="sound-tool-btn"
                onClick={() => {
                  stopAllSounds();
                  setStatus('Остановлено');
                }}
              >
                ■ Стоп
              </button>
              <button
                type="button"
                className="sound-tool-btn sound-tool-btn--danger"
                disabled={!selectedBound || busy}
                title="Убрать выбранный файл из слота (файл на диске остаётся)"
                onClick={() => void unbind(selectedBound)}
              >
                Убрать выбранный
              </button>
              <button
                type="button"
                className="sound-tool-btn sound-tool-btn--ghost"
                disabled={!hasBinding || busy}
                onClick={() => void unbind()}
              >
                Отвязать всё
              </button>
            </div>
            <div className="sound-tool-volume">
              <label className="sound-tool-volume-label" htmlFor="sound-tool-vol">
                Громкость
                <strong>{volPct}%</strong>
                {slot.kind === 'music' ? <span className="is-muted">× мастер</span> : null}
                {volPct > 100 ? <span className="sound-tool-vol-badge">boost</span> : null}
                {volOverridden ? <span className="sound-tool-vol-badge">своё</span> : null}
              </label>
              <input
                id="sound-tool-vol"
                type="range"
                min={0}
                max={volMaxPct}
                step={1}
                value={Math.min(volMaxPct, volPct)}
                disabled={busy}
                onChange={(e) => onVolumeInput(Number(e.target.value) / 100)}
              />
              <button
                type="button"
                className="sound-tool-btn sound-tool-btn--ghost"
                disabled={busy || !volOverridden}
                onClick={resetVolume}
              >
                Сброс
              </button>
            </div>
            {volPct > 100 ? (
              <p className="sound-tool-hint sound-tool-hint--tight">
                Выше 100% — цифровой boost. Тихие файлы ок; уже громкие могут исказиться (клиппинг).
              </p>
            ) : null}
          </section>

          <section className="sound-tool-card">
            <h2>Файлы</h2>
            <div className="sound-tool-file-tabs" role="tablist" aria-label="Источник файлов">
              <button
                type="button"
                role="tab"
                aria-selected={fileTab === 'inbox'}
                className={fileTab === 'inbox' ? 'is-on' : ''}
                onClick={() => setFileTab('inbox')}
              >
                Inbox
                <span className="is-muted"> · {inbox.length}</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={fileTab === 'library'}
                className={fileTab === 'library' ? 'is-on' : ''}
                onClick={() => setFileTab('library')}
              >
                В игре
                <span className="is-muted"> · {library.length}</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={fileTab === 'orphans'}
                className={fileTab === 'orphans' ? 'is-on' : ''}
                onClick={() => setFileTab('orphans')}
              >
                Сироты
                <span className="is-muted"> · {orphanCount}</span>
              </button>
            </div>
            <p className="sound-tool-hint">
              {fileTab === 'inbox'
                ? (
                  <>
                    Кидай файлы в <code>public/audio/_inbox/</code> (можно в подпапки), жми «Обновить»,
                    выбери слот и «Интегрировать». Файлы остаются в inbox после привязки.
                  </>
                )
                : fileTab === 'library'
                ? (
                  <>
                    Все файлы в <code>sfx/</code> и <code>music/</code>. «Привязать» только
                    обновляет manifest — без копирования.
                  </>
                )
                : (
                  <>
                    Файлы на диске без слота в manifest. Привяжи к слоту или удали вручную.
                  </>
                )}
            </p>
            <label className="sound-tool-search sound-tool-search--block">
              <span className="sound-tool-search-label">Файлы</span>
              <input
                type="search"
                value={fileQuery}
                onChange={(e) => setFileQuery(e.target.value)}
                placeholder="поиск файла…"
                autoComplete="off"
              />
            </label>
            {fileTab !== 'orphans' ? (
              <label className="sound-tool-check sound-tool-check--inbox">
                <input
                  type="checkbox"
                  checked={unboundOnly}
                  onChange={(e) => setUnboundOnly(e.target.checked)}
                />
                Только ещё не привязанные
              </label>
            ) : null}

            {fileTab === 'inbox' ? (
              <>
                <div className="sound-tool-inbox-toolbar">
                  <nav className="sound-tool-inbox-crumb" aria-label="Папка inbox">
                    <button
                      type="button"
                      className={inboxPath ? '' : 'is-here'}
                      onClick={() => navigateInbox('')}
                    >
                      Inbox
                    </button>
                    {inboxBreadcrumbs.map((seg, i) => {
                      const path = inboxBreadcrumbs.slice(0, i + 1).join('/');
                      const isHere = i === inboxBreadcrumbs.length - 1;
                      return (
                        <span key={path} className="sound-tool-inbox-crumb-sep">
                          /
                          <button
                            type="button"
                            className={isHere ? 'is-here' : ''}
                            onClick={() => navigateInbox(path)}
                          >
                            {seg}
                          </button>
                        </span>
                      );
                    })}
                  </nav>
                  <button
                    type="button"
                    className="sound-tool-btn sound-tool-btn--ghost"
                    disabled={busy}
                    onClick={() => void openInboxInExplorer()}
                  >
                    📂 Открыть в проводнике
                  </button>
                </div>
                {inbox.length === 0 && inboxFolders.length === 0 ? (
                  <p className="is-muted">Папка пуста</p>
                ) : filteredInbox.length === 0 && filteredInboxFolders.length === 0 ? (
                  <p className="is-muted">Нет файлов по запросу</p>
                ) : (
                  <ul className="sound-tool-inbox">
                    {inboxPath ? (
                      <li>
                        <button
                          type="button"
                          className="sound-tool-inbox-folder"
                          onClick={() => {
                            const parts = inboxPathSegments(inboxPath);
                            parts.pop();
                            navigateInbox(parts.join('/'));
                          }}
                        >
                          <span className="sound-tool-inbox-main">
                            <span>..</span>
                            <span className="is-muted">на уровень выше</span>
                          </span>
                        </button>
                      </li>
                    ) : null}
                    {filteredInboxFolders.map((d) => {
                      const nextPath = inboxPath ? `${inboxPath}/${d.name}` : d.name;
                      return (
                        <li key={`dir:${nextPath}`}>
                          <button
                            type="button"
                            className="sound-tool-inbox-folder"
                            onClick={() => navigateInbox(nextPath)}
                          >
                            <span className="sound-tool-inbox-main">
                              <span>📁 {d.name}</span>
                            </span>
                          </button>
                        </li>
                      );
                    })}
                    {filteredInbox.map((f) => {
                      const bound = f.boundSlots && f.boundSlots.length > 0;
                      const forSlot = bound && f.boundSlots!.includes(slot.id);
                      const label = inboxDisplayName(f.name);
                      return (
                        <li key={f.name}>
                          <button
                            type="button"
                            className={`${selectedInbox === f.name ? 'is-selected' : ''}${bound ? ' is-bound' : ''}${forSlot ? ' is-slot-match' : ''}`}
                            title={bound ? `Привязан: ${f.boundSlots!.join(', ')}` : f.name}
                            onClick={() => setSelectedInbox(f.name)}
                          >
                            <span className="sound-tool-inbox-main">
                              <span>{label}</span>
                              {bound ? (
                                <span className="sound-tool-bound-badge">
                                  в игре
                                  {f.boundSlots!.length > 1 ? ` ×${f.boundSlots!.length}` : ''}
                                </span>
                              ) : null}
                              {forSlot ? (
                                <span className="sound-tool-bound-badge sound-tool-bound-badge--slot">этот слот</span>
                              ) : null}
                            </span>
                            <span className="is-muted">{formatSize(f.size)}</span>
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </>
            ) : filteredLibrary.length === 0 ? (
              <p className="is-muted">
                {library.length === 0 ? 'Библиотека пуста' : 'Нет файлов по запросу'}
              </p>
            ) : (
              <ul className="sound-tool-inbox">
                {filteredLibrary.map((f) => {
                  const key = libraryKey(f);
                  const bound = f.boundSlots && f.boundSlots.length > 0;
                  const forSlot = bound && f.boundSlots!.includes(slot.id);
                  return (
                    <li key={key}>
                      <button
                        type="button"
                        className={`${selectedLibraryKey === key ? 'is-selected' : ''}${bound ? ' is-bound' : ''}${forSlot ? ' is-slot-match' : ''}`}
                        title={bound ? `Привязан: ${f.boundSlots!.join(', ')}` : undefined}
                        onClick={() => setSelectedLibraryKey(key)}
                      >
                        <span className="sound-tool-inbox-main">
                          <span>
                            <span className="sound-tool-folder-tag">{f.folder}</span>
                            {' '}
                            {f.name}
                          </span>
                          {bound ? (
                            <span className="sound-tool-bound-badge">
                              {f.boundSlots!.length === 1
                                ? f.boundSlots![0]
                                : `слоты ×${f.boundSlots!.length}`}
                            </span>
                          ) : (
                            <span className="sound-tool-bound-badge sound-tool-bound-badge--orphan">сирота</span>
                          )}
                          {forSlot ? (
                            <span className="sound-tool-bound-badge sound-tool-bound-badge--slot">этот слот</span>
                          ) : null}
                        </span>
                        <span className="is-muted">{formatSize(f.size)}</span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}

            <p className="sound-tool-hint sound-tool-hint--tight">
              {fileTab === 'inbox'
                ? 'WAV при интеграции конвертируется в OGG (ffmpeg). Метка «в игре» — совпадение по хэшу или имени.'
                : '«Привязать» не копирует файл — только пишет путь в manifest.json.'}
            </p>
            <div className="sound-tool-row">
              <button
                type="button"
                className="sound-tool-btn"
                disabled={fileTab === 'inbox' ? !selectedInbox : !selectedLibrary}
                onClick={() => {
                  if (fileTab === 'inbox') {
                    if (selectedInbox) {
                      playSlotPreview(inboxAudioUrl(selectedInbox), slot.id, slot.kind);
                    }
                  } else if (selectedLibrary) {
                    playSlotPreview(selectedLibrary.url, slot.id, slot.kind);
                  }
                }}
              >
                ▶ Превью
              </button>
              <button
                type="button"
                className="sound-tool-btn"
                onClick={() => {
                  stopAllSounds();
                  setStatus('Остановлено');
                }}
              >
                ■ Стоп
              </button>
            </div>
            {multiOk ? (
              <div className="sound-tool-bind-modes" role="group" aria-label="Режим привязки">
                <button
                  type="button"
                  className={mode === 'replace' ? 'is-on' : ''}
                  disabled={!canBind || busy}
                  onClick={() => {
                    setMode('replace');
                    void integrate('replace');
                  }}
                >
                  {fileTab === 'inbox' ? 'Заменить слот' : 'Заменить слот'}
                </button>
                <button
                  type="button"
                  className={mode === 'variant' ? 'is-on' : ''}
                  disabled={!canBind || busy}
                  onClick={() => {
                    setMode('variant');
                    void integrate('variant');
                  }}
                >
                  Добавить в слот
                </button>
              </div>
            ) : (
              <div className="sound-tool-row">
                <button
                  type="button"
                  className="sound-tool-btn sound-tool-btn--accent"
                  disabled={!canBind || busy}
                  onClick={() => void integrate('replace')}
                >
                  {fileTab === 'inbox'
                    ? `Интегрировать в «${slot.label}»`
                    : `Привязать к «${slot.label}»`}
                </button>
              </div>
            )}
            {multiOk ? (
              <p className="sound-tool-hint sound-tool-hint--tight">
                <strong>Заменить</strong> — один файл вместо всех.
                {' '}
                <strong>Добавить</strong> — ещё одна вариация (random при проигрывании).
              </p>
            ) : null}
          </section>

          <section className="sound-tool-card">
            <h2>Аудит кода</h2>
            <p className="sound-tool-hint">
              Сверяет каталог слотов с вызовами <code>playSfx</code> / <code>setMusic</code> /
              <code>playMonster*Sfx</code> / <code>playSpellSfx</code> в <code>src/</code>.
            </p>
            <div className="sound-tool-row">
              <button
                type="button"
                className="sound-tool-btn"
                disabled={auditBusy}
                onClick={() => void runAudit()}
              >
                {auditBusy ? 'Сканирую…' : audit ? 'Пересканировать' : 'Сканировать'}
              </button>
            </div>
            {audit ? (
              <div className="sound-tool-audit">
                <div className="sound-tool-audit-col">
                  <h3>
                    Слот есть, в коде не вызывается
                    <span className="is-muted"> · {audit.unusedInCode.length}</span>
                  </h3>
                  {audit.unusedInCode.length === 0 ? (
                    <p className="is-muted">Все слоты покрыты вызовами или monster-хелперами.</p>
                  ) : (
                    <ul className="sound-tool-audit-list">
                      {audit.unusedInCode.map((row) => (
                        <li key={row.id}>
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedSlot(row.id);
                              setSlotQuery('');
                              setFilter('all');
                            }}
                          >
                            <span className="sound-tool-audit-label">
                              {row.label}
                              {row.planned ? <span className="sound-tool-bound-badge">planned</span> : null}
                            </span>
                            <span className="is-muted">{row.id}</span>
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
                <div className="sound-tool-audit-col">
                  <h3>
                    Играет в коде, слота нет
                    <span className="is-muted"> · {audit.orphanCalls.length}</span>
                  </h3>
                  {audit.orphanCalls.length === 0 ? (
                    <p className="is-muted">Лишних id не найдено.</p>
                  ) : (
                    <ul className="sound-tool-audit-list">
                      {audit.orphanCalls.map((row) => (
                        <li key={row.id}>
                          <div className="sound-tool-audit-orphan">
                            <code>{row.id}</code>
                            <ul>
                              {row.sites.map((s) => (
                                <li key={`${s.file}:${s.line}`} className="is-muted">
                                  {s.file}:{s.line}
                                  {' — '}
                                  {s.snippet}
                                </li>
                              ))}
                            </ul>
                          </div>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
                <p className="sound-tool-hint sound-tool-hint--tight">
                  Паттерны:
                  {' '}
                  {audit.patterns.map((p) => (
                    <span key={p.name} className={p.active ? 'sound-tool-pat-on' : 'is-muted'}>
                      {p.name}→{p.covers}
                      {' '}
                    </span>
                  ))}
                </p>
              </div>
            ) : null}
          </section>

          <p className="sound-tool-status" aria-live="polite">{status}</p>
        </main>
      </div>
    </div>
  );
}

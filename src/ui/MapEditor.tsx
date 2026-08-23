import { useCallback, useEffect, useMemo, useRef, useState, type MouseEvent } from 'react';
import { useGame, type Facing } from '../engine/state';
import { playSfx } from '../engine/audio';
import { loadMap } from '../world/map';
import {
  setDoorLinkOverrides,
  setLeverLinkOverrides,
  setMapTextOverride,
  type MapId,
} from '../world/maps';
import {
  CATEGORY_LABELS,
  GLYPH_BY_CHAR,
  GLYPHS,
  type EditorCategory,
  type GlyphDef,
} from '../editor/glyphs';
import { describeCell } from '../editor/cell-inspect';
import { inferExitFacing, isValidExitCell } from '../editor/door-exit';
import { MapEditorCellPreview } from './MapEditorCellPreview';
import { useMenuFlow } from './menu-flow';
import {
  ensureRect,
  findCells,
  floodFill,
  getCell,
  joinLines,
  MAP_SIZE_PRESETS,
  paintBrush,
  paintRect,
  resizeMap,
  splitLines,
  validateMap,
  countMapObjects,
  type MapIssue,
  type MapSizePreset,
} from '../editor/map-grid';
import { computeMapWalkStats } from '../editor/map-stats';
import { isM2MapId, mapIdToV2 } from '../editor/map-duplicate';
import {
  emptyMeta,
  FACING_LABELS,
  metaToDoorOverrides,
  metaToLeverOverrides,
  parseMeta,
  pruneMeta,
  type MapMetaFile,
} from '../editor/map-meta';
import {
  copyAllFromMap,
  copyAt,
  clearCellAt,
  clearFloodAt,
  clearRectAt,
  extractAt,
  canPlaceAt,
  heldFromStashed,
  isStashable,
  makeStashedObject,
  parseStash,
  placeHeld,
  type HeldObject,
  type ObjectStashFile,
  type StashedObject,
} from '../editor/object-pool';

type EditorMode = 'select' | 'move' | 'delete' | 'draw';
type DrawTool = 'brush' | 'rect' | 'fill';

/** Fixed tile size — map scrolls instead of shrinking glyphs. */
const CELL_PX = 20;

const MODE_LABELS: Record<EditorMode, string> = {
  draw: 'Рисование',
  select: 'Выбор',
  move: 'Перемещение',
  delete: 'Удаление',
};

const DRAW_LABELS: Record<DrawTool, string> = {
  brush: 'Кисть',
  rect: 'Прямоугольник',
  fill: 'Заливка',
};

interface ExitPickSession {
  sourceMapId: string;
  sourceLines: string[];
  sourceMeta: MapMetaFile;
  sourceDirty: boolean;
  doorX: number;
  doorY: number;
  targetMapId: string;
}

interface PostLoadPatch {
  lines: string[];
  meta: MapMetaFile;
  selected?: { x: number; y: number } | null;
  dirty: boolean;
}

interface EditorMapEntry {
  id: string;
  file: string;
  label: string;
}

interface TabSnapshot {
  lines: string[];
  meta: MapMetaFile;
  dirty: boolean;
  history: string[][];
  canUndo: boolean;
}

const CATEGORIES: EditorCategory[] = [
  'geometry',
  'doors',
  'decor',
  'objects',
  'mechanics',
  'chests',
  'monsters',
  'npc',
];

/** Compact census chips — short labels, order matches editor workflow. */
const CENSUS_CHIPS: { key: EditorCategory | 'start'; label: string; category?: EditorCategory }[] = [
  { key: 'monsters', label: 'Монстры', category: 'monsters' },
  { key: 'npc', label: 'NPC', category: 'npc' },
  { key: 'chests', label: 'Сундуки', category: 'chests' },
  { key: 'doors', label: 'Двери', category: 'doors' },
  { key: 'mechanics', label: 'Механика', category: 'mechanics' },
  { key: 'objects', label: 'Костры', category: 'objects' },
  { key: 'decor', label: 'Декор', category: 'decor' },
  { key: 'start', label: 'Старт' },
];

interface CensusRow {
  glyph: string;
  label: string;
  count: number;
  color: string;
}

function censusRowsForChip(
  chipKey: EditorCategory | 'start',
  byGlyph: Record<string, number>,
): CensusRow[] {
  const defs =
    chipKey === 'start'
      ? GLYPHS.filter((g) => g.glyph === 'S')
      : GLYPHS.filter((g) => g.category === chipKey);
  const rows: CensusRow[] = [];
  for (const def of defs) {
    const count = byGlyph[def.glyph] ?? 0;
    if (count <= 0) continue;
    rows.push({ glyph: def.glyph, label: def.label, count, color: def.color });
  }
  rows.sort((a, b) => b.count - a.count || a.label.localeCompare(b.label, 'ru'));
  return rows;
}

async function apiRegistry(): Promise<EditorMapEntry[]> {
  const res = await fetch('/__map-editor/registry');
  if (!res.ok) throw new Error(await res.text());
  const data = (await res.json()) as { maps: EditorMapEntry[] };
  return data.maps ?? [];
}

async function apiLoad(id: string): Promise<{ text: string; meta: MapMetaFile }> {
  const res = await fetch(`/__map-editor/load?id=${encodeURIComponent(id)}`);
  if (!res.ok) throw new Error(await res.text());
  const data = (await res.json()) as { text: string; meta: unknown };
  return { text: data.text, meta: parseMeta(data.meta) };
}

async function apiSave(id: string, text: string, meta: MapMetaFile): Promise<void> {
  const res = await fetch('/__map-editor/save', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ id, text, meta }),
  });
  if (!res.ok) throw new Error(await res.text());
}

async function apiCreate(
  id: string,
  label: string,
  width: number,
  height: number,
): Promise<void> {
  const res = await fetch('/__map-editor/create', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ id, label, width, height }),
  });
  if (!res.ok) throw new Error(await res.text());
}

async function apiLoadStash(): Promise<ObjectStashFile> {
  const res = await fetch('/__map-editor/stash');
  if (!res.ok) throw new Error(await res.text());
  return parseStash(await res.json());
}

async function apiSaveStash(stash: ObjectStashFile): Promise<void> {
  const res = await fetch('/__map-editor/stash', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(stash),
  });
  if (!res.ok) throw new Error(await res.text());
}

async function apiLoadAll(): Promise<Record<string, { text: string; meta: MapMetaFile }>> {
  const res = await fetch('/__map-editor/load-all');
  if (!res.ok) throw new Error(await res.text());
  const data = (await res.json()) as { maps: Record<string, { text: string; meta: unknown }> };
  const out: Record<string, { text: string; meta: MapMetaFile }> = {};
  for (const [id, v] of Object.entries(data.maps)) {
    out[id] = { text: v.text, meta: parseMeta(v.meta) };
  }
  return out;
}

async function apiDuplicate(sourceId: string): Promise<{
  targetId: string;
  targetFile: string;
  label: string;
}> {
  const res = await fetch('/__map-editor/duplicate', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ sourceId }),
  });
  const data = (await res.json()) as {
    ok?: boolean;
    error?: string;
    targetId?: string;
    targetFile?: string;
    label?: string;
  };
  if (!res.ok || !data.ok || !data.targetId) {
    throw new Error(data.error ?? res.statusText);
  }
  return {
    targetId: data.targetId,
    targetFile: data.targetFile ?? data.targetId,
    label: data.label ?? data.targetId,
  };
}

export function MapEditor() {
  const setScene = useGame((s) => s.setScene);
  const { enterGame } = useMenuFlow();
  const [registry, setRegistry] = useState<EditorMapEntry[]>([]);
  const [mapId, setMapId] = useState('m1-entry');
  const [openTabs, setOpenTabs] = useState<string[]>(['m1-entry']);
  const tabCacheRef = useRef(new Map<string, TabSnapshot>());
  const [lines, setLines] = useState<string[]>(['###', '#S#', '###']);
  const [meta, setMeta] = useState<MapMetaFile>(emptyMeta());
  const [mode, setMode] = useState<EditorMode>('select');
  const [drawTool, setDrawTool] = useState<DrawTool>('brush');
  const [brush, setBrush] = useState<string>('#');
  const [category, setCategory] = useState<EditorCategory>('geometry');
  const [hover, setHover] = useState<{ x: number; y: number } | null>(null);
  const [selected, setSelected] = useState<{ x: number; y: number } | null>(null);
  const [rectStart, setRectStart] = useState<{ x: number; y: number } | null>(null);
  const [issues, setIssues] = useState<MapIssue[]>([]);
  const [status, setStatus] = useState('');
  const [dirty, setDirty] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [canUndo, setCanUndo] = useState(false);
  const [showCreate, setShowCreate] = useState(false);
  const [showResize, setShowResize] = useState(false);
  const [newMapId, setNewMapId] = useState('m1-custom');
  const [newMapLabel, setNewMapLabel] = useState('Новая зона');
  const [newMapW, setNewMapW] = useState<number>(MAP_SIZE_PRESETS.medium.width);
  const [newMapH, setNewMapH] = useState<number>(MAP_SIZE_PRESETS.medium.height);
  const [resizeW, setResizeW] = useState<number>(39);
  const [resizeH, setResizeH] = useState<number>(28);
  const [stash, setStash] = useState<ObjectStashFile>({ version: 1, items: [] });
  const [held, setHeld] = useState<HeldObject | null>(null);
  const [poolPickId, setPoolPickId] = useState<string | null>(null);
  const [poolFilterMap, setPoolFilterMap] = useState(false);
  const [poolOpen, setPoolOpen] = useState(() => {
    try {
      return localStorage.getItem('map-editor-pool-open') === '1';
    } catch {
      return false;
    }
  });
  const [dropTarget, setDropTarget] = useState<{ x: number; y: number } | null>(null);
  const painting = useRef(false);
  const moveDragging = useRef(false);
  const pendingExitJump = useRef<{ x: number; y: number } | null>(null);
  const postLoadPatch = useRef<{ mapId: string; patch: PostLoadPatch } | null>(null);
  const canvasWrapRef = useRef<HTMLElement>(null);
  const panSession = useRef<{
    active: boolean;
    x: number;
    y: number;
    scrollLeft: number;
    scrollTop: number;
  } | null>(null);
  const [isPanning, setIsPanning] = useState(false);
  const history = useRef<string[][]>([]);
  const [exitPick, setExitPick] = useState<ExitPickSession | null>(null);
  /** Same-map pick: lever "x,y" waiting for a `_` click. */
  const [wallPick, setWallPick] = useState<{ leverX: number; leverY: number } | null>(null);

  const mapLabels = useMemo(
    () => Object.fromEntries(registry.map((m) => [m.id, m.label])),
    [registry],
  );

  const pushHistory = useCallback((prev: string[]) => {
    history.current.push(prev.map((l) => l));
    if (history.current.length > 80) history.current.shift();
    setCanUndo(history.current.length > 0);
  }, []);

  const undo = useCallback(() => {
    const prev = history.current.pop();
    setCanUndo(history.current.length > 0);
    if (!prev) return;
    setLines(prev);
    setDirty(true);
    playSfx('ui_click');
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem('map-editor-pool-open', poolOpen ? '1' : '0');
    } catch {
      /* ignore */
    }
  }, [poolOpen]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'p' && !e.ctrlKey && !e.metaKey && !e.altKey) {
        const t = e.target as HTMLElement | null;
        if (t?.closest('input, textarea, select')) return;
        e.preventDefault();
        setPoolOpen((v) => !v);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const refreshRegistry = useCallback(async () => {
    const maps = await apiRegistry();
    setRegistry(maps);
    return maps;
  }, []);

  const persistStash = useCallback(async (next: ObjectStashFile) => {
    setStash(next);
    try {
      await apiSaveStash(next);
    } catch (e) {
      setStatus(`Пул: ошибка сохранения — ${e}`);
    }
  }, []);

  const applyMapChange = useCallback(
    (patch: (lines: string[], meta: MapMetaFile) => { lines: string[]; meta: MapMetaFile }) => {
      pushHistory(lines);
      const { lines: nextLines, meta: nextMeta } = patch(lines, meta);
      const grid = ensureRect(nextLines);
      setLines(grid);
      setMeta(nextMeta);
      setDirty(true);
      setIssues(validateMap(grid, nextMeta));
    },
    [lines, meta, pushHistory],
  );

  const mutateMap = useCallback(
    (patch: (lines: string[], meta: MapMetaFile) => { lines: string[]; meta: MapMetaFile }) => {
      const { lines: nextLines, meta: nextMeta } = patch(lines, meta);
      const grid = ensureRect(nextLines);
      setLines(grid);
      setMeta(nextMeta);
      setDirty(true);
      setIssues(validateMap(grid, nextMeta));
    },
    [lines, meta],
  );

  const loadMapFile = useCallback(async (id: string) => {
    setLoading(true);
    setStatus('');
    try {
      const { text, meta: m } = await apiLoad(id);
      const pending = postLoadPatch.current;
      if (pending?.mapId === id) {
        const grid = ensureRect(pending.patch.lines);
        setLines(grid);
        setMeta(pending.patch.meta);
        setDirty(pending.patch.dirty);
        setSelected(pending.patch.selected ?? null);
        postLoadPatch.current = null;
        setIssues(validateMap(grid, pending.patch.meta));
        setResizeW(grid[0]?.length ?? 39);
        setResizeH(grid.length);
      } else {
        const grid = ensureRect(splitLines(text));
        setLines(grid);
        setMeta(m);
        setDirty(false);
        setSelected(null);
        history.current = [];
        setCanUndo(false);
        setIssues(validateMap(grid, m));
        setResizeW(grid[0]?.length ?? 39);
        setResizeH(grid.length);
        tabCacheRef.current.set(id, {
          lines: grid,
          meta: m,
          dirty: false,
          history: [],
          canUndo: false,
        });
        if (pendingExitJump.current) {
          setSelected(pendingExitJump.current);
          pendingExitJump.current = null;
        }
      }
      setStatus(`Загружено: ${mapLabels[id] ?? id}`);
    } catch (e) {
      setStatus(`Ошибка загрузки: ${e}`);
    } finally {
      setLoading(false);
    }
  }, [mapLabels]);

  useEffect(() => {
    void (async () => {
      try {
        await refreshRegistry();
        const s = await apiLoadStash();
        setStash(s);
      } catch (e) {
        setStatus(`Реестр карт: ${e}`);
      }
    })();
  }, [refreshRegistry]);

  useEffect(() => {
    if (registry.length === 0) return;
    const cached = tabCacheRef.current.get(mapId);
    if (cached) {
      setLines(cached.lines);
      setMeta(cached.meta);
      setDirty(cached.dirty);
      history.current = cached.history.map((l) => [...l]);
      setCanUndo(cached.canUndo);
      setIssues(validateMap(cached.lines, cached.meta));
      setResizeW(cached.lines[0]?.length ?? 39);
      setResizeH(cached.lines.length);
      setLoading(false);
      return;
    }
    void loadMapFile(mapId);
  }, [mapId, loadMapFile, registry.length]);

  const apply = useCallback(
    (next: string[]) => {
      pushHistory(lines);
      const grid = ensureRect(next);
      const w = grid[0]?.length ?? 0;
      const h = grid.length;
      const nextMeta = pruneMeta(meta, w, h, grid);
      setLines(grid);
      setMeta(nextMeta);
      setDirty(true);
      setIssues(validateMap(grid, nextMeta));
    },
    [lines, meta, pushHistory],
  );

  const applyResize = useCallback(
    (w: number, h: number) => {
      pushHistory(lines);
      const grid = resizeMap(lines, w, h);
      const nextMeta = pruneMeta(meta, w, h, grid);
      setLines(grid);
      setMeta(nextMeta);
      setDirty(true);
      setIssues(validateMap(grid, nextMeta));
      setResizeW(w);
      setResizeH(h);
      setShowResize(false);
      setStatus(`Размер: ${w}×${h}`);
    },
    [lines, meta, pushHistory],
  );

  const paintAt = useCallback(
    (x: number, y: number) => {
      if (drawTool === 'fill') {
        apply(floodFill(lines, x, y, brush));
        return;
      }
      if (drawTool === 'brush') {
        apply(paintBrush(lines, x, y, brush));
      }
    },
    [drawTool, brush, lines, apply],
  );

  const eraseAt = useCallback(
    (x: number, y: number) => {
      if (drawTool === 'fill') {
        applyMapChange((l, m) => clearFloodAt(l, m, x, y));
        setStatus(`Заливка удаления @ ${x},${y}`);
        return;
      }
      applyMapChange((l, m) => clearCellAt(l, m, x, y));
      if (selected?.x === x && selected?.y === y) setSelected(null);
      setStatus(`Удалено @ ${x},${y}`);
    },
    [drawTool, applyMapChange, selected],
  );

  const eraseDragAt = useCallback(
    (x: number, y: number) => {
      mutateMap((l, m) => clearCellAt(l, m, x, y));
    },
    [mutateMap],
  );

  const addToPool = useCallback(
    async (items: StashedObject[]) => {
      if (items.length === 0) return;
      const next: ObjectStashFile = {
        version: 1,
        items: [...stash.items, ...items],
      };
      await persistStash(next);
      setStatus(`Скопировано в пул: +${items.length} (всего ${next.items.length})`);
    },
    [stash.items, persistStash],
  );

  const copyToPoolAt = useCallback(
    (x: number, y: number) => {
      const item = copyAt(lines, meta, x, y, mapId, mapLabels);
      if (!item) {
        setStatus('Эту клетку нельзя скопировать в пул.');
        return;
      }
      void addToPool([item]);
    },
    [lines, meta, mapId, mapLabels, addToPool],
  );

  const pickUpAt = useCallback(
    (x: number, y: number) => {
      if (held) {
        setStatus('Сначала поставь объект в руке (клик по карте) или Esc.');
        return;
      }
      const ex = extractAt(lines, meta, x, y);
      if (!ex) {
        setStatus('Нечего перемещать — выбери объект, дверь, сундук…');
        return;
      }
      applyMapChange(() => ({ lines: ex.lines, meta: ex.meta }));
      setHeld({
        glyph: ex.glyph,
        label: GLYPH_BY_CHAR[ex.glyph]?.label ?? ex.glyph,
        originMapId: mapId,
        originX: x,
        originY: y,
        doorLink: ex.doorLink,
        leverLink: ex.leverLink,
      });
      setPoolPickId(null);
      setStatus(`В руке: ${GLYPH_BY_CHAR[ex.glyph]?.label ?? ex.glyph}`);
    },
    [held, lines, meta, mapId, applyMapChange],
  );

  const placeHeldAt = useCallback(
    (x: number, y: number) => {
      if (!held) return;
      const result = placeHeld(lines, meta, x, y, held);
      if (!result.ok) {
        setStatus(result.reason);
        return;
      }
      applyMapChange(() => ({ lines: result.lines, meta: result.meta }));
      setHeld(null);
      setPoolPickId(null);
      setSelected({ x, y });
      setStatus(`Поставлено: ${held.label} @ ${x},${y}`);
    },
    [held, lines, meta, applyMapChange],
  );

  const cancelHeld = useCallback(() => {
    if (!held) return;
    if (held.poolId) {
      setHeld(null);
      setPoolPickId(null);
      setStatus('Объект остаётся в пуле.');
      return;
    }
    if (held.originMapId !== mapId) {
      const item = makeStashedObject(
        held.glyph,
        held.originMapId,
        held.originX,
        held.originY,
        held.doorLink,
        mapLabels,
        held.leverLink,
      );
      void addToPool([item]);
      setHeld(null);
      setStatus('Объект убран в пул (другая карта).');
      return;
    }
    const result = placeHeld(lines, meta, held.originX, held.originY, held);
    if (result.ok) {
      applyMapChange(() => ({ lines: result.lines, meta: result.meta }));
      setStatus('Возвращено на исходное место.');
    } else {
      const item = makeStashedObject(
        held.glyph,
        held.originMapId,
        held.originX,
        held.originY,
        held.doorLink,
        mapLabels,
        held.leverLink,
      );
      void addToPool([item]);
      setStatus('Исходная клетка занята — объект в пуле.');
    }
    setHeld(null);
    setPoolPickId(null);
  }, [held, mapId, lines, meta, mapLabels, applyMapChange, addToPool]);

  const copyAllCurrentMap = useCallback(() => {
    const items = copyAllFromMap(lines, meta, mapId, mapLabels);
    if (items.length === 0) {
      setStatus('На карте нет объектов для копирования.');
      return;
    }
    if (!window.confirm(`Скопировать в пул ${items.length} объект(ов)? Карта не изменится.`)) return;
    void addToPool(items);
  }, [lines, meta, mapId, mapLabels, addToPool]);

  const copyAllMaps = useCallback(async () => {
    if (!window.confirm('Скопировать объекты со ВСЕХ карт в пул? Карты не изменятся.')) {
      return;
    }
    try {
      const all = await apiLoadAll();
      const newItems: StashedObject[] = [];
      let mapsTouched = 0;
      for (const [id, pack] of Object.entries(all)) {
        const grid = id === mapId ? lines : ensureRect(splitLines(pack.text));
        const mapMeta = id === mapId ? meta : pack.meta;
        const items = copyAllFromMap(grid, mapMeta, id, mapLabels);
        if (items.length === 0) continue;
        newItems.push(...items);
        mapsTouched += 1;
      }
      await addToPool(newItems);
      setStatus(`Пул: +${newItems.length} с ${mapsTouched} карт (копии)`);
    } catch (e) {
      setStatus(`Ошибка: ${e}`);
    }
  }, [lines, meta, mapLabels, mapId, addToPool]);

  const restorePoolItem = useCallback(
    (item: StashedObject) => {
      if (held) {
        setStatus('Сначала заверши текущее перемещение (Esc).');
        return;
      }
      setHeld(heldFromStashed(item));
      setPoolPickId(item.id);
      setMode('move');
      setStatus(`Из пула: ${item.label} — кликни куда поставить`);
    },
    [held],
  );

  const deletePoolItem = useCallback(
    (id: string) => {
      if (!window.confirm('Удалить объект из пула безвозвратно?')) return;
      void persistStash({ version: 1, items: stash.items.filter((i) => i.id !== id) });
      if (poolPickId === id) {
        setHeld(null);
        setPoolPickId(null);
      }
    },
    [stash.items, poolPickId, persistStash],
  );

  const clearPool = useCallback(() => {
    if (stash.items.length === 0) return;
    if (!window.confirm(`Очистить пул (${stash.items.length} объектов)?`)) return;
    void persistStash({ version: 1, items: [] });
    setStatus('Пул очищен.');
  }, [stash.items, persistStash]);

  const onCellDown = (x: number, y: number, e: MouseEvent) => {
    if (e.button === 2) return;
    e.preventDefault();
    setSelected({ x, y });
    if (exitPick) {
      applyExitPick(x, y);
      return;
    }
    if (wallPick) {
      applyWallPick(x, y);
      return;
    }
    if (mode === 'select') {
      playSfx('ui_click');
      return;
    }
    if (mode === 'delete') {
      playSfx('ui_click');
      if (drawTool === 'rect') {
        pushHistory(lines);
        setRectStart({ x, y });
        painting.current = true;
        return;
      }
      if (drawTool === 'brush') {
        pushHistory(lines);
        painting.current = true;
        eraseDragAt(x, y);
        return;
      }
      eraseAt(x, y);
      return;
    }
    if (mode === 'move') {
      if (!held) {
        pickUpAt(x, y);
      }
      moveDragging.current = true;
      setDropTarget({ x, y });
      return;
    }
    if (mode !== 'draw') return;
    playSfx('ui_click');
    if (drawTool === 'rect') {
      setRectStart({ x, y });
      painting.current = true;
      return;
    }
    painting.current = true;
    paintAt(x, y);
  };

  const onCellEnter = (x: number, y: number) => {
    setHover({ x, y });
    if (mode === 'move' && held && moveDragging.current) {
      setDropTarget({ x, y });
      return;
    }
    if (!painting.current) return;
    if (mode === 'delete' && drawTool === 'brush') {
      eraseDragAt(x, y);
      return;
    }
    if (mode === 'draw' && drawTool === 'brush') {
      setLines((prev) => paintBrush(prev, x, y, brush));
      setDirty(true);
    }
  };

  const onCellUp = (x: number, y: number) => {
    if (mode === 'move' && held && moveDragging.current) {
      moveDragging.current = false;
      placeHeldAt(x, y);
      setDropTarget(null);
      return;
    }
    if (mode === 'delete' && drawTool === 'rect' && rectStart) {
      applyMapChange((l, m) => clearRectAt(l, m, rectStart.x, rectStart.y, x, y));
      setRectStart(null);
      setStatus(`Удалено прямоугольником`);
    } else if (mode === 'draw' && drawTool === 'rect' && rectStart) {
      apply(paintRect(lines, rectStart.x, rectStart.y, x, y, brush));
      setRectStart(null);
    } else if ((mode === 'draw' || mode === 'delete') && drawTool === 'brush' && painting.current) {
      setIssues(validateMap(lines, meta));
    }
    painting.current = false;
  };

  const beginCanvasPan = useCallback((e: MouseEvent) => {
    if (e.button !== 2) return;
    const el = canvasWrapRef.current;
    if (!el) return;
    e.preventDefault();
    panSession.current = {
      active: true,
      x: e.clientX,
      y: e.clientY,
      scrollLeft: el.scrollLeft,
      scrollTop: el.scrollTop,
    };
    setIsPanning(true);
  }, []);

  useEffect(() => {
    const onMove = (e: globalThis.MouseEvent) => {
      const pan = panSession.current;
      if (!pan?.active) return;
      const el = canvasWrapRef.current;
      if (!el) return;
      el.scrollLeft = pan.scrollLeft - (e.clientX - pan.x);
      el.scrollTop = pan.scrollTop - (e.clientY - pan.y);
    };
    const endPan = () => {
      if (!panSession.current?.active) return;
      panSession.current.active = false;
      setIsPanning(false);
    };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', endPan);
    return () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', endPan);
    };
  }, []);

  useEffect(() => {
    const up = (e: globalThis.MouseEvent) => {
      if (mode === 'move' && held && moveDragging.current) {
        moveDragging.current = false;
        const cell = (e.target as Element | null)?.closest?.('.map-editor-cell');
        if (!cell && dropTarget) {
          placeHeldAt(dropTarget.x, dropTarget.y);
        } else if (!cell) {
          cancelHeld();
        }
        setDropTarget(null);
      }
      painting.current = false;
    };
    window.addEventListener('mouseup', up);
    return () => window.removeEventListener('mouseup', up);
  }, [mode, held, dropTarget, placeHeldAt, cancelHeld]);

  const brushDef: GlyphDef | undefined = GLYPH_BY_CHAR[brush];
  const palette = useMemo(
    () => GLYPHS.filter((g) => g.category === category),
    [category],
  );

  const doorCells = useMemo(() => findCells(lines, 'D'), [lines]);
  const leverCells = useMemo(() => findCells(lines, '!'), [lines]);
  const objectCounts = useMemo(() => countMapObjects(lines), [lines]);
  const selectedCh = selected ? lines[selected.y]?.[selected.x] ?? '.' : null;
  const doorKey = selected ? `${selected.x},${selected.y}` : null;
  const doorLink = doorKey && selectedCh === 'D' ? meta.doors[doorKey] : undefined;

  const inspect = useMemo(() => {
    if (!selected || selectedCh === null) return null;
    return describeCell(selectedCh, selected.x, selected.y, meta, mapLabels);
  }, [selected, selectedCh, meta, mapLabels]);

  const save = useCallback(async () => {
    if (saving || loading) return;
    playSfx('ui_click');
    const text = joinLines(lines);
    const cleaned = pruneMeta(meta, lines[0]?.length ?? 0, lines.length, lines);
    const v = validateMap(lines, cleaned);
    setIssues(v);
    if (v.some((i) => i.level === 'error')) {
      setStatus('Сохранение отменено: есть ошибки валидации.');
      return;
    }
    setSaving(true);
    try {
      await apiSave(mapId, text, cleaned);
      setMeta(cleaned);
      setDirty(false);
      tabCacheRef.current.set(mapId, {
        lines,
        meta: cleaned,
        dirty: false,
        history: history.current.map((l) => [...l]),
        canUndo,
      });
      setStatus(`Сохранено → src/world/maps/${mapId}.txt`);
    } catch (e) {
      setStatus(`Ошибка сохранения: ${e}`);
    } finally {
      setSaving(false);
    }
  }, [saving, loading, lines, meta, mapId]);

  const applyPlaytest = async (setFilter: 'all' | 'm2') => {
    playSfx('ui_click');
    const v = validateMap(lines, meta);
    setIssues(v);
    if (v.some((i) => i.level === 'error')) {
      setStatus('Playtest: сначала исправь ошибки.');
      return;
    }
    if (!lines.some((l) => l.includes('S'))) {
      setStatus('Playtest: нужна клетка старта S.');
      return;
    }
    try {
      snapshotCurrentTab();
      const all = await apiLoadAll();
      const doorBag: Record<string, ReturnType<typeof metaToDoorOverrides>[string]> = {};
      const leverBag: Record<string, ReturnType<typeof metaToLeverOverrides>[string]> = {};
      for (const [id, pack] of Object.entries(all)) {
        if (setFilter === 'm2' && !isM2MapId(id)) continue;
        setMapTextOverride(id as MapId, pack.text);
        Object.assign(doorBag, metaToDoorOverrides(id, pack.meta));
        Object.assign(leverBag, metaToLeverOverrides(id, pack.meta));
      }
      for (const tabId of openTabs) {
        const snap = tabCacheRef.current.get(tabId);
        if (!snap) continue;
        if (setFilter === 'm2' && !isM2MapId(tabId)) continue;
        const text = joinLines(snap.lines);
        setMapTextOverride(tabId as MapId, text);
        Object.assign(doorBag, metaToDoorOverrides(tabId, snap.meta));
        Object.assign(leverBag, metaToLeverOverrides(tabId, snap.meta));
      }
      const text = joinLines(lines);
      setMapTextOverride(mapId as MapId, text);
      Object.assign(doorBag, metaToDoorOverrides(mapId, meta));
      Object.assign(leverBag, metaToLeverOverrides(mapId, meta));
      setDoorLinkOverrides(doorBag);
      setLeverLinkOverrides(leverBag);

      const map = loadMap(text);
      const targetMapId = mapId as MapId;
      enterGame(() => {
        useGame.getState().initTestRoom(map, targetMapId);
      });
      const setLabel = setFilter === 'm2' ? 'm2' : 'все';
      setStatus(
        dirty
          ? `Playtest (${setLabel}): несохранённые правки в игре.`
          : `Playtest (${setLabel})…`,
      );
    } catch (e) {
      setStatus(`Playtest ошибка: ${e}`);
    }
  };

  const playtest = () => void applyPlaytest('all');
  const playtestM2 = () => void applyPlaytest('m2');

  const back = () => {
    playSfx('ui_click');
    snapshotCurrentTab();
    const otherDirty = openTabs.some((id) => tabCacheRef.current.get(id)?.dirty);
    if ((dirty || otherDirty) && !window.confirm('Есть несохранённые вкладки. Выйти?')) return;
    setScene('start');
  };

  const updateDoor = (patch: Partial<NonNullable<typeof doorLink>>) => {
    if (!doorKey || selectedCh !== 'D') return;
    setMeta((m) => {
      const prev = m.doors[doorKey] ?? {
        to: registry[0]?.id ?? 'm1-entry',
        exitX: 1,
        exitY: 1,
        exitFacing: 1 as Facing,
      };
      return {
        ...m,
        doors: {
          ...m.doors,
          [doorKey]: { ...prev, ...patch },
        },
      };
    });
    setDirty(true);
  };

  const clearDoor = () => {
    if (!doorKey) return;
    setMeta((m) => {
      const doors = { ...m.doors };
      delete doors[doorKey];
      return { ...m, doors };
    });
    setDirty(true);
  };

  const leverLink =
    doorKey && selectedCh === '!' ? meta.levers?.[doorKey] : undefined;

  const clearLever = () => {
    if (!doorKey || selectedCh !== '!') return;
    setMeta((m) => {
      const levers = { ...(m.levers ?? {}) };
      delete levers[doorKey];
      return { ...m, levers };
    });
    setDirty(true);
    setWallPick(null);
  };

  const beginWallPick = () => {
    if (!selected || selectedCh !== '!' || !doorKey) return;
    if (exitPick) {
      setStatus('Сначала закончи указание выхода двери.');
      return;
    }
    setWallPick({ leverX: selected.x, leverY: selected.y });
    setMode('select');
    playSfx('ui_click');
    setStatus('Кликни тайную стену (_) на этой карте. Esc — отмена.');
  };

  const cancelWallPick = useCallback(() => {
    if (!wallPick) return;
    setWallPick(null);
    setStatus('Указание стены отменено.');
  }, [wallPick]);

  const applyWallPick = useCallback(
    (x: number, y: number) => {
      if (!wallPick) return;
      const ch = getCell(lines, x, y);
      if (ch !== '_') {
        setStatus('Нужна клетка тайной стены (_).');
        return;
      }
      const key = `${wallPick.leverX},${wallPick.leverY}`;
      setMeta((m) => ({
        ...m,
        levers: {
          ...(m.levers ?? {}),
          [key]: { wallX: x, wallY: y },
        },
      }));
      setDirty(true);
      setWallPick(null);
      setSelected({ x: wallPick.leverX, y: wallPick.leverY });
      playSfx('ui_click');
      setStatus(`Рычаг ${key} → стена @ ${x},${y}`);
      setIssues(
        validateMap(lines, {
          ...meta,
          levers: { ...(meta.levers ?? {}), [key]: { wallX: x, wallY: y } },
        }),
      );
    },
    [wallPick, lines, meta],
  );

  const jumpToWall = () => {
    if (!leverLink) return;
    playSfx('ui_click');
    setSelected({ x: leverLink.wallX, y: leverLink.wallY });
    setStatus(`Стена рычага @ ${leverLink.wallX},${leverLink.wallY}`);
  };

  const cancelExitPick = useCallback(() => {
    if (!exitPick) return;
    postLoadPatch.current = {
      mapId: exitPick.sourceMapId,
      patch: {
        lines: exitPick.sourceLines,
        meta: exitPick.sourceMeta,
        selected: { x: exitPick.doorX, y: exitPick.doorY },
        dirty: exitPick.sourceDirty,
      },
    };
    setExitPick(null);
    setOpenTabs((prev) => (prev.includes(exitPick.sourceMapId) ? prev : [...prev, exitPick.sourceMapId]));
    setMapId(exitPick.sourceMapId);
    setStatus('Указание выхода отменено.');
  }, [exitPick]);

  const snapshotCurrentTab = useCallback(() => {
    tabCacheRef.current.set(mapId, {
      lines,
      meta,
      dirty,
      history: history.current.map((l) => [...l]),
      canUndo,
    });
  }, [mapId, lines, meta, dirty, canUndo]);

  const focusMapTab = useCallback(
    (nextId: string) => {
      if (nextId === mapId) return;
      if (exitPick) {
        if (!window.confirm('Отменить указание выхода и сменить карту?')) return;
        cancelExitPick();
      }
      if (wallPick) {
        if (!window.confirm('Отменить указание стены и сменить карту?')) return;
        cancelWallPick();
      }
      if (held) {
        if (!window.confirm('Отменить перемещение объекта в руке?')) return;
        if (!held.poolId && held.originMapId === mapId) {
          const result = placeHeld(lines, meta, held.originX, held.originY, held);
          if (result.ok) {
            applyMapChange(() => ({ lines: result.lines, meta: result.meta }));
          }
        }
        setHeld(null);
        setPoolPickId(null);
      }
      snapshotCurrentTab();
      setOpenTabs((prev) => (prev.includes(nextId) ? prev : [...prev, nextId]));
      setMapId(nextId);
    },
    [
      mapId,
      exitPick,
      wallPick,
      held,
      lines,
      meta,
      snapshotCurrentTab,
      cancelExitPick,
      cancelWallPick,
      applyMapChange,
    ],
  );

  const openMapTab = useCallback(
    (nextId: string) => {
      focusMapTab(nextId);
    },
    [focusMapTab],
  );

  const closeMapTab = useCallback(
    (id: string, e?: MouseEvent) => {
      e?.stopPropagation();
      if (openTabs.length <= 1) return;
      if (id === mapId) snapshotCurrentTab();
      const snap = tabCacheRef.current.get(id);
      if (snap?.dirty && !window.confirm(`Закрыть «${mapLabels[id] ?? id}»? Несохранённое пропадёт.`)) {
        return;
      }
      tabCacheRef.current.delete(id);
      const remaining = openTabs.filter((t) => t !== id);
      setOpenTabs(remaining);
      if (id === mapId) {
        const next = remaining[0]!;
        snapshotCurrentTab();
        setMapId(next);
      }
    },
    [openTabs, mapId, mapLabels, snapshotCurrentTab],
  );

  const duplicateToM2 = useCallback(async () => {
    if (saving || loading) return;
    playSfx('ui_click');
    const targetPreview = mapIdToV2(mapId);
    if (registry.some((m) => m.id === targetPreview)) {
      setStatus(`Копия уже есть: ${targetPreview}`);
      openMapTab(targetPreview);
      return;
    }
    if (dirty && !window.confirm('Несохранённые правки текущей вкладки не попадут в копию (берётся диск). Продолжить?')) {
      return;
    }
    setLoading(true);
    try {
      snapshotCurrentTab();
      const created = await apiDuplicate(mapId);
      await refreshRegistry();
      tabCacheRef.current.delete(created.targetId);
      setOpenTabs((prev) => (prev.includes(created.targetId) ? prev : [...prev, created.targetId]));
      setMapId(created.targetId);
      setStatus(`Копия: ${created.targetId} ← ${mapId}`);
    } catch (e) {
      setStatus(`Дублирование: ${e}`);
    } finally {
      setLoading(false);
    }
  }, [saving, loading, mapId, dirty, registry, snapshotCurrentTab, refreshRegistry, openMapTab]);

  const beginExitPick = useCallback(async () => {
    if (!selected || selectedCh !== 'D' || !doorKey) return;
    if (wallPick) cancelWallPick();
    const to = doorLink?.to ?? meta.doors[doorKey]?.to;
    if (!to) {
      setStatus('Сначала выбери целевую карту в «Куда».');
      return;
    }
    const session: ExitPickSession = {
      sourceMapId: mapId,
      sourceLines: lines,
      sourceMeta: meta,
      sourceDirty: dirty,
      doorX: selected.x,
      doorY: selected.y,
      targetMapId: to,
    };
    setExitPick(session);
    playSfx('ui_click');
    if (mapId !== to) {
      focusMapTab(to);
    }
    setMode('select');
    setStatus(`Кликни клетку выхода на «${mapLabels[to] ?? to}» — куда встанет партия. Esc — отмена.`);
  }, [selected, selectedCh, doorKey, doorLink, meta, mapId, lines, mapLabels, dirty, wallPick, cancelWallPick, focusMapTab]);

  const applyExitPick = useCallback(
    (x: number, y: number) => {
      if (!exitPick) return;
      const ch = getCell(lines, x, y);
      if (!isValidExitCell(ch)) {
        setStatus('Выход — только на пустой пол (.). Убери объект или выбери другую клетку.');
        return;
      }
      const facing = inferExitFacing(lines, x, y);
      const key = `${exitPick.doorX},${exitPick.doorY}`;
      const updatedMeta: MapMetaFile = {
        ...exitPick.sourceMeta,
        doors: {
          ...exitPick.sourceMeta.doors,
          [key]: {
            to: exitPick.targetMapId,
            exitX: x,
            exitY: y,
            exitFacing: facing,
          },
        },
      };
      postLoadPatch.current = {
        mapId: exitPick.sourceMapId,
        patch: {
          lines: exitPick.sourceLines,
          meta: updatedMeta,
          selected: { x: exitPick.doorX, y: exitPick.doorY },
          dirty: true,
        },
      };
      const srcId = exitPick.sourceMapId;
      setExitPick(null);
      setOpenTabs((prev) => (prev.includes(srcId) ? prev : [...prev, srcId]));
      setMapId(srcId);
      playSfx('ui_click');
      setStatus(
        `Выход → ${mapLabels[exitPick.targetMapId] ?? exitPick.targetMapId} @ ${x},${y} · ${FACING_LABELS[facing]}`,
      );
    },
    [exitPick, lines, mapLabels],
  );

  const jumpToExit = useCallback(() => {
    if (!doorLink?.to) return;
    playSfx('ui_click');
    if (mapId !== doorLink.to) {
      pendingExitJump.current = { x: doorLink.exitX, y: doorLink.exitY };
      focusMapTab(doorLink.to);
      setStatus(`Переход к выходу на «${mapLabels[doorLink.to] ?? doorLink.to}»`);
    } else {
      setSelected({ x: doorLink.exitX, y: doorLink.exitY });
    }
  }, [doorLink, mapId, mapLabels, focusMapTab]);

  const openTargetMap = useCallback(() => {
    if (!doorLink?.to) return;
    playSfx('ui_click');
    if (exitPick) cancelExitPick();
    focusMapTab(doorLink.to);
  }, [doorLink, exitPick, cancelExitPick, focusMapTab]);

  const applyPreset = (preset: MapSizePreset, target: 'create' | 'resize') => {
    const p = MAP_SIZE_PRESETS[preset];
    if (target === 'create') {
      setNewMapW(p.width);
      setNewMapH(p.height);
    } else {
      setResizeW(p.width);
      setResizeH(p.height);
    }
  };

  const createMap = async () => {
    playSfx('ui_click');
    try {
      await apiCreate(newMapId.trim().toLowerCase(), newMapLabel.trim(), newMapW, newMapH);
      const maps = await refreshRegistry();
      const id = newMapId.trim().toLowerCase();
      setShowCreate(false);
      setDirty(false);
      if (maps.some((m) => m.id === id)) openMapTab(id);
      setStatus(`Создана карта «${newMapLabel}» (${newMapW}×${newMapH})`);
    } catch (e) {
      setStatus(`Создание: ${e}`);
    }
  };

  const w = lines[0]?.length ?? 0;
  const h = lines.length;

  const errorCount = issues.filter((i) => i.level === 'error').length;
  const warnCount = issues.filter((i) => i.level === 'warn').length;

  const persistState = loading
    ? 'loading'
    : saving
      ? 'saving'
      : dirty
        ? 'unsaved'
        : 'saved';

  const mapLabel = mapLabels[mapId] ?? mapId;
  const walkStats = useMemo(() => computeMapWalkStats(lines, meta), [lines, meta]);

  const poolItems = useMemo(() => {
    const items = poolFilterMap
      ? stash.items.filter((i) => i.originMapId === mapId)
      : stash.items;
    return [...items].sort(
      (a, b) => new Date(b.stashedAt).getTime() - new Date(a.stashedAt).getTime(),
    );
  }, [stash.items, poolFilterMap, mapId]);

  const exitMarker = useMemo(() => {
    if (exitPick && mapId === exitPick.targetMapId) {
      const link = exitPick.sourceMeta.doors[`${exitPick.doorX},${exitPick.doorY}`];
      if (link) return { x: link.exitX, y: link.exitY };
    }
    if (doorLink && mapId === doorLink.to) {
      return { x: doorLink.exitX, y: doorLink.exitY };
    }
    return null;
  }, [exitPick, mapId, doorLink]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (exitPick) {
          e.preventDefault();
          cancelExitPick();
          return;
        }
        if (wallPick) {
          e.preventDefault();
          cancelWallPick();
          return;
        }
        if (held) {
          e.preventDefault();
          cancelHeld();
          return;
        }
      }
      if (!(e.ctrlKey || e.metaKey)) return;
      const key = e.key.toLowerCase();
      if (key === 's') {
        e.preventDefault();
        if (dirty && !saving && !loading) void save();
      } else if (key === 'z') {
        e.preventDefault();
        undo();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [dirty, saving, loading, save, undo, held, cancelHeld, exitPick, cancelExitPick, wallPick, cancelWallPick]);

  return (
    <div className="map-editor">
      <header className="map-editor-top">
        <div className="map-editor-top-brand">
          <strong>Редактор карт</strong>
        </div>

        <div className="map-editor-top-map">
          <div className="map-editor-map-meta">
            <span className="map-editor-map-name">{mapLabel}</span>
            <span className="map-editor-map-id">{mapId}</span>
            <span className="map-editor-map-size">{w}×{h}</span>
          </div>
        </div>

        <div className="map-editor-top-status">
          <span className={`map-editor-badge map-editor-badge--${persistState}`}>
            {persistState === 'loading' && 'Загрузка…'}
            {persistState === 'saving' && 'Сохранение…'}
            {persistState === 'unsaved' && '● Не сохранено'}
            {persistState === 'saved' && '✓ Сохранено'}
          </span>
          {(errorCount > 0 || warnCount > 0) && (
            <span className={`map-editor-badge map-editor-badge--issues${errorCount > 0 ? ' has-error' : ''}`}>
              {errorCount > 0 && `${errorCount} ошиб.`}
              {errorCount > 0 && warnCount > 0 && ' · '}
              {warnCount > 0 && `${warnCount} предупр.`}
            </span>
          )}
        </div>

        <div className="map-editor-top-actions">
          <div className="map-editor-toolbar-group">
            <button
              type="button"
              className="map-editor-btn"
              title="Копия карты для итерации m2 (новый id + переписанные двери)"
              onClick={() => void duplicateToM2()}
              disabled={loading || saving}
            >
              Дубль m2
            </button>
            <button
              type="button"
              className="map-editor-btn"
              title="Создать новую карту"
              onClick={() => {
                playSfx('ui_click');
                setShowCreate(true);
              }}
            >
              Новая
            </button>
            <button
              type="button"
              className="map-editor-btn"
              title="Изменить размер текущей карты"
              onClick={() => {
                playSfx('ui_click');
                setResizeW(w);
                setResizeH(h);
                setShowResize(true);
              }}
            >
              Размер
            </button>
            <button
              type="button"
              className="map-editor-btn"
              title="Перечитать с диска (сброс вкладки)"
              onClick={() => {
                tabCacheRef.current.delete(mapId);
                void loadMapFile(mapId);
              }}
              disabled={loading}
            >
              ↻
            </button>
          </div>

          <span className="map-editor-toolbar-sep" aria-hidden />

          <div className="map-editor-toolbar-group">
            <button
              type="button"
              className="map-editor-btn"
              title="Отменить (Ctrl+Z)"
              onClick={undo}
              disabled={!canUndo}
            >
              Undo
            </button>
            <button
              type="button"
              className={`map-editor-btn map-editor-btn--primary${dirty ? ' is-dirty' : ''}`}
              title="Сохранить (Ctrl+S)"
              onClick={() => void save()}
              disabled={!dirty || saving || loading}
            >
              Сохранить
            </button>
          </div>

          <span className="map-editor-toolbar-sep" aria-hidden />

          <div className="map-editor-toolbar-group">
            <button
              type="button"
              className="map-editor-btn map-editor-btn--play"
              title="Playtest: все карты реестра + правки открытых вкладок"
              onClick={() => void playtest()}
              disabled={loading || saving}
            >
              ▶ Playtest
            </button>
            <button
              type="button"
              className="map-editor-btn map-editor-btn--play"
              title="Playtest только набора m2 (двери между m2-*)"
              onClick={() => void playtestM2()}
              disabled={loading || saving}
            >
              ▶ m2
            </button>
            <button type="button" className="map-editor-btn map-editor-btn--ghost" onClick={back}>
              ← Меню
            </button>
          </div>
        </div>
      </header>

      <div className="map-editor-tabs" role="tablist" aria-label="Открытые карты">
        {openTabs.map((tabId) => {
          const tabDirty = tabId === mapId
            ? dirty
            : (tabCacheRef.current.get(tabId)?.dirty ?? false);
          const isActive = tabId === mapId;
          return (
            <div
              key={tabId}
              role="tab"
              aria-selected={isActive}
              className={`map-editor-tab${isActive ? ' is-active' : ''}${tabDirty ? ' is-dirty' : ''}`}
            >
              <button
                type="button"
                className="map-editor-tab-btn"
                onClick={() => openMapTab(tabId)}
                title={tabId}
              >
                <span className="map-editor-tab-label">{mapLabels[tabId] ?? tabId}</span>
                {tabDirty ? <span className="map-editor-tab-dot" aria-hidden>●</span> : null}
              </button>
              {openTabs.length > 1 ? (
                <button
                  type="button"
                  className="map-editor-tab-close"
                  aria-label={`Закрыть ${mapLabels[tabId] ?? tabId}`}
                  onClick={(e) => closeMapTab(tabId, e)}
                >
                  ×
                </button>
              ) : null}
            </div>
          );
        })}
        <label className="map-editor-tab-add">
          <span className="sr-only">Открыть карту</span>
          <select
            value=""
            onChange={(e) => {
              const id = e.target.value;
              if (id) openMapTab(id);
            }}
          >
            <option value="">+ карта…</option>
            {registry
              .filter((m) => !openTabs.includes(m.id))
              .map((m) => (
                <option key={m.id} value={m.id}>{m.label}</option>
              ))}
          </select>
        </label>
      </div>

      <div className="map-editor-context">
        <span className="map-editor-context-item">
          <span className="map-editor-context-label">Режим</span>
          {MODE_LABELS[mode]}
          {(mode === 'draw' || mode === 'delete') ? ` · ${DRAW_LABELS[drawTool]}` : ''}
        </span>
        {held && (
          <span className="map-editor-context-item map-editor-context-held">
            <span className="map-editor-context-label">В руке</span>
            {held.glyph} {held.label}
            {held.doorLink ? ` · → ${mapLabels[held.doorLink.to] ?? held.doorLink.to}` : ''}
            {held.leverLink ? ` · → _ @ ${held.leverLink.wallX},${held.leverLink.wallY}` : ''}
            <button type="button" className="map-editor-linkish" onClick={cancelHeld}>
              Esc — отмена
            </button>
          </span>
        )}
        {mode === 'draw' && brushDef && (
          <span className="map-editor-context-item">
            <span className="map-editor-context-label">Тайл</span>
            {brushDef.label} ({brush})
          </span>
        )}
        <div className="map-editor-route-stats" aria-label="Маршрут и плотность">
          <span className="map-editor-context-label">Маршрут</span>
          <span className="map-editor-stat-chip" title="Проходимые клетки от S">
            ход {walkStats.walkableCells}
          </span>
          <span className="map-editor-stat-chip" title="Макс. BFS от старта">
            дальн. {walkStats.farthestSteps}
          </span>
          {walkStats.avgMonsterDist != null && (
            <span className="map-editor-stat-chip" title="Средняя дистанция до монстров от S">
              мон ~{walkStats.avgMonsterDist}
            </span>
          )}
          {walkStats.nearestCampDist != null && (
            <span className="map-editor-stat-chip" title="Ближайший костёр от S">
              костёр {walkStats.nearestCampDist}
            </span>
          )}
          <span className="map-editor-stat-chip" title="Связанные двери / всего D">
            двери {walkStats.linkedDoors}/{walkStats.totalDoors}
          </span>
        </div>
        <div className="map-editor-census" aria-label="Объекты на карте">
          <span className="map-editor-context-label">На карте</span>
          {objectCounts.total === 0 ? (
            <span className="map-editor-census-chip is-empty">объектов нет</span>
          ) : (
            CENSUS_CHIPS.map((chip) => {
              const count =
                chip.key === 'start'
                  ? objectCounts.startCount
                  : (objectCounts.byCategory[chip.key] ?? 0);
              if (count <= 0) return null;
              const rows = censusRowsForChip(chip.key, objectCounts.byGlyph);
              return (
                <button
                  key={chip.key}
                  type="button"
                  className={`map-editor-census-chip${
                    chip.category && category === chip.category ? ' is-active' : ''
                  }`}
                  onClick={() => {
                    playSfx('ui_click');
                    if (chip.category) {
                      setCategory(chip.category);
                      setMode('draw');
                    } else {
                      setCategory('geometry');
                      setBrush('S');
                      setMode('draw');
                    }
                  }}
                >
                  <span className="map-editor-census-name">{chip.label}</span>
                  <span className="map-editor-census-num">{count}</span>
                  <span className="map-editor-census-tip" role="tooltip">
                    <span className="map-editor-census-tip-head">
                      {chip.label}
                      <span className="map-editor-census-tip-total">{count}</span>
                    </span>
                    <ul className="map-editor-census-tip-list">
                      {rows.map((row) => (
                        <li key={row.glyph}>
                          <span
                            className="map-editor-census-tip-glyph"
                            style={{ background: row.color }}
                          >
                            {row.glyph}
                          </span>
                          <span className="map-editor-census-tip-label">{row.label}</span>
                          <span className="map-editor-census-tip-count">{row.count}</span>
                        </li>
                      ))}
                    </ul>
                  </span>
                </button>
              );
            })
          )}
        </div>
        {exitPick && (
          <span className="map-editor-context-item map-editor-context-exit">
            <span className="map-editor-context-label">Выход</span>
            клик по полу на «{mapLabels[exitPick.targetMapId] ?? exitPick.targetMapId}»
          </span>
        )}
        {wallPick && (
          <span className="map-editor-context-item map-editor-context-exit">
            <span className="map-editor-context-label">Стена</span>
            клик по тайной стене (_) для рычага {wallPick.leverX},{wallPick.leverY}
          </span>
        )}
        {hover && (
          <span className="map-editor-context-item">
            <span className="map-editor-context-label">Курсор</span>
            {hover.x}, {hover.y} ·{' '}
            {GLYPH_BY_CHAR[lines[hover.y]?.[hover.x] ?? '']?.label ?? lines[hover.y]?.[hover.x]}
            {exitPick && mapId === exitPick.targetMapId && (
              <>
                {' '}
                ·{' '}
                {isValidExitCell(lines[hover.y]?.[hover.x] ?? '')
                  ? 'можно поставить выход'
                  : 'нужен пол (.)'}
              </>
            )}
            {wallPick && (
              <>
                {' '}
                ·{' '}
                {(lines[hover.y]?.[hover.x] ?? '') === '_'
                  ? 'можно привязать стену'
                  : 'нужна тайная стена (_)'}
              </>
            )}
          </span>
        )}
        {status && <span className="map-editor-context-flash">{status}</span>}
        {!exitPick && !wallPick && !held && (
          <span className="map-editor-context-item map-editor-context-hint">
            ПКМ — двигать карту
          </span>
        )}
      </div>

      {exitPick && (
        <div className="map-editor-exit-banner">
          <span>
            <strong>Указание выхода</strong> — кликни пустой пол (
            <code>.</code>) на «{mapLabels[exitPick.targetMapId] ?? exitPick.targetMapId}», куда встанет
            партия после двери с «{mapLabels[exitPick.sourceMapId] ?? exitPick.sourceMapId}»
          </span>
          <button type="button" className="map-editor-btn map-editor-btn--ghost" onClick={cancelExitPick}>
            Отмена (Esc)
          </button>
        </div>
      )}

      {wallPick && (
        <div className="map-editor-exit-banner">
          <span>
            <strong>Указание стены</strong> — кликни тайную стену (
            <code>_</code>) для рычага @ {wallPick.leverX},{wallPick.leverY}
          </span>
          <button type="button" className="map-editor-btn map-editor-btn--ghost" onClick={cancelWallPick}>
            Отмена (Esc)
          </button>
        </div>
      )}

      <div className="map-editor-workspace">
      <div className={`map-editor-body${poolOpen ? '' : ' is-pool-collapsed'}`}>
        <aside className="map-editor-sidebar">
          <div className="map-editor-section map-editor-section--compact">
            <div className="map-editor-section-head">
              <div className="map-editor-label">Инструменты</div>
              <button
                type="button"
                className={`map-editor-pool-toggle${poolOpen ? ' is-active' : ''}`}
                title="Показать/скрыть пул объектов (P)"
                onClick={() => {
                  playSfx('ui_click');
                  setPoolOpen((v) => !v);
                }}
              >
                Пул{stash.items.length > 0 ? ` (${stash.items.length})` : ''}
              </button>
            </div>
            <div className="map-editor-tools map-editor-tools--grouped">
              <div className="map-editor-tool-group">
                {(
                  [
                    ['draw', 'Рисование'],
                    ['delete', 'Удаление'],
                  ] as const
                ).map(([id, label]) => (
                  <button
                    key={id}
                    type="button"
                    className={`map-editor-chip${mode === id ? ' is-active' : ''}`}
                    disabled={!!exitPick || !!wallPick}
                    onClick={() => {
                      playSfx('ui_click');
                      setMode(id);
                    }}
                  >
                    {label}
                  </button>
                ))}
              </div>
              <div className="map-editor-tool-group">
                {(
                  [
                    ['select', 'Выбор'],
                    ['move', 'Перемещение'],
                  ] as const
                ).map(([id, label]) => (
                  <button
                    key={id}
                    type="button"
                    className={`map-editor-chip${mode === id ? ' is-active' : ''}`}
                    disabled={(!!exitPick || !!wallPick) && id !== 'select'}
                    onClick={() => {
                      playSfx('ui_click');
                      setMode(id);
                    }}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="map-editor-section map-editor-section--compact map-editor-forms-slot">
            <div className="map-editor-label">Форма</div>
            <div className="map-editor-tools">
              {(
                [
                  ['brush', 'Кисть'],
                  ['rect', 'Прямоугольник'],
                  ['fill', 'Заливка'],
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  className={`map-editor-chip${(mode === 'draw' || mode === 'delete') && drawTool === id ? ' is-active' : ''}`}
                  disabled={mode !== 'draw' && mode !== 'delete'}
                  onClick={() => {
                    playSfx('ui_click');
                    setDrawTool(id);
                  }}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div className="map-editor-paint-slot">
            {mode === 'draw' ? (
              <>
                <div className="map-editor-section map-editor-section--compact">
                  <div className="map-editor-label">Категория</div>
                  <div className="map-editor-cats">
                    {CATEGORIES.map((c) => (
                      <button
                        key={c}
                        type="button"
                        className={`map-editor-chip${category === c ? ' is-active' : ''}`}
                        onClick={() => {
                          playSfx('ui_click');
                          setCategory(c);
                        }}
                      >
                        {CATEGORY_LABELS[c]}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="map-editor-section">
                  <div className="map-editor-label">
                    Тайл: {brushDef?.label ?? brush}
                    {brushDef?.hint ? ` — ${brushDef.hint}` : ''}
                  </div>
                  <div className="map-editor-palette">
                    {palette.map((g) => (
                      <button
                        key={g.glyph}
                        type="button"
                        title={`${g.label}${g.hint ? ` (${g.hint})` : ''}`}
                        className={`map-editor-tile${brush === g.glyph ? ' is-active' : ''}`}
                        style={{ background: g.color }}
                        onClick={() => {
                          playSfx('ui_click');
                          setBrush(g.glyph);
                        }}
                      >
                        <span className="map-editor-tile-glyph">{g.glyph}</span>
                        <span className="map-editor-tile-name">{g.label}</span>
                      </button>
                    ))}
                  </div>
                </div>
              </>
            ) : (
              <p className="map-editor-hint map-editor-paint-placeholder">
                {mode === 'select' && 'Клик — свойства справа. Копия в пул — кнопка в инспекторе.'}
                {mode === 'move' && 'Зажми объект и перетащи. Esc — отмена.'}
                {mode === 'delete' && drawTool === 'brush' && 'Кисть — зажми и проведи, чтобы стереть клетки в пол.'}
                {mode === 'delete' && drawTool === 'rect' && 'Прямоугольник — выдели область для очистки.'}
                {mode === 'delete' && drawTool === 'fill' && 'Заливка — убери связанную область одного тайла.'}
              </p>
            )}
          </div>
        </aside>

        {poolOpen && (
        <aside className="map-editor-pool-bar">
          <div className="map-editor-pool-bar-head">
            <div className="map-editor-label">Пул ({stash.items.length})</div>
            <button
              type="button"
              className="map-editor-pool-close"
              title="Скрыть пул (P)"
              onClick={() => {
                playSfx('ui_click');
                setPoolOpen(false);
              }}
            >
              ×
            </button>
          </div>
          <p className="map-editor-hint">Копии с сохранением свойств. Карта не меняется.</p>
          <div className="map-editor-pool-actions">
            <button type="button" className="map-editor-btn" onClick={copyAllCurrentMap}>
              С карты
            </button>
            <button type="button" className="map-editor-btn" onClick={() => void copyAllMaps()}>
              Все карты
            </button>
            <button
              type="button"
              className={`map-editor-chip${poolFilterMap ? ' is-active' : ''}`}
              onClick={() => setPoolFilterMap((v) => !v)}
            >
              Эта карта
            </button>
          </div>
          <ul className="map-editor-pool-list">
            {poolItems.length === 0 && <li className="map-editor-pool-empty">Пул пуст</li>}
            {poolItems.map((item) => (
              <li
                key={item.id}
                className={`map-editor-pool-item${poolPickId === item.id ? ' is-active' : ''}`}
              >
                <button
                  type="button"
                  className="map-editor-pool-main"
                  onClick={() => restorePoolItem(item)}
                >
                  <span className="map-editor-pool-glyph">{item.glyph}</span>
                  <span className="map-editor-pool-text">
                    <strong>{item.label}</strong>
                    <span>
                      {mapLabels[item.originMapId] ?? item.originMapId} @ {item.originX},
                      {item.originY}
                    </span>
                    {item.summary && (
                      <span className="map-editor-pool-summary">{item.summary}</span>
                    )}
                  </span>
                </button>
                <button
                  type="button"
                  className="map-editor-pool-del"
                  title="Удалить из пула"
                  onClick={() => deletePoolItem(item.id)}
                >
                  ×
                </button>
              </li>
            ))}
          </ul>
          {stash.items.length > 0 && (
            <button type="button" className="map-editor-btn map-editor-btn--ghost" onClick={clearPool}>
              Очистить
            </button>
          )}
        </aside>
        )}

        <main
          ref={canvasWrapRef}
          className={`map-editor-canvas-wrap${isPanning ? ' is-panning' : ''}`}
          onMouseDown={beginCanvasPan}
          onContextMenu={(e) => e.preventDefault()}
        >
          {loading ? (
            <div className="map-editor-status">Загрузка…</div>
          ) : (
            <div
              className="map-editor-grid"
              style={{
                gridTemplateColumns: `repeat(${w}, ${CELL_PX}px)`,
                gridTemplateRows: `repeat(${h}, ${CELL_PX}px)`,
                cursor: isPanning
                  ? 'grabbing'
                  : exitPick
                    ? 'crosshair'
                    : mode === 'select'
                      ? 'crosshair'
                      : mode === 'move'
                        ? held
                          ? 'grabbing'
                          : 'grab'
                        : mode === 'delete'
                          ? 'not-allowed'
                          : 'cell',
              }}
              onMouseLeave={() => setHover(null)}
            >
              {lines.map((row, y) =>
                row.split('').map((ch, x) => {
                  const def = GLYPH_BY_CHAR[ch];
                  const isSel = selected?.x === x && selected?.y === y;
                  const isHov = hover?.x === x && hover?.y === y;
                  const isDrop = held && dropTarget?.x === x && dropTarget?.y === y;
                  const dropOk = isDrop && canPlaceAt(held.glyph, ch);
                  const isExitMarker = exitMarker?.x === x && exitMarker?.y === y;
                  const isExitHover = exitPick && hover?.x === x && hover?.y === y;
                  const isExitPreview = isExitHover && isValidExitCell(ch);
                  const isExitBlocked = isExitHover && !isValidExitCell(ch);
                  return (
                    <div
                      key={`${x},${y}`}
                      className={`map-editor-cell${isSel ? ' is-selected' : ''}${isHov ? ' is-hover' : ''}${isDrop ? (dropOk ? ' is-drop-ok' : ' is-drop-bad') : ''}${isExitMarker ? ' is-exit-marker' : ''}${isExitPreview ? ' is-exit-preview' : ''}${isExitBlocked ? ' is-exit-blocked' : ''}`}
                      style={{ background: def?.color ?? '#222', width: CELL_PX, height: CELL_PX }}
                      onMouseDown={(e) => onCellDown(x, y, e)}
                      onMouseEnter={() => onCellEnter(x, y)}
                      onMouseUp={() => onCellUp(x, y)}
                      title={`${x},${y} ${def?.label ?? ch}`}
                    >
                      <span>{ch === '.' ? '' : ch}</span>
                      {isExitMarker && <span className="map-editor-cell-exit">S</span>}
                      {isExitPreview && <span className="map-editor-cell-exit is-preview">S</span>}
                      {isDrop && held && (
                        <span className="map-editor-cell-ghost">{held.glyph}</span>
                      )}
                    </div>
                  );
                }),
              )}
            </div>
          )}
        </main>

        <aside className="map-editor-right">
          {inspect && selectedCh !== null && (
            <div className="map-editor-section map-editor-inspect">
              <div className="map-editor-label">Объект @ {selected!.x},{selected!.y}</div>
              <div className="map-editor-inspect-header">
                <MapEditorCellPreview glyph={selectedCh} mapId={mapId} size={88} />
                <div className="map-editor-inspect-headtext">
                  <div className="map-editor-inspect-title">{inspect.label}</div>
                  {inspect.hint && <p className="map-editor-hint">{inspect.hint}</p>}
                </div>
              </div>
              <dl className="map-editor-props">
                {inspect.properties.map((p) => (
                  <div key={p.key} className="map-editor-prop">
                    <dt>{p.key}</dt>
                    <dd>{p.value}</dd>
                  </div>
                ))}
              </dl>

              {selected && selectedCh && isStashable(selectedCh) && (
                <button
                  type="button"
                  className="map-editor-btn map-editor-btn--primary"
                  onClick={() => copyToPoolAt(selected.x, selected.y)}
                >
                  Копировать в пул
                </button>
              )}

              {selectedCh === 'D' && (
                <div className="map-editor-door-edit">
                  <div className="map-editor-label">Связь двери зоны</div>
                  <p className="map-editor-hint">
                    1) Выбери целевую карту → 2) «Указать выход» → кликни клетку пола на ней.
                    Взгляд партии подставится автоматически.
                  </p>
                  <label className="map-editor-field">
                    Куда (целевая карта)
                    <select
                      value={doorLink?.to ?? ''}
                      onChange={(e) => updateDoor({ to: e.target.value })}
                    >
                      <option value="">— не настроена —</option>
                      {registry.map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.label}
                        </option>
                      ))}
                    </select>
                  </label>

                  {doorLink?.to && (
                    <div className="map-editor-door-summary">
                      <span>Выход:</span>
                      <strong>
                        {mapLabels[doorLink.to] ?? doorLink.to} @ {doorLink.exitX},{doorLink.exitY}
                      </strong>
                      <span>{FACING_LABELS[doorLink.exitFacing]}</span>
                    </div>
                  )}

                  <div className="map-editor-door-actions">
                    <button
                      type="button"
                      className="map-editor-btn map-editor-btn--primary"
                      disabled={!doorLink?.to}
                      onClick={() => void beginExitPick()}
                    >
                      Указать выход на карте →
                    </button>
                    <button
                      type="button"
                      className="map-editor-btn"
                      disabled={!doorLink?.to}
                      onClick={jumpToExit}
                    >
                      Показать выход
                    </button>
                    <button
                      type="button"
                      className="map-editor-btn"
                      disabled={!doorLink?.to}
                      onClick={openTargetMap}
                    >
                      Открыть целевую карту
                    </button>
                  </div>

                  <details className="map-editor-door-manual">
                    <summary>Координаты вручную</summary>
                    <label className="map-editor-field">
                      Exit X
                      <input
                        type="number"
                        value={doorLink?.exitX ?? 1}
                        onChange={(e) => updateDoor({ exitX: Number(e.target.value) })}
                      />
                    </label>
                    <label className="map-editor-field">
                      Exit Y
                      <input
                        type="number"
                        value={doorLink?.exitY ?? 1}
                        onChange={(e) => updateDoor({ exitY: Number(e.target.value) })}
                      />
                    </label>
                    <label className="map-editor-field">
                      Взгляд
                      <select
                        value={doorLink?.exitFacing ?? 1}
                        onChange={(e) => updateDoor({ exitFacing: Number(e.target.value) as Facing })}
                      >
                        {([0, 1, 2, 3] as Facing[]).map((f) => (
                          <option key={f} value={f}>
                            {FACING_LABELS[f]}
                          </option>
                        ))}
                      </select>
                    </label>
                  </details>

                  <button type="button" className="settings-item" onClick={clearDoor}>
                    Сбросить связь
                  </button>
                </div>
              )}

              {selectedCh === '!' && (
                <div className="map-editor-door-edit">
                  <div className="map-editor-label">Связь рычага</div>
                  <p className="map-editor-hint">
                    «Указать стену» → кликни клетку тайной стены (_) на этой же карте.
                  </p>
                  {leverLink ? (
                    <div className="map-editor-door-summary">
                      <span>Стена:</span>
                      <strong>
                        {leverLink.wallX},{leverLink.wallY}
                      </strong>
                    </div>
                  ) : (
                    <p className="map-editor-hint">Связь не настроена.</p>
                  )}
                  <div className="map-editor-door-actions">
                    <button
                      type="button"
                      className="map-editor-btn map-editor-btn--primary"
                      onClick={beginWallPick}
                    >
                      Указать стену →
                    </button>
                    <button
                      type="button"
                      className="map-editor-btn"
                      disabled={!leverLink}
                      onClick={jumpToWall}
                    >
                      Показать стену
                    </button>
                  </div>
                  <button type="button" className="settings-item" onClick={clearLever}>
                    Сбросить связь
                  </button>
                </div>
              )}
            </div>
          )}

          {!inspect && (
            <div className="map-editor-section">
              <p className="map-editor-hint">Выбери клетку — тайл и свойства появятся здесь.</p>
            </div>
          )}
        </aside>
      </div>

      <footer className="map-editor-bottom">
        <div className="map-editor-bottom-panel">
          <div className="map-editor-label">Двери на карте ({doorCells.length})</div>
          <ul className="map-editor-door-list map-editor-door-list--horizontal">
            {doorCells.length === 0 && <li>— нет D —</li>}
            {doorCells.map((d) => {
              const key = `${d.x},${d.y}`;
              const link = meta.doors[key];
              return (
                <li key={key}>
                  <button
                    type="button"
                    className="map-editor-linkish"
                    onClick={() => {
                      setMode('select');
                      setSelected({ x: d.x, y: d.y });
                    }}
                  >
                    D {d.x},{d.y}
                    {link ? ` → ${mapLabels[link.to] ?? link.to} @ ${link.exitX},${link.exitY}` : ' (нет связи)'}
                  </button>
                  {link && (
                    <button
                      type="button"
                      className="map-editor-linkish map-editor-door-jump"
                      title="Показать выход на целевой карте"
                      onClick={() => {
                        playSfx('ui_click');
                        pendingExitJump.current = { x: link.exitX, y: link.exitY };
                        focusMapTab(link.to);
                        setStatus(`Выход двери ${d.x},${d.y} на «${mapLabels[link.to] ?? link.to}»`);
                      }}
                    >
                      ⇢
                    </button>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
        <div className="map-editor-bottom-panel">
          <div className="map-editor-label">Рычаги на карте ({leverCells.length})</div>
          <ul className="map-editor-door-list map-editor-door-list--horizontal">
            {leverCells.length === 0 && <li>— нет ! —</li>}
            {leverCells.map((d) => {
              const key = `${d.x},${d.y}`;
              const link = meta.levers?.[key];
              return (
                <li key={key}>
                  <button
                    type="button"
                    className="map-editor-linkish"
                    onClick={() => {
                      setMode('select');
                      setSelected({ x: d.x, y: d.y });
                    }}
                  >
                    ! {d.x},{d.y}
                    {link ? ` → _ @ ${link.wallX},${link.wallY}` : ' (нет связи)'}
                  </button>
                  {link && (
                    <button
                      type="button"
                      className="map-editor-linkish map-editor-door-jump"
                      title="Показать тайную стену"
                      onClick={() => {
                        playSfx('ui_click');
                        setSelected({ x: link.wallX, y: link.wallY });
                        setStatus(`Стена рычага ${d.x},${d.y} @ ${link.wallX},${link.wallY}`);
                      }}
                    >
                      ⇢
                    </button>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
        <div className="map-editor-bottom-panel">
          <div className="map-editor-label">
            Проверки
            {errorCount > 0 && <span className="map-editor-bottom-badge error">{errorCount} ошиб.</span>}
            {warnCount > 0 && <span className="map-editor-bottom-badge warn">{warnCount} предупр.</span>}
          </div>
          <ul className="map-editor-issues map-editor-issues--compact">
            {issues.length === 0 && <li className="ok">Ошибок нет</li>}
            {issues.map((i, idx) => (
              <li key={idx} className={i.level}>
                {i.level === 'error' ? '✕' : '!'} {i.text}
              </li>
            ))}
          </ul>
        </div>
      </footer>
      </div>

      {showCreate && (
        <div className="map-editor-modal-backdrop" onClick={() => setShowCreate(false)}>
          <div className="map-editor-modal" onClick={(e) => e.stopPropagation()}>
            <h3>Новая карта</h3>
            <label className="map-editor-field">
              ID (файл)
              <input
                value={newMapId}
                onChange={(e) => setNewMapId(e.target.value)}
                placeholder="m1-my-zone"
              />
            </label>
            <label className="map-editor-field">
              Название
              <input value={newMapLabel} onChange={(e) => setNewMapLabel(e.target.value)} />
            </label>
            <div className="map-editor-label">Пресет размера</div>
            <div className="map-editor-tools">
              {(Object.keys(MAP_SIZE_PRESETS) as MapSizePreset[]).map((key) => (
                <button
                  key={key}
                  type="button"
                  className={`map-editor-chip${newMapW === MAP_SIZE_PRESETS[key].width && newMapH === MAP_SIZE_PRESETS[key].height ? ' is-active' : ''}`}
                  onClick={() => applyPreset(key, 'create')}
                >
                  {MAP_SIZE_PRESETS[key].label}
                </button>
              ))}
            </div>
            <div className="map-editor-size-row">
              <label className="map-editor-field">
                Ширина
                <input
                  type="number"
                  min={5}
                  max={120}
                  value={newMapW}
                  onChange={(e) => setNewMapW(Number(e.target.value))}
                />
              </label>
              <label className="map-editor-field">
                Высота
                <input
                  type="number"
                  min={5}
                  max={120}
                  value={newMapH}
                  onChange={(e) => setNewMapH(Number(e.target.value))}
                />
              </label>
            </div>
            <p className="map-editor-hint">Создаётся комната со стенами и S в центре.</p>
            <div className="map-editor-modal-actions">
              <button type="button" className="settings-item" onClick={() => setShowCreate(false)}>
                Отмена
              </button>
              <button type="button" className="settings-item settings-item--test" onClick={() => void createMap()}>
                Создать
              </button>
            </div>
          </div>
        </div>
      )}

      {showResize && (
        <div className="map-editor-modal-backdrop" onClick={() => setShowResize(false)}>
          <div className="map-editor-modal" onClick={(e) => e.stopPropagation()}>
            <h3>Размер карты</h3>
            <p className="map-editor-hint">
              Текущий: {w}×{h}. Уменьшение обрезает правый нижний угол. Новые клетки — стена #.
            </p>
            <div className="map-editor-label">Пресет</div>
            <div className="map-editor-tools">
              {(Object.keys(MAP_SIZE_PRESETS) as MapSizePreset[]).map((key) => (
                <button
                  key={key}
                  type="button"
                  className={`map-editor-chip${resizeW === MAP_SIZE_PRESETS[key].width && resizeH === MAP_SIZE_PRESETS[key].height ? ' is-active' : ''}`}
                  onClick={() => applyPreset(key, 'resize')}
                >
                  {MAP_SIZE_PRESETS[key].label}
                </button>
              ))}
            </div>
            <div className="map-editor-size-row">
              <label className="map-editor-field">
                Ширина
                <input
                  type="number"
                  min={5}
                  max={120}
                  value={resizeW}
                  onChange={(e) => setResizeW(Number(e.target.value))}
                />
              </label>
              <label className="map-editor-field">
                Высота
                <input
                  type="number"
                  min={5}
                  max={120}
                  value={resizeH}
                  onChange={(e) => setResizeH(Number(e.target.value))}
                />
              </label>
            </div>
            <div className="map-editor-modal-actions">
              <button type="button" className="settings-item" onClick={() => setShowResize(false)}>
                Отмена
              </button>
              <button
                type="button"
                className="settings-item settings-item--test"
                onClick={() => {
                  if (
                    (resizeW < w || resizeH < h) &&
                    !window.confirm('Уменьшение обрежет карту. Продолжить?')
                  ) {
                    return;
                  }
                  applyResize(resizeW, resizeH);
                }}
              >
                Применить
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

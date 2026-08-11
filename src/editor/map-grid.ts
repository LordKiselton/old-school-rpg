/** Pure grid helpers for the map editor (paint / fill / validate). */

import { GLYPH_BY_CHAR, type EditorCategory } from './glyphs';

/** Blocks movement for connectivity. `_` secret walls are omitted — they open
 *  via levers, so rooms behind them must still count as reachable in the editor. */
const WALLISH = new Set('#H*^@&%|~:!');

export function splitLines(text: string): string[] {
  return text.replace(/\r\n/g, '\n').replace(/\n$/, '').split('\n').filter((l) => l.length > 0);
}

export function joinLines(lines: string[]): string {
  return `${lines.join('\n')}\n`;
}

export function cloneGrid(lines: string[]): string[] {
  return lines.map((l) => l);
}

export function ensureRect(lines: string[]): string[] {
  if (lines.length === 0) return ['###', '#.#', '###'];
  const w = Math.max(...lines.map((l) => l.length));
  return lines.map((l) => (l.length >= w ? l : l + '#'.repeat(w - l.length)));
}

export function getCell(lines: string[], x: number, y: number): string {
  if (y < 0 || y >= lines.length || x < 0 || x >= lines[y]!.length) return '#';
  return lines[y]![x]!;
}

export function setCell(lines: string[], x: number, y: number, ch: string): string[] {
  const next = cloneGrid(lines);
  if (y < 0 || y >= next.length || x < 0 || x >= next[y]!.length) return next;
  const row = next[y]!;
  next[y] = row.slice(0, x) + ch + row.slice(x + 1);
  return next;
}

export function paintBrush(
  lines: string[],
  x: number,
  y: number,
  ch: string,
): string[] {
  return setCell(lines, x, y, ch);
}

export function paintRect(
  lines: string[],
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  ch: string,
): string[] {
  const minX = Math.min(x0, x1);
  const maxX = Math.max(x0, x1);
  const minY = Math.min(y0, y1);
  const maxY = Math.max(y0, y1);
  let next = lines;
  for (let y = minY; y <= maxY; y++) {
    for (let x = minX; x <= maxX; x++) {
      next = setCell(next, x, y, ch);
    }
  }
  return next;
}

/** Flood-fill from (x,y) replacing connected cells of the same glyph. */
export function floodFill(lines: string[], x: number, y: number, ch: string): string[] {
  const target = getCell(lines, x, y);
  if (target === ch) return lines;
  const w = lines[0]?.length ?? 0;
  const h = lines.length;
  const next = cloneGrid(lines);
  const q: [number, number][] = [[x, y]];
  const seen = new Set<number>();
  while (q.length) {
    const [cx, cy] = q.pop()!;
    if (cx < 0 || cy < 0 || cx >= w || cy >= h) continue;
    const key = cy * w + cx;
    if (seen.has(key)) continue;
    seen.add(key);
    if (next[cy]![cx] !== target) continue;
    next[cy] = next[cy]!.slice(0, cx) + ch + next[cy]!.slice(cx + 1);
    q.push([cx + 1, cy], [cx - 1, cy], [cx, cy + 1], [cx, cy - 1]);
  }
  return next;
}

export interface MapIssue {
  level: 'error' | 'warn';
  text: string;
}

export function validateMap(lines: string[], meta?: import('./map-meta').MapMetaFile): MapIssue[] {
  const issues: MapIssue[] = [];
  if (lines.length === 0) {
    issues.push({ level: 'error', text: 'Карта пуста.' });
    return issues;
  }
  const w = lines[0]!.length;
  for (let i = 0; i < lines.length; i++) {
    if (lines[i]!.length !== w) {
      issues.push({ level: 'error', text: `Строка ${i + 1}: длина ${lines[i]!.length}, ожидается ${w}.` });
    }
  }
  const floor = new Set<string>();
  const doors: { ch: string; x: number; y: number }[] = [];
  const levers: { x: number; y: number }[] = [];
  let starts = 0;
  let startKey: string | null = null;
  for (let y = 0; y < lines.length; y++) {
    for (let x = 0; x < lines[y]!.length; x++) {
      const c = lines[y]![x]!;
      if (c === '!') levers.push({ x, y });
      if (WALLISH.has(c)) continue;
      floor.add(`${x},${y}`);
      if (c === 'S') {
        starts += 1;
        startKey = `${x},${y}`;
      }
      if (c === 'D' || c === 'Q' || c === '=') doors.push({ ch: c, x, y });
    }
  }
  if (starts === 0) issues.push({ level: 'warn', text: 'Нет клетки старта S — playtest некуда ставить партию.' });
  if (starts > 1) issues.push({ level: 'error', text: `Стартов S: ${starts} (нужен ровно один).` });

  if (floor.size > 0) {
    const origin = startKey ?? (doors[0] ? `${doors[0].x},${doors[0].y}` : [...floor][0]!);
    const [ox, oy] = origin.split(',').map(Number) as [number, number];
    const seen = new Set<string>();
    const q: [number, number][] = [[ox, oy]];
    seen.add(origin);
    while (q.length) {
      const [cx, cy] = q.pop()!;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
        const n = `${cx + dx},${cy + dy}`;
        if (floor.has(n) && !seen.has(n)) {
          seen.add(n);
          q.push([cx + dx, cy + dy]);
        }
      }
    }
    const unreachable = floor.size - seen.size;
    if (unreachable > 0) {
      issues.push({ level: 'error', text: `Недостижимых клеток пола: ${unreachable}.` });
    }
    for (const d of doors) {
      if (!seen.has(`${d.x},${d.y}`)) {
        issues.push({ level: 'error', text: `Дверь ${d.ch} @ ${d.x},${d.y} недоступна.` });
      }
    }
  }

  if (meta) {
    for (const lev of levers) {
      const key = `${lev.x},${lev.y}`;
      const link = meta.levers?.[key];
      if (!link) {
        issues.push({ level: 'warn', text: `Рычаг ! @ ${lev.x},${lev.y} без связи со стеной.` });
        continue;
      }
      const wallCh = getCell(lines, link.wallX, link.wallY);
      if (wallCh !== '_') {
        issues.push({
          level: 'warn',
          text: `Рычаг ! @ ${lev.x},${lev.y} → ${link.wallX},${link.wallY} не тайная стена (_), там «${wallCh}».`,
        });
      }
    }
  }

  return issues;
}

export const MAP_SIZE_PRESETS = {
  small: { width: 27, height: 18, label: 'Малая (27×18)' },
  medium: { width: 39, height: 28, label: 'Средняя (39×28)' },
  large: { width: 51, height: 38, label: 'Большая (51×38)' },
} as const;

export type MapSizePreset = keyof typeof MAP_SIZE_PRESETS;

/** Empty bordered room with S in the center. */
export function createEmptyMap(width: number, height: number): string[] {
  const w = Math.max(5, width);
  const h = Math.max(5, height);
  const lines: string[] = [];
  for (let y = 0; y < h; y++) {
    let row = '';
    for (let x = 0; x < w; x++) {
      const border = x === 0 || y === 0 || x === w - 1 || y === h - 1;
      row += border ? '#' : '.';
    }
    lines.push(row);
  }
  const sx = Math.floor(w / 2);
  const sy = Math.floor(h / 2);
  return setCell(lines, sx, sy, 'S');
}

/** Grow or shrink map; new cells filled with `fill` (default wall). */
export function resizeMap(
  lines: string[],
  newW: number,
  newH: number,
  fill = '#',
): string[] {
  const rect = ensureRect(lines);
  const oldH = rect.length;
  const oldW = rect[0]?.length ?? 0;
  const w = Math.max(5, newW);
  const h = Math.max(5, newH);
  const out: string[] = [];
  for (let y = 0; y < h; y++) {
    let row = '';
    for (let x = 0; x < w; x++) {
      row += y < oldH && x < oldW ? rect[y]![x]! : fill;
    }
    out.push(row);
  }
  return out;
}

export function findCells(lines: string[], glyphs: string): { x: number; y: number; ch: string }[] {
  const set = new Set(glyphs);
  const out: { x: number; y: number; ch: string }[] = [];
  for (let y = 0; y < lines.length; y++) {
    for (let x = 0; x < lines[y]!.length; x++) {
      const ch = lines[y]![x]!;
      if (set.has(ch)) out.push({ x, y, ch });
    }
  }
  return out;
}

/** Census of placeable content (excludes walls/floor/tall walls; tracks S separately). */
export interface MapObjectCounts {
  byCategory: Partial<Record<EditorCategory, number>>;
  byGlyph: Record<string, number>;
  startCount: number;
  total: number;
}

export function countMapObjects(lines: string[]): MapObjectCounts {
  const byCategory: Partial<Record<EditorCategory, number>> = {};
  const byGlyph: Record<string, number> = {};
  let startCount = 0;
  let total = 0;
  for (let y = 0; y < lines.length; y++) {
    const row = lines[y]!;
    for (let x = 0; x < row.length; x++) {
      const ch = row[x]!;
      if (ch === 'S') {
        startCount += 1;
        byGlyph.S = (byGlyph.S ?? 0) + 1;
        total += 1;
        continue;
      }
      const def = GLYPH_BY_CHAR[ch];
      if (!def || def.category === 'geometry') continue;
      byCategory[def.category] = (byCategory[def.category] ?? 0) + 1;
      byGlyph[ch] = (byGlyph[ch] ?? 0) + 1;
      total += 1;
    }
  }
  return { byCategory, byGlyph, startCount, total };
}

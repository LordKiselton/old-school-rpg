/**
 * Dev-only Vite plugin: list / load / save dungeon ASCII maps + door meta JSON.
 * Endpoints are only registered in `vite` (not production preview without --mode).
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import type { Plugin } from 'vite';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { createEmptyMap, joinLines } from '../src/editor/map-grid';
import {
  mapFileToV2,
  mapIdToV2,
  rewriteMetaIdsToV2,
  v2LabelFrom,
} from '../src/editor/map-duplicate';
import { parseMeta, type MapMetaFile } from '../src/editor/map-meta';

const MAPS_DIR = resolve(process.cwd(), 'src/world/maps');
const REGISTRY_PATH = join(MAPS_DIR, 'editor-registry.json');
const STASH_PATH = join(MAPS_DIR, 'editor-stash.json');

export interface EditorMapEntry {
  id: string;
  file: string;
  label: string;
}

interface EditorRegistry {
  maps: EditorMapEntry[];
}

const ID_RE = /^[a-z0-9][a-z0-9-]{0,47}$/;

function readRegistry(): EditorRegistry {
  if (!existsSync(REGISTRY_PATH)) {
    return { maps: [] };
  }
  try {
    const raw = JSON.parse(readFileSync(REGISTRY_PATH, 'utf8')) as EditorRegistry;
    if (!Array.isArray(raw.maps)) return { maps: [] };
    return raw;
  } catch {
    return { maps: [] };
  }
}

function writeRegistry(reg: EditorRegistry): void {
  writeFileSync(REGISTRY_PATH, `${JSON.stringify(reg, null, 2)}\n`, 'utf8');
}

function readStash(): unknown {
  if (!existsSync(STASH_PATH)) return { version: 1, items: [] };
  try {
    return JSON.parse(readFileSync(STASH_PATH, 'utf8'));
  } catch {
    return { version: 1, items: [] };
  }
}

function writeStash(body: unknown): void {
  mkdirSync(MAPS_DIR, { recursive: true });
  writeFileSync(STASH_PATH, `${JSON.stringify(body, null, 2)}\n`, 'utf8');
}

function entryForId(id: string): EditorMapEntry | undefined {
  return readRegistry().maps.find((m) => m.id === id);
}

function mapTxtPath(id: string): string | null {
  const entry = entryForId(id);
  if (!entry) return null;
  return join(MAPS_DIR, `${entry.file}.txt`);
}

function mapMetaPath(id: string): string | null {
  const entry = entryForId(id);
  if (!entry) return null;
  return join(MAPS_DIR, `${entry.file}.meta.json`);
}

function readBody(req: IncomingMessage): Promise<string> {
  return new Promise((resolveBody, reject) => {
    const chunks: Buffer[] = [];
    req.on('data', (c) => chunks.push(Buffer.isBuffer(c) ? c : Buffer.from(c)));
    req.on('end', () => resolveBody(Buffer.concat(chunks).toString('utf8')));
    req.on('error', reject);
  });
}

function sendJson(res: ServerResponse, status: number, body: unknown) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(JSON.stringify(body));
}

function handle(
  req: IncomingMessage,
  res: ServerResponse,
  next: () => void,
): boolean {
  const url = req.url ?? '';
  if (!url.startsWith('/__map-editor')) return false;

  if (req.method === 'OPTIONS') {
    res.statusCode = 204;
    res.end();
    return true;
  }

  if (url === '/__map-editor/registry' && req.method === 'GET') {
    sendJson(res, 200, readRegistry());
    return true;
  }

  if (url === '/__map-editor/list' && req.method === 'GET') {
    const reg = readRegistry();
    const maps = reg.maps.map((m) => {
      const p = join(MAPS_DIR, `${m.file}.txt`);
      return { id: m.id, label: m.label, exists: existsSync(p) };
    });
    sendJson(res, 200, { maps });
    return true;
  }

  if (url === '/__map-editor/load-all' && req.method === 'GET') {
    const out: Record<string, { text: string; meta: unknown }> = {};
    for (const m of readRegistry().maps) {
      const txtPath = join(MAPS_DIR, `${m.file}.txt`);
      if (!existsSync(txtPath)) continue;
      const text = readFileSync(txtPath, 'utf8');
      const metaPath = join(MAPS_DIR, `${m.file}.meta.json`);
      let meta: unknown = { doors: {} };
      if (existsSync(metaPath)) {
        try {
          meta = JSON.parse(readFileSync(metaPath, 'utf8'));
        } catch {
          meta = { doors: {} };
        }
      }
      out[m.id] = { text, meta };
    }
    sendJson(res, 200, { maps: out });
    return true;
  }

  if (url.startsWith('/__map-editor/load?') || url === '/__map-editor/load') {
    if (req.method !== 'GET') {
      sendJson(res, 405, { error: 'GET only' });
      return true;
    }
    const id = new URL(url, 'http://local').searchParams.get('id') ?? '';
    const txtPath = mapTxtPath(id);
    if (!txtPath || !existsSync(txtPath)) {
      sendJson(res, 404, { error: `Unknown or missing map: ${id}` });
      return true;
    }
    const text = readFileSync(txtPath, 'utf8');
    const metaPath = mapMetaPath(id)!;
    let meta: unknown = { doors: {} };
    if (existsSync(metaPath)) {
      try {
        meta = JSON.parse(readFileSync(metaPath, 'utf8'));
      } catch {
        meta = { doors: {} };
      }
    }
    sendJson(res, 200, { id, text, meta });
    return true;
  }

  if (url === '/__map-editor/save' && req.method === 'POST') {
    void (async () => {
      try {
        const raw = await readBody(req);
        const body = JSON.parse(raw) as {
          id?: string;
          text?: string;
          meta?: unknown;
        };
        const id = body.id ?? '';
        const txtPath = mapTxtPath(id);
        if (!txtPath) {
          sendJson(res, 400, { error: `Unknown map id: ${id}` });
          return;
        }
        if (typeof body.text !== 'string' || body.text.length === 0) {
          sendJson(res, 400, { error: 'Missing text' });
          return;
        }
        const text = body.text.replace(/\r\n/g, '\n').replace(/\n?$/, '\n');
        mkdirSync(dirname(txtPath), { recursive: true });
        writeFileSync(txtPath, text, 'utf8');
        const metaPath = mapMetaPath(id)!;
        const meta = body.meta ?? { doors: {} };
        writeFileSync(metaPath, `${JSON.stringify(meta, null, 2)}\n`, 'utf8');
        sendJson(res, 200, { ok: true, id, path: txtPath });
      } catch (e) {
        sendJson(res, 500, { error: String(e) });
      }
    })();
    return true;
  }

  if (url === '/__map-editor/duplicate' && req.method === 'POST') {
    void (async () => {
      try {
        const raw = await readBody(req);
        const body = JSON.parse(raw) as { sourceId?: string };
        const sourceId = (body.sourceId ?? '').trim();
        const source = entryForId(sourceId);
        if (!source) {
          sendJson(res, 400, { error: `Unknown map id: ${sourceId}` });
          return;
        }
        const srcTxt = mapTxtPath(sourceId);
        const srcMeta = mapMetaPath(sourceId);
        if (!srcTxt || !existsSync(srcTxt)) {
          sendJson(res, 404, { error: `Missing source file for ${sourceId}` });
          return;
        }

        const targetId = mapIdToV2(sourceId);
        const targetFile = mapFileToV2(source.file);
        const targetLabel = v2LabelFrom(source.label);

        if (!ID_RE.test(targetId) || !ID_RE.test(targetFile)) {
          sendJson(res, 400, { error: `Invalid v2 id/file for ${sourceId}` });
          return;
        }

        const reg = readRegistry();
        if (reg.maps.some((m) => m.id === targetId)) {
          sendJson(res, 400, { error: `Карта «${targetId}» уже существует` });
          return;
        }
        const dstTxt = join(MAPS_DIR, `${targetFile}.txt`);
        if (existsSync(dstTxt)) {
          sendJson(res, 400, { error: `Файл ${targetFile}.txt уже есть на диске` });
          return;
        }

        const text = readFileSync(srcTxt, 'utf8');
        let meta: MapMetaFile = { doors: {} };
        if (srcMeta && existsSync(srcMeta)) {
          try {
            meta = parseMeta(JSON.parse(readFileSync(srcMeta, 'utf8')));
          } catch {
            meta = { doors: {} };
          }
        }
        meta = rewriteMetaIdsToV2(meta);

        mkdirSync(MAPS_DIR, { recursive: true });
        writeFileSync(dstTxt, text.replace(/\r\n/g, '\n').replace(/\n?$/, '\n'), 'utf8');
        writeFileSync(
          join(MAPS_DIR, `${targetFile}.meta.json`),
          `${JSON.stringify(meta, null, 2)}\n`,
          'utf8',
        );

        reg.maps.push({ id: targetId, file: targetFile, label: targetLabel });
        writeRegistry(reg);

        sendJson(res, 200, {
          ok: true,
          sourceId,
          targetId,
          targetFile,
          label: targetLabel,
          registry: reg,
        });
      } catch (e) {
        sendJson(res, 500, { error: String(e) });
      }
    })();
    return true;
  }

  if (url === '/__map-editor/create' && req.method === 'POST') {
    void (async () => {
      try {
        const raw = await readBody(req);
        const body = JSON.parse(raw) as {
          id?: string;
          label?: string;
          width?: number;
          height?: number;
        };
        const id = (body.id ?? '').trim().toLowerCase();
        const label = (body.label ?? '').trim() || id;
        const width = Math.min(120, Math.max(5, Number(body.width) || 39));
        const height = Math.min(120, Math.max(5, Number(body.height) || 28));

        if (!ID_RE.test(id)) {
          sendJson(res, 400, {
            error: 'id: латиница, цифры, дефис; от 2 до 48 символов (напр. m1-test)',
          });
          return;
        }

        const reg = readRegistry();
        if (reg.maps.some((m) => m.id === id)) {
          sendJson(res, 400, { error: `Карта «${id}» уже существует` });
          return;
        }
        const file = id;
        const txtPath = join(MAPS_DIR, `${file}.txt`);
        if (existsSync(txtPath)) {
          sendJson(res, 400, { error: `Файл ${file}.txt уже есть на диске` });
          return;
        }

        const lines = createEmptyMap(width, height);
        const text = joinLines(lines);
        mkdirSync(MAPS_DIR, { recursive: true });
        writeFileSync(txtPath, text, 'utf8');
        writeFileSync(join(MAPS_DIR, `${file}.meta.json`), '{ "doors": {} }\n', 'utf8');

        reg.maps.push({ id, file, label });
        writeRegistry(reg);

        sendJson(res, 200, { ok: true, id, label, width, height });
      } catch (e) {
        sendJson(res, 500, { error: String(e) });
      }
    })();
    return true;
  }

  if (url === '/__map-editor/stash' && req.method === 'GET') {
    sendJson(res, 200, readStash());
    return true;
  }

  if (url === '/__map-editor/stash' && req.method === 'POST') {
    void (async () => {
      try {
        const raw = await readBody(req);
        const body = JSON.parse(raw) as unknown;
        writeStash(body);
        sendJson(res, 200, { ok: true });
      } catch (e) {
        sendJson(res, 500, { error: String(e) });
      }
    })();
    return true;
  }

  sendJson(res, 404, { error: 'Not found' });
  return true;
}

export function mapEditorApi(): Plugin {
  return {
    name: 'map-editor-api',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        if (!handle(req, res, next)) next();
      });
    },
    handleHotUpdate({ file }) {
      const norm = file.replace(/\\/g, '/');
      if (/\/src\/world\/maps\/.*\.(txt|meta\.json)$/.test(norm)) {
        return [];
      }
    },
  };
}

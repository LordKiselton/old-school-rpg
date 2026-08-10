/**
 * Dev-only Vite plugin: list inbox audio, integrate into public/audio, update manifest.
 * - Marks inbox files already bound (content hash + recorded inbox name).
 * - Converts WAV → OGG on integrate when ffmpeg is available.
 */
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  statSync,
  unlinkSync,
  writeFileSync,
} from 'node:fs';
import { createHash } from 'node:crypto';
import { execFile } from 'node:child_process';
import { join, relative, resolve } from 'node:path';
import { promisify } from 'node:util';
import type { Plugin } from 'vite';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { runSoundAudit, type AuditSlotIn } from './sound-tool-audit';

const execFileAsync = promisify(execFile);

const ROOT = resolve(process.cwd());
const AUDIO_DIR = join(ROOT, 'public', 'audio');
const INBOX_DIR = join(AUDIO_DIR, '_inbox');
const SFX_DIR = join(AUDIO_DIR, 'sfx');
const MUSIC_DIR = join(AUDIO_DIR, 'music');
const MANIFEST_PATH = join(AUDIO_DIR, 'manifest.json');

/** Dest stems only (ASCII). Inbox names may be Unicode / spaces. */
const SAFE_STEM = /^[a-zA-Z0-9][a-zA-Z0-9._-]{0,80}$/;
const AUDIO_EXT = /\.(ogg|wav|mp3)$/i;

type SourceMeta = { inbox: string; hash: string };

type Manifest = {
  version: 1;
  sfx: Record<string, string | string[]>;
  music: Record<string, string>;
  /** Per-slot gain 0..2 (SFX = playback gain; music = × master). Above 1 = soft boost. */
  volume: Record<string, number>;
  /** Provenance: which inbox file (name + content hash) fed each slot. */
  sources: Record<string, SourceMeta>;
};

type InboxRow = {
  /** Path relative to `_inbox/` (may include subfolders). */
  name: string;
  size: number;
  mtimeMs: number;
  hash: string;
  boundSlots: string[];
};

type InboxFolderRow = {
  name: string;
};

const hashCache = new Map<string, { mtimeMs: number; size: number; hash: string }>();

/** Single-segment inbox filename: audio ext, no path traversal. */
function isInboxAudioName(name: string): boolean {
  if (!name || name.length > 240) return false;
  if (name.includes('/') || name.includes('\\') || name.includes('\0')) return false;
  if (name === '.' || name === '..' || name.startsWith('.')) return false;
  return AUDIO_EXT.test(name);
}

/** Normalized relative path within inbox (empty = root). Rejects `.`, `..`, hidden segments. */
function normalizeInboxRelPath(raw: string): string | null {
  const normalized = raw.replace(/\\/g, '/').replace(/^\/+|\/+$/g, '');
  if (!normalized) return '';
  if (normalized.length > 480) return null;
  for (const seg of normalized.split('/')) {
    if (!seg || seg === '.' || seg === '..' || seg.startsWith('.')) return null;
  }
  return normalized;
}

/** Inbox file path relative to `_inbox/` root, e.g. `pack/foo.wav`. */
function isInboxRelativeAudioPath(relPath: string): boolean {
  const normalized = normalizeInboxRelPath(relPath);
  if (normalized === null || normalized === '') return false;
  const base = normalized.split('/').pop() ?? '';
  if (!base || base.startsWith('._')) return false;
  return AUDIO_EXT.test(base);
}

function resolveInboxDir(relPath: string): { abs: string; rel: string } | null {
  const normalized = normalizeInboxRelPath(relPath);
  if (normalized === null) return null;
  if (relPath.trim() && normalized === '') return null;
  const abs = normalized ? join(INBOX_DIR, ...normalized.split('/')) : INBOX_DIR;
  const relBack = relative(INBOX_DIR, abs);
  if (relBack.startsWith('..') || relBack.includes('..')) return null;
  if (!existsSync(abs) || !statSync(abs).isDirectory()) return null;
  return { abs, rel: normalized };
}

function clamp01(n: number): number {
  return Math.max(0, Math.min(1, n));
}

/** Slot gain: 0..2 (100% = unity; >1 soft-boosts quiet SFX via Web Audio). */
const SLOT_VOLUME_MAX = 2;
function clampSlotVolume(n: number): number {
  return Math.max(0, Math.min(SLOT_VOLUME_MAX, n));
}

function ensureDirs() {
  mkdirSync(INBOX_DIR, { recursive: true });
  mkdirSync(SFX_DIR, { recursive: true });
  mkdirSync(MUSIC_DIR, { recursive: true });
}

function normalizeVolumeMap(raw: unknown): Record<string, number> {
  if (!raw || typeof raw !== 'object') return {};
  const out: Record<string, number> = {};
  for (const [id, v] of Object.entries(raw as Record<string, unknown>)) {
    if (typeof v === 'number' && Number.isFinite(v)) out[id] = clampSlotVolume(v);
  }
  return out;
}

function normalizeSources(raw: unknown): Record<string, SourceMeta> {
  if (!raw || typeof raw !== 'object') return {};
  const out: Record<string, SourceMeta> = {};
  for (const [id, v] of Object.entries(raw as Record<string, unknown>)) {
    if (!v || typeof v !== 'object') continue;
    const inbox = (v as SourceMeta).inbox;
    const hash = (v as SourceMeta).hash;
    if (typeof inbox === 'string' && inbox && typeof hash === 'string' && hash) {
      out[id] = { inbox, hash };
    }
  }
  return out;
}

function readManifest(): Manifest {
  ensureDirs();
  if (!existsSync(MANIFEST_PATH)) {
    return { version: 1, sfx: {}, music: {}, volume: {}, sources: {} };
  }
  try {
    const raw = JSON.parse(readFileSync(MANIFEST_PATH, 'utf8')) as Manifest;
    return {
      version: 1,
      sfx: raw.sfx && typeof raw.sfx === 'object' ? raw.sfx : {},
      music: raw.music && typeof raw.music === 'object' ? raw.music : {},
      volume: normalizeVolumeMap(raw.volume),
      sources: normalizeSources(raw.sources),
    };
  } catch {
    return { version: 1, sfx: {}, music: {}, volume: {}, sources: {} };
  }
}

function writeManifest(m: Manifest) {
  ensureDirs();
  writeFileSync(MANIFEST_PATH, `${JSON.stringify(m, null, 2)}\n`, 'utf8');
}

function fileHash(absPath: string): string {
  const st = statSync(absPath);
  const prev = hashCache.get(absPath);
  if (prev && prev.mtimeMs === st.mtimeMs && prev.size === st.size) return prev.hash;
  const hash = createHash('sha256').update(readFileSync(absPath)).digest('hex').slice(0, 20);
  hashCache.set(absPath, { mtimeMs: st.mtimeMs, size: st.size, hash });
  return hash;
}

function publicUrlToAbs(urlPath: string): string | null {
  if (!urlPath.startsWith('/audio/')) return null;
  const abs = resolve(AUDIO_DIR, urlPath.slice('/audio/'.length));
  const rel = relative(AUDIO_DIR, abs);
  if (!rel || rel.startsWith('..') || rel.includes('..')) return null;
  return abs;
}

function collectBoundPaths(manifest: Manifest): { slotId: string; abs: string }[] {
  const out: { slotId: string; abs: string }[] = [];
  const push = (slotId: string, entry: string | string[] | undefined) => {
    if (!entry) return;
    const list = Array.isArray(entry) ? entry : [entry];
    for (const url of list) {
      const abs = publicUrlToAbs(url);
      if (abs && existsSync(abs)) out.push({ slotId, abs });
    }
  };
  for (const [id, entry] of Object.entries(manifest.sfx)) push(id, entry);
  for (const [id, entry] of Object.entries(manifest.music)) push(id, entry);
  return out;
}

function inboxBindingMaps(manifest: Manifest): {
  byHash: Map<string, Set<string>>;
  byName: Map<string, Set<string>>;
} {
  const byHash = new Map<string, Set<string>>();
  const byName = new Map<string, Set<string>>();

  const add = (map: Map<string, Set<string>>, key: string, slotId: string) => {
    let set = map.get(key);
    if (!set) {
      set = new Set();
      map.set(key, set);
    }
    set.add(slotId);
  };

  for (const [slotId, meta] of Object.entries(manifest.sources)) {
    add(byHash, meta.hash, slotId);
    add(byName, meta.inbox, slotId);
    const base = meta.inbox.split(/[/\\]/).pop();
    if (base && base !== meta.inbox) add(byName, base, slotId);
  }
  for (const { slotId, abs } of collectBoundPaths(manifest)) {
    try {
      add(byHash, fileHash(abs), slotId);
    } catch {
      /* ignore unreadable */
    }
  }
  return { byHash, byName };
}

function inboxRowForFile(
  abs: string,
  relName: string,
  byHash: Map<string, Set<string>>,
  byName: Map<string, Set<string>>,
): InboxRow {
  const st = statSync(abs);
  let hash = '';
  try {
    hash = fileHash(abs);
  } catch {
    hash = '';
  }
  const base = relName.split('/').pop() ?? relName;
  const slots = new Set<string>();
  for (const id of byName.get(relName) ?? []) slots.add(id);
  for (const id of byName.get(base) ?? []) slots.add(id);
  if (hash) for (const id of byHash.get(hash) ?? []) slots.add(id);
  return {
    name: relName,
    size: st.size,
    mtimeMs: st.mtimeMs,
    hash,
    boundSlots: [...slots].sort((a, b) => a.localeCompare(b)),
  };
}

function listInboxAt(relPath: string): {
  path: string;
  folders: InboxFolderRow[];
  files: InboxRow[];
} {
  const dir = resolveInboxDir(relPath);
  if (!dir) return { path: relPath, folders: [], files: [] };
  const manifest = readManifest();
  const { byHash, byName } = inboxBindingMaps(manifest);
  const folders: InboxFolderRow[] = [];
  const files: InboxRow[] = [];

  for (const name of readdirSync(dir.abs)) {
    if (name.startsWith('.')) continue;
    const abs = join(dir.abs, name);
    try {
      const st = statSync(abs);
      if (st.isDirectory()) {
        folders.push({ name });
      } else if (st.isFile() && isInboxAudioName(name) && !name.startsWith('._')) {
        const relName = dir.rel ? `${dir.rel}/${name}` : name;
        files.push(inboxRowForFile(abs, relName, byHash, byName));
      }
    } catch {
      /* ignore unreadable */
    }
  }

  folders.sort((a, b) => a.name.localeCompare(b.name, 'ru'));
  files.sort((a, b) => {
    const aBase = a.name.split('/').pop() ?? a.name;
    const bBase = b.name.split('/').pop() ?? b.name;
    return aBase.localeCompare(bBase, 'ru');
  });
  return { path: dir.rel, folders, files };
}

async function openInboxFolder(relPath: string): Promise<void> {
  const dir = resolveInboxDir(relPath);
  if (!dir) throw new Error('bad_path');
  ensureDirs();
  const { platform } = process;
  if (platform === 'win32') {
    await execFileAsync('explorer.exe', [dir.abs], { windowsHide: true });
  } else if (platform === 'darwin') {
    await execFileAsync('open', [dir.abs], { windowsHide: true });
  } else {
    await execFileAsync('xdg-open', [dir.abs], { windowsHide: true });
  }
}

type LibraryRow = {
  folder: 'sfx' | 'music';
  name: string;
  size: number;
  mtimeMs: number;
  hash: string;
  url: string;
  boundSlots: string[];
};

function listLibraryWithBindings(): LibraryRow[] {
  const manifest = readManifest();
  const byAbs = new Map<string, Set<string>>();
  const byHash = new Map<string, Set<string>>();

  const add = (map: Map<string, Set<string>>, key: string, slotId: string) => {
    let set = map.get(key);
    if (!set) {
      set = new Set();
      map.set(key, set);
    }
    set.add(slotId);
  };

  for (const { slotId, abs } of collectBoundPaths(manifest)) {
    add(byAbs, abs, slotId);
    try {
      add(byHash, fileHash(abs), slotId);
    } catch {
      /* ignore */
    }
  }
  for (const [slotId, meta] of Object.entries(manifest.sources)) {
    add(byHash, meta.hash, slotId);
  }

  const scan = (folder: 'sfx' | 'music', dir: string): LibraryRow[] => {
    if (!existsSync(dir)) return [];
    return readdirSync(dir)
      .filter((n) => {
        if (!isInboxAudioName(n)) return false;
        try {
          return statSync(join(dir, n)).isFile();
        } catch {
          return false;
        }
      })
      .map((name) => {
        const abs = join(dir, name);
        const st = statSync(abs);
        let hash = '';
        try {
          hash = fileHash(abs);
        } catch {
          hash = '';
        }
        const slots = new Set<string>();
        for (const id of byAbs.get(abs) ?? []) slots.add(id);
        if (hash) for (const id of byHash.get(hash) ?? []) slots.add(id);
        return {
          folder,
          name,
          size: st.size,
          mtimeMs: st.mtimeMs,
          hash,
          url: publicUrl(folder, name),
          boundSlots: [...slots].sort((a, b) => a.localeCompare(b)),
        };
      });
  };

  return [...scan('sfx', SFX_DIR), ...scan('music', MUSIC_DIR)].sort((a, b) => {
    if (a.folder !== b.folder) return a.folder.localeCompare(b.folder);
    return a.name.localeCompare(b.name, 'ru');
  });
}

function publicUrl(kind: 'sfx' | 'music', fileName: string): string {
  return `/audio/${kind}/${fileName}`;
}

function audioExt(fileName: string): string {
  const m = fileName.match(/\.(ogg|wav|mp3)$/i);
  return m ? m[0]!.toLowerCase() : '.ogg';
}

function nextVariantName(stem: string, dir: string, ext: string): string {
  let n = 1;
  while (existsSync(join(dir, `${stem}_${String(n).padStart(2, '0')}${ext}`))) n += 1;
  return `${stem}_${String(n).padStart(2, '0')}${ext}`;
}

function clearStemSiblings(dir: string, stem: string, keepName: string) {
  for (const ext of ['.ogg', '.wav', '.mp3']) {
    const name = `${stem}${ext}`;
    if (name === keepName) continue;
    const p = join(dir, name);
    if (existsSync(p)) {
      try {
        unlinkSync(p);
      } catch {
        /* ignore */
      }
    }
  }
}

async function convertWavToOgg(src: string, dest: string): Promise<void> {
  await execFileAsync(
    'ffmpeg',
    ['-y', '-hide_banner', '-loglevel', 'error', '-i', src, '-c:a', 'libvorbis', '-q:a', '5', dest],
    { windowsHide: true, timeout: 180_000 },
  );
  if (!existsSync(dest) || statSync(dest).size < 64) {
    throw new Error('ogg_encode_failed');
  }
}

/** Install inbox audio into sfx/music; WAV becomes OGG when ffmpeg works. */
async function installFromInbox(
  src: string,
  inboxFile: string,
  destDir: string,
  fileStem: string,
  mode: 'replace' | 'variant',
): Promise<{ destName: string; converted: boolean; format: string }> {
  const srcExt = audioExt(inboxFile);
  const wantOgg = srcExt === '.wav';
  let destExt = wantOgg ? '.ogg' : srcExt;
  let destName = mode === 'variant'
    ? nextVariantName(fileStem, destDir, destExt)
    : `${fileStem}${destExt}`;
  let dest = join(destDir, destName);
  let converted = false;

  if (wantOgg) {
    try {
      await convertWavToOgg(src, dest);
      converted = true;
    } catch {
      destExt = '.wav';
      destName = mode === 'variant'
        ? nextVariantName(fileStem, destDir, destExt)
        : `${fileStem}${destExt}`;
      dest = join(destDir, destName);
      copyFileSync(src, dest);
      converted = false;
    }
  } else {
    copyFileSync(src, dest);
  }

  if (mode === 'replace') clearStemSiblings(destDir, fileStem, destName);
  return { destName, converted, format: destExt.slice(1) };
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

function handle(req: IncomingMessage, res: ServerResponse): boolean {
  const raw = req.url ?? '';
  const url = raw.split('?')[0] ?? '';
  if (!url.startsWith('/__sound-tool')) return false;

  if (req.method === 'OPTIONS') {
    res.statusCode = 204;
    res.end();
    return true;
  }

  ensureDirs();

  if (url === '/__sound-tool/inbox' && req.method === 'GET') {
    const qs = raw.includes('?') ? raw.slice(raw.indexOf('?') + 1) : '';
    const pathParam = new URLSearchParams(qs).get('path') ?? '';
    const listing = listInboxAt(pathParam);
    sendJson(res, 200, listing);
    return true;
  }

  if (url === '/__sound-tool/open-inbox' && req.method === 'POST') {
    void (async () => {
      try {
        const body = JSON.parse(await readBody(req)) as { path?: string };
        const relPath = typeof body.path === 'string' ? body.path : '';
        await openInboxFolder(relPath);
        sendJson(res, 200, { ok: true, path: normalizeInboxRelPath(relPath) ?? '' });
      } catch (err) {
        sendJson(res, 500, {
          ok: false,
          error: err instanceof Error ? err.message : 'open_failed',
        });
      }
    })();
    return true;
  }

  if (url === '/__sound-tool/manifest' && req.method === 'GET') {
    sendJson(res, 200, readManifest());
    return true;
  }

  if (url === '/__sound-tool/library' && req.method === 'GET') {
    sendJson(res, 200, { files: listLibraryWithBindings() });
    return true;
  }

  if (url === '/__sound-tool/integrate' && req.method === 'POST') {
    void (async () => {
      try {
        const body = JSON.parse(await readBody(req)) as {
          slotId?: string;
          kind?: 'sfx' | 'music';
          folder?: 'sfx' | 'music';
          fileStem?: string;
          inboxFile?: string;
          libraryFile?: string;
          from?: 'inbox' | 'library';
          mode?: 'replace' | 'variant';
        };
        const slotId = body.slotId?.trim() ?? '';
        const kind = body.kind === 'music' ? 'music' : 'sfx';
        const folder = body.folder === 'music' || body.folder === 'sfx'
          ? body.folder
          : kind === 'music' ? 'music' : 'sfx';
        const fileStem = (body.fileStem ?? '').trim();
        const from = body.from === 'library' ? 'library' : 'inbox';
        const mode = body.mode === 'variant' ? 'variant' : 'replace';

        if (!slotId) {
          sendJson(res, 400, { ok: false, error: 'bad_request' });
          return;
        }

        const writeSlotBinding = (
          manifest: Manifest,
          urlPath: string,
          sourceName: string,
          hash: string,
          asVariant: boolean,
        ) => {
          if (kind === 'music') {
            manifest.music[slotId] = urlPath;
          } else if (asVariant && folder === 'sfx') {
            const prev = manifest.sfx[slotId];
            const list = Array.isArray(prev) ? [...prev] : prev ? [prev] : [];
            if (!list.includes(urlPath)) list.push(urlPath);
            manifest.sfx[slotId] = list.length === 1 ? list[0]! : list;
          } else {
            manifest.sfx[slotId] = urlPath;
          }
          manifest.sources[slotId] = { inbox: sourceName, hash };
        };

        // Rebind existing sfx/music file — update manifest only, no copy.
        if (from === 'library') {
          const libraryFile = body.libraryFile ?? '';
          const libFolder = body.folder === 'music' ? 'music' : 'sfx';
          if (!isInboxAudioName(libraryFile)) {
            sendJson(res, 400, { ok: false, error: 'bad_request' });
            return;
          }
          const destDir = libFolder === 'music' ? MUSIC_DIR : SFX_DIR;
          const src = resolve(destDir, libraryFile);
          const rel = relative(destDir, src);
          if (!existsSync(src) || rel.startsWith('..') || rel.includes('..') || !statSync(src).isFile()) {
            sendJson(res, 404, { ok: false, error: 'library_missing' });
            return;
          }
          const hash = fileHash(src);
          const urlPath = publicUrl(libFolder, libraryFile);
          const asVariant = mode === 'variant' && libFolder === 'sfx' && kind === 'sfx';
          const manifest = readManifest();
          writeSlotBinding(manifest, urlPath, libraryFile, hash, asVariant);
          writeManifest(manifest);
          sendJson(res, 200, {
            ok: true,
            path: urlPath,
            destName: libraryFile,
            converted: false,
            format: audioExt(libraryFile).slice(1),
            from: 'library',
            manifest,
          });
          return;
        }

        const inboxFile = body.inboxFile ?? '';
        if (!SAFE_STEM.test(fileStem) || !isInboxRelativeAudioPath(inboxFile)) {
          sendJson(res, 400, { ok: false, error: 'bad_request' });
          return;
        }

        const src = resolve(INBOX_DIR, inboxFile);
        const rel = relative(INBOX_DIR, src);
        if (!existsSync(src) || rel.startsWith('..') || rel.includes('..') || !statSync(src).isFile()) {
          sendJson(res, 404, { ok: false, error: 'inbox_missing' });
          return;
        }

        const destDir = folder === 'music' ? MUSIC_DIR : SFX_DIR;
        const hash = fileHash(src);
        const { destName, converted, format } = await installFromInbox(
          src,
          inboxFile,
          destDir,
          fileStem,
          mode === 'variant' && folder === 'sfx' ? 'variant' : 'replace',
        );

        const urlPath = publicUrl(folder, destName);
        const manifest = readManifest();
        writeSlotBinding(
          manifest,
          urlPath,
          inboxFile,
          hash,
          mode === 'variant' && folder === 'sfx',
        );
        writeManifest(manifest);

        sendJson(res, 200, {
          ok: true,
          path: urlPath,
          destName,
          converted,
          format,
          from: 'inbox',
          manifest,
        });
      } catch (err) {
        sendJson(res, 500, {
          ok: false,
          error: err instanceof Error ? err.message : 'integrate_failed',
        });
      }
    })();
    return true;
  }

  if (url === '/__sound-tool/unbind' && req.method === 'POST') {
    void (async () => {
      try {
        const body = JSON.parse(await readBody(req)) as {
          slotId?: string;
          kind?: 'sfx' | 'music';
          /** If set, remove only this public URL from a multi-file SFX slot. */
          path?: string;
        };
        const slotId = body.slotId?.trim() ?? '';
        const kind = body.kind === 'music' ? 'music' : 'sfx';
        const path = typeof body.path === 'string' ? body.path.trim() : '';
        if (!slotId) {
          sendJson(res, 400, { ok: false, error: 'bad_request' });
          return;
        }
        const manifest = readManifest();

        if (kind === 'music') {
          delete manifest.music[slotId];
          delete manifest.sources[slotId];
        } else if (path) {
          const prev = manifest.sfx[slotId];
          const list = Array.isArray(prev) ? [...prev] : prev ? [prev] : [];
          const next = list.filter((p) => p !== path);
          if (next.length === list.length) {
            sendJson(res, 404, { ok: false, error: 'path_not_in_slot' });
            return;
          }
          if (next.length === 0) {
            delete manifest.sfx[slotId];
            delete manifest.sources[slotId];
          } else {
            manifest.sfx[slotId] = next.length === 1 ? next[0]! : next;
            // Provenance is for the whole slot — clear when the set changes.
            delete manifest.sources[slotId];
          }
        } else {
          delete manifest.sfx[slotId];
          delete manifest.sources[slotId];
        }

        writeManifest(manifest);
        sendJson(res, 200, { ok: true, slotId, kind, path: path || null, manifest });
      } catch (err) {
        sendJson(res, 500, {
          ok: false,
          error: err instanceof Error ? err.message : 'unbind_failed',
        });
      }
    })();
    return true;
  }

  if (url === '/__sound-tool/volume' && req.method === 'POST') {
    void (async () => {
      try {
        const body = JSON.parse(await readBody(req)) as {
          slotId?: string;
          /** 0..2, or null to clear override. */
          volume?: number | null;
        };
        const slotId = body.slotId?.trim() ?? '';
        if (!slotId) {
          sendJson(res, 400, { ok: false, error: 'bad_request' });
          return;
        }
        const manifest = readManifest();
        if (body.volume === null || body.volume === undefined) {
          delete manifest.volume[slotId];
        } else if (typeof body.volume === 'number' && Number.isFinite(body.volume)) {
          manifest.volume[slotId] = clampSlotVolume(body.volume);
        } else {
          sendJson(res, 400, { ok: false, error: 'bad_request' });
          return;
        }
        writeManifest(manifest);
        sendJson(res, 200, {
          ok: true,
          slotId,
          volume: manifest.volume[slotId] ?? null,
          manifest,
        });
      } catch (err) {
        sendJson(res, 500, {
          ok: false,
          error: err instanceof Error ? err.message : 'volume_failed',
        });
      }
    })();
    return true;
  }

  if (url === '/__sound-tool/audit' && req.method === 'POST') {
    void (async () => {
      try {
        const body = JSON.parse(await readBody(req)) as { slots?: AuditSlotIn[] };
        const slots = Array.isArray(body.slots) ? body.slots : [];
        const report = runSoundAudit(ROOT, slots);
        sendJson(res, 200, { ok: true, report });
      } catch (err) {
        sendJson(res, 500, {
          ok: false,
          error: err instanceof Error ? err.message : 'audit_failed',
        });
      }
    })();
    return true;
  }

  sendJson(res, 404, { ok: false, error: 'not_found' });
  return true;
}

export function soundToolApi(): Plugin {
  return {
    name: 'sound-tool-api',
    enforce: 'pre',
    configureServer(server) {
      // Registered during configureServer (before Vite internals) so SPA
      // fallback cannot swallow /__sound-tool/* as index.html.
      server.middlewares.use((req, res, next) => {
        if (!handle(req, res)) next();
      });
    },
  };
}

/**
 * Dev audit: catalog slots vs actual playSfx / music call sites under src/.
 */
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

export type AuditSlotIn = {
  id: string;
  kind: 'sfx' | 'music';
  label: string;
  group: string;
  planned?: boolean;
};

export type AuditCallSite = {
  file: string;
  line: number;
  snippet: string;
};

export type SoundAuditReport = {
  unusedInCode: {
    id: string;
    label: string;
    group: string;
    planned?: boolean;
    kind: 'sfx' | 'music';
  }[];
  orphanCalls: {
    id: string;
    sites: AuditCallSite[];
  }[];
  usedIds: string[];
  patterns: { name: string; covers: string; active: boolean }[];
  scannedFiles: number;
};

const SKIP_DIRS = new Set([
  'node_modules',
  'dist',
  '.git',
  'public',
  'tools',
  'sim',
  '.out',
]);

const STATIC_CALL_RE =
  /\b(?:playSfx|playSfxSlot|warmSfxId|setMusic)\(\s*['"]([a-zA-Z0-9][a-zA-Z0-9_-]*)['"]/g;
const TERNARY_CALL_RE =
  /\bplaySfx\(\s*[^;]{0,120}?\?\s*['"]([a-zA-Z0-9][a-zA-Z0-9_-]*)['"]\s*:\s*['"]([a-zA-Z0-9][a-zA-Z0-9_-]*)['"]/g;
const MUSIC_CASE_RE = /case\s+['"](menu|dungeon|combat|campfire)['"]/g;

const PATTERN_HELPERS: { name: string; covers: string; test: (id: string) => boolean }[] = [
  {
    name: 'playHeroSwingSfx',
    covers: 'melee_swing / melee_swing_twohand / melee_swing_dual / melee_swing_staff',
    test: (id) =>
      id === 'melee_swing'
      || id === 'melee_swing_twohand'
      || id === 'melee_swing_dual'
      || id === 'melee_swing_staff',
  },
  {
    name: 'playMonsterAttackSfx',
    covers: 'monster_*_attack',
    test: (id) => /^monster_.+_attack$/.test(id),
  },
  {
    name: 'playMonsterHitSfx',
    covers: 'monster_*_hit',
    test: (id) => /^monster_.+_hit$/.test(id),
  },
  {
    name: 'playMonsterCritSfx',
    covers: 'monster_*_crit',
    test: (id) => /^monster_.+_crit$/.test(id),
  },
  {
    name: 'playMonsterAbilitySfx',
    covers: 'monster_*_ability',
    test: (id) => /^monster_.+_ability$/.test(id),
  },
  {
    name: 'playMonsterActionAbilitySfx',
    covers: 'monster_*_{actionKind}',
    test: (id) => {
      const m = id.match(/^monster_(.+)_(.+)$/);
      if (!m) return false;
      const suffix = m[2];
      return (
        suffix !== 'attack'
        && suffix !== 'hit'
        && suffix !== 'crit'
        && suffix !== 'ability'
        && suffix !== 'presence'
      );
    },
  },
  {
    name: 'playSpellSfx',
    covers: 'spell_{spellId}',
    test: (id) => id.startsWith('spell_') && id !== 'spell_heal',
  },
  {
    name: 'startTypewriterSfx',
    covers: 'ui_typewriter',
    test: (id) => id === 'ui_typewriter',
  },
  {
    name: 'playUiHoverSfx',
    covers: 'ui_hover',
    test: (id) => id === 'ui_hover',
  },
];

function listSourceFiles(root: string): string[] {
  const out: string[] = [];
  const walk = (dir: string) => {
    let entries: string[] = [];
    try {
      entries = readdirSync(dir);
    } catch {
      return;
    }
    for (const name of entries) {
      if (SKIP_DIRS.has(name)) continue;
      const abs = join(dir, name);
      let st;
      try {
        st = statSync(abs);
      } catch {
        continue;
      }
      if (st.isDirectory()) walk(abs);
      else if (/\.(ts|tsx)$/.test(name) && !name.endsWith('.d.ts')) out.push(abs);
    }
  };
  walk(root);
  return out;
}

function lineOf(source: string, index: number): number {
  return source.slice(0, index).split(/\r?\n/).length;
}

function snippetAt(source: string, index: number): string {
  const lineStart = source.lastIndexOf('\n', index - 1) + 1;
  const lineEnd = source.indexOf('\n', index);
  const line = source.slice(lineStart, lineEnd === -1 ? undefined : lineEnd).trim();
  return line.length > 120 ? `${line.slice(0, 117)}…` : line;
}

export function runSoundAudit(projectRoot: string, slots: AuditSlotIn[]): SoundAuditReport {
  const srcRoot = join(projectRoot, 'src');
  const files = listSourceFiles(srcRoot);
  const used = new Map<string, AuditCallSite[]>();
  const addUse = (id: string, site: AuditCallSite) => {
    const list = used.get(id) ?? [];
    list.push(site);
    used.set(id, list);
  };

  const helperHits = new Set<string>();

  for (const abs of files) {
    const rel = relative(projectRoot, abs).replace(/\\/g, '/');
    // Authoring UI selects slots dynamically — don't count as wiring.
    if (rel === 'src/ui/SoundTool.tsx') continue;
    let text = '';
    try {
      text = readFileSync(abs, 'utf8');
    } catch {
      continue;
    }

    for (const helper of PATTERN_HELPERS) {
      if (new RegExp(`\\b${helper.name}\\s*\\(`).test(text)) helperHits.add(helper.name);
    }

    STATIC_CALL_RE.lastIndex = 0;
    let m: RegExpExecArray | null;
    while ((m = STATIC_CALL_RE.exec(text))) {
      const id = m[1]!;
      addUse(id, { file: rel, line: lineOf(text, m.index), snippet: snippetAt(text, m.index) });
    }

    TERNARY_CALL_RE.lastIndex = 0;
    while ((m = TERNARY_CALL_RE.exec(text))) {
      for (const id of [m[1]!, m[2]!]) {
        addUse(id, { file: rel, line: lineOf(text, m.index), snippet: snippetAt(text, m.index) });
      }
    }

    MUSIC_CASE_RE.lastIndex = 0;
    while ((m = MUSIC_CASE_RE.exec(text))) {
      addUse(m[1]!, { file: rel, line: lineOf(text, m.index), snippet: snippetAt(text, m.index) });
    }
  }

  const slotIds = new Set(slots.map((s) => s.id));
  const patterns = PATTERN_HELPERS.map((h) => ({
    name: h.name,
    covers: h.covers,
    active: helperHits.has(h.name),
  }));

  const isCovered = (id: string): boolean => {
    if (used.has(id)) return true;
    for (const h of PATTERN_HELPERS) {
      if (helperHits.has(h.name) && h.test(id)) return true;
    }
    return false;
  };

  const unusedInCode = slots
    .filter((s) => !isCovered(s.id))
    .map((s) => ({
      id: s.id,
      label: s.label,
      group: s.group,
      kind: s.kind,
      planned: s.planned,
    }))
    .sort((a, b) => a.group.localeCompare(b.group, 'ru') || a.id.localeCompare(b.id));

  const orphanCalls = [...used.entries()]
    .filter(([id]) => !slotIds.has(id))
    .map(([id, sites]) => ({
      id,
      sites: sites.slice(0, 12),
    }))
    .sort((a, b) => a.id.localeCompare(b.id));

  return {
    unusedInCode,
    orphanCalls,
    usedIds: [...used.keys()].sort(),
    patterns,
    scannedFiles: files.length,
  };
}

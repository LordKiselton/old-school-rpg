import { AUDIO_SLOTS } from '../src/data/audio-catalog.ts';
import { readFileSync, writeFileSync } from 'node:fs';

const m = JSON.parse(readFileSync('public/audio/manifest.json', 'utf8'));
const bound = new Set([
  ...Object.entries(m.sfx || {})
    .filter(([, v]) => (typeof v === 'string' ? !!v : Array.isArray(v) && v.length > 0))
    .map(([k]) => k),
  ...Object.keys(m.music || {}),
]);

type Row = {
  group: string;
  total: number;
  bound: number;
  planned: number;
  unboundLive: string[];
  plannedUnbound: string[];
};

const groups = new Map<string, Row>();
for (const s of AUDIO_SLOTS) {
  let r = groups.get(s.group);
  if (!r) {
    r = { group: s.group, total: 0, bound: 0, planned: 0, unboundLive: [], plannedUnbound: [] };
    groups.set(s.group, r);
  }
  r.total++;
  const ok = bound.has(s.id);
  if (ok) r.bound++;
  if (s.planned) {
    r.planned++;
    if (!ok) r.plannedUnbound.push(`${s.id} | ${s.label}`);
  } else if (!ok) {
    r.unboundLive.push(`${s.id} | ${s.label}`);
  }
}

const out = {
  total: AUDIO_SLOTS.length,
  bound: AUDIO_SLOTS.filter((s) => bound.has(s.id)).length,
  planned: AUDIO_SLOTS.filter((s) => s.planned).length,
  unboundLiveCount: AUDIO_SLOTS.filter((s) => !s.planned && !bound.has(s.id)).length,
  groups: [...groups.values()].sort((a, b) => a.group.localeCompare(b.group, 'ru')),
};

writeFileSync('public/audio/status-report.json', `${JSON.stringify(out, null, 2)}\n`);
console.log(`slots=${out.total} bound=${out.bound} unboundLive=${out.unboundLiveCount}`);

/**
 * Summarize exported playtest JSON files.
 *
 *   node tools/analyze-playtest.mjs path/to/playtest-*.json
 *   node tools/analyze-playtest.mjs reports/*.json
 */
import { readFileSync } from 'node:fs';
import { basename } from 'node:path';

const files = process.argv.slice(2);
if (files.length === 0) {
  console.error('Usage: node tools/analyze-playtest.mjs <playtest.json> [...]');
  process.exit(1);
}

function load(path) {
  const raw = JSON.parse(readFileSync(path, 'utf8'));
  const session = raw.session ?? raw;
  return { path, raw, session };
}

function fmtMin(ms) {
  if (!ms || ms < 0) return '—';
  return `${(ms / 60000).toFixed(1)}m`;
}

function lastEvent(session, type) {
  return session.events.filter((e) => e.type === type).at(-1);
}

function countEvents(session, type) {
  return session.events.filter((e) => e.type === type).length;
}

function wipeCombats(session) {
  return session.events.filter((e) => e.type === 'combat_end' && e.data?.outcome === 'wipe');
}

function zoneWipes(session) {
  const m = new Map();
  for (const e of wipeCombats(session)) {
    const z = String(e.data?.zone ?? '?');
    m.set(z, (m.get(z) ?? 0) + 1);
  }
  return [...m.entries()].sort((a, b) => b[1] - a[1]);
}

function hardestCombats(session, n = 5) {
  return session.events
    .filter((e) => e.type === 'combat_end')
    .map((e) => ({
      t: e.t,
      zone: e.data?.zone,
      enemies: e.data?.enemies,
      outcome: e.data?.outcome,
      ko: e.data?.ko,
      avgHpPct: e.data?.avgHpPct,
      round: e.data?.round,
    }))
    .sort((a, b) => (b.ko ?? 0) - (a.ko ?? 0) || (a.avgHpPct ?? 1) - (b.avgHpPct ?? 1))
    .slice(0, n);
}

console.log(`\n=== Playtest summary (${files.length} file(s)) ===\n`);

for (const { path, raw, session } of files.map(load)) {
  const dur = session.endedAt
    ? session.endedAt - session.startedAt
    : lastEvent(session, 'session_end')?.t ?? lastEvent(session, 'combat_end')?.t;
  const demo = session.events.some((e) => e.type === 'demo_complete');
  const party = session.partyStart?.map((p) => p.classId).join(', ') ?? '—';

  console.log(`── ${basename(path)}`);
  console.log(`  player:    ${session.playerId ?? raw.playerId ?? '—'}`);
  console.log(`  session:   ${session.sessionId}`);
  console.log(`  build:     ${session.build ?? '—'}`);
  console.log(`  party:     ${party}`);
  console.log(`  duration:  ${fmtMin(dur)} (${session.endReason ?? 'open'})`);
  console.log(`  demo win:  ${demo ? 'yes' : 'no'}`);
  console.log(`  combats:   ${countEvents(session, 'combat_start')} starts, ${wipeCombats(session).length} wipes`);
  console.log(`  campfires: ${countEvents(session, 'campfire_rest')}`);
  console.log(`  chests:    ${countEvents(session, 'chest_open')}`);
  const quests = session.events.filter((e) => e.type === 'quest_update');
  if (quests.length) {
    console.log(`  quests:    ${quests.map((e) => `${e.data?.questId}:${e.data?.status}`).join(', ')}`);
  }
  const zw = zoneWipes(session);
  if (zw.length) {
    console.log(`  wipes by zone: ${zw.map(([z, c]) => `${z}=${c}`).join(', ')}`);
  }
  const hard = hardestCombats(session, 3);
  if (hard.length) {
    console.log('  rough fights:');
    for (const h of hard) {
      console.log(
        `    · ${fmtMin(h.t)} ${h.zone} [${(h.enemies ?? []).join('+')}] → ${h.outcome} ko=${h.ko} hp=${h.avgHpPct} r=${h.round}`,
      );
    }
  }
  console.log('');
}

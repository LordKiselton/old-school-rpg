/**
 * Content validator — catches dangling references that TypeScript can't, since
 * many cross-references are plain strings (dialogue node links, dialogue↔quest
 * ids, npc↔dialogue ids) or live on disk (sprite files). Run: `npm run check`.
 *
 * Typed unions (lootTable itemId: ItemId, ScrollId, etc.) are already enforced
 * by tsc, so we deliberately don't re-check those here.
 */
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { ITEMS } from '../src/data/items';
import { ENEMIES } from '../src/data/enemies';
import { NPCS } from '../src/data/npcs';
import { PROPS } from '../src/data/props';
import { DIALOGUES } from '../src/data/dialogues';
import { QUESTS } from '../src/data/quests';
import { TRIGGERS } from '../src/engine/triggers';

const errors: string[] = [];
const err = (msg: string) => errors.push(msg);

// ── Sprite files exist under public/ ────────────────────────────────────────
const PUBLIC = resolve(process.cwd(), 'public');
const checked = new Set<string>();
function sprite(path: string, where: string) {
  if (!path || checked.has(path)) return;
  checked.add(path);
  const abs = resolve(PUBLIC, path.replace(/^\//, ''));
  if (!existsSync(abs)) err(`[sprite] ${where}: missing file "${path}"`);
}
for (const it of Object.values(ITEMS)) sprite(it.spritePath, `item ${it.id}`);
for (const e of Object.values(ENEMIES)) {
  for (const s of Object.values(e.spritePaths)) sprite(s, `enemy ${e.type}`);
  if (e.idle2) sprite(e.idle2, `enemy ${e.type} idle2`);
}
for (const n of Object.values(NPCS)) sprite(n.sprite, `npc ${n.id}`);
for (const p of Object.values(PROPS)) {
  sprite(p.spritePath, `prop ${p.type}`);
  if (p.spritePathOpen) sprite(p.spritePathOpen, `prop ${p.type} (open)`);
}

// ── NPC → dialogue id resolves ──────────────────────────────────────────────
for (const n of Object.values(NPCS)) {
  if (!DIALOGUES[n.dialogueId]) err(`[npc] ${n.id}: dialogueId "${n.dialogueId}" not in DIALOGUES`);
}

// ── Dialogue graph integrity + quest references ─────────────────────────────
const questIds = new Set(Object.keys(QUESTS));
for (const d of Object.values(DIALOGUES)) {
  const nodeIds = new Set(Object.keys(d.nodes));
  const node = (id: string, where: string) => {
    if (id !== 'end' && !nodeIds.has(id)) err(`[dialogue ${d.id}] ${where}: node "${id}" missing`);
  };
  node(d.start, 'start');
  for (const e of d.entries ?? []) {
    node(e.node, 'entry');
    questRef(e.cond?.questActive, d.id, 'entry.cond');
    questRef(e.cond?.questCompleted, d.id, 'entry.cond');
    questRef(e.cond?.questInactive, d.id, 'entry.cond');
  }
  for (const [nid, n] of Object.entries(d.nodes)) {
    for (const eff of n.onEnter ?? []) questRef(eff.quest, d.id, `node ${nid}.onEnter`);
    for (const o of n.options) {
      if (o.to) node(o.to, `node ${nid} option`);
      questRef(o.cond?.questActive, d.id, `node ${nid}.cond`);
      questRef(o.cond?.questCompleted, d.id, `node ${nid}.cond`);
      questRef(o.cond?.questInactive, d.id, `node ${nid}.cond`);
      for (const eff of o.effects ?? []) questRef(eff.quest, d.id, `node ${nid}.effect`);
    }
  }
}
function questRef(id: string | undefined, dialogueId: string, where: string) {
  if (id && !questIds.has(id)) err(`[dialogue ${dialogueId}] ${where}: quest "${id}" not in QUESTS`);
}

// ── Trigger references ──────────────────────────────────────────────────────
const trigIds = new Set<string>();
for (const t of TRIGGERS) {
  if (trigIds.has(t.id)) err(`[trigger] duplicate id "${t.id}"`);
  trigIds.add(t.id);
}

// ── Report ──────────────────────────────────────────────────────────────────
if (errors.length) {
  console.error(`\n✗ Content validation failed (${errors.length}):`);
  for (const e of errors) console.error('  ' + e);
  process.exit(1);
} else {
  console.log('✓ Content OK — no dangling references.');
}

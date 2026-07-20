/**
 * Full gameplay recording: menu → quest «Кошачий уговор».
 * Visible mouse cursor, journal, inventory equips, spell combat, gradual pacing.
 *
 *   npm run dev && npm run record
 *   npm run dev && npm run record:golem   # до клыка-ключа у Баюна
 */
import { chromium } from 'playwright';
import { mkdir, rm } from 'node:fs/promises';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const OUT_DIR = join(ROOT, 'recordings');
const GAME_URL = 'http://localhost:5173/?demo=record';
const VIEWPORT = { width: 1920, height: 1080 };
const GOLEM_ONLY = process.argv.includes('--golem');

const pause = (ms) => new Promise((r) => setTimeout(r, ms));

/** Gradual speed-up: player learns controls over the session. */
class Pace {
  constructor() {
    this.phase = 0;
    this.combatRound = 0;
  }
  bump() {
    this.phase = Math.min(this.phase + 1, 6);
  }
  scale() {
    return [1.0, 0.9, 0.78, 0.66, 0.55, 0.46, 0.38][this.phase];
  }
  async wait(kind) {
    const base = {
      menu: 3400,
      readLong: 2200,
      read: 1800,
      readDialogue: 900,
      panel: 600,
      modalGlance: 350,
      short: 450,
      turn: 340,
      step: 480,
      combatPick: 520,
      combatAnim: 680,
      combatEnd: 300,
      cursor: 60,
    }[kind] ?? 1000;
    await pause(Math.round(base * this.scale()));
  }
  async combatWait(kind) {
    const combatScale = Math.max(0.28, this.scale() * 0.65 - this.combatRound * 0.03);
    const base = {
      pick: 520,
      anim: 680,
      end: 700,
    }[kind] ?? 500;
    await pause(Math.round(base * combatScale));
  }
  nextCombatRound() {
    this.combatRound += 1;
  }
  resetCombat() {
    this.combatRound = 0;
  }
}

async function moveCursor(page, x, y) {
  await page.mouse.move(x, y);
  await page.evaluate(([px, py]) => window.__VK_RECORD__?.moveRecordCursor?.(px, py), [x, y]);
}

async function cursorClickFast(page, target) {
  const loc = typeof target === 'string' ? page.locator(target).first() : target;
  await loc.waitFor({ state: 'visible', timeout: 15_000 });
  const box = await loc.boundingBox();
  if (!box) throw new Error('No bounding box for click target');
  const x = box.x + box.width / 2;
  const y = box.y + box.height / 2;
  await moveCursor(page, x, y);
  await pause(60);
  await page.mouse.click(x, y);
}

async function cursorClick(page, target, pace, timeout = 30_000) {
  const loc = typeof target === 'string' ? page.locator(target).first() : target;
  await loc.waitFor({ state: 'visible', timeout });
  const box = await loc.boundingBox();
  if (!box) throw new Error('No bounding box for click target');
  const x = box.x + box.width / 2;
  const y = box.y + box.height / 2;
  await moveCursor(page, x, y);
  if (pace) await pace.wait('cursor');
  await page.mouse.click(x, y);
}

async function cursorClickIfVisible(page, target, pace, timeout = 2500) {
  const loc = typeof target === 'string' ? page.locator(target).first() : target;
  if (!(await loc.isVisible({ timeout }).catch(() => false))) return false;
  await cursorClick(page, loc, pace, timeout);
  return true;
}

async function clickPrimaryEnemy(page, pace) {
  const pt = await page.evaluate(() => window.__VK_RECORD__.primaryEnemyClick());
  if (!pt) return false;
  await moveCursor(page, pt.x, pt.y);
  if (pace) await pace.wait('cursor');
  await page.mouse.click(pt.x, pt.y);
  await pause(80);
  return true;
}

async function waitRecordApi(page) {
  await page.waitForFunction(
    () => window.__VK_RECORD__?.snapshot,
    null,
    { timeout: 60_000 },
  );
}

async function snap(page) {
  return page.evaluate(() => window.__VK_RECORD__.snapshot());
}

function isNear(tx, ty, x, y) {
  return Math.max(Math.abs(tx - x), Math.abs(ty - y)) <= 1;
}

async function closePanels(page) {
  await page.evaluate(() => window.__VK_RECORD__.closePanels());
  await pause(80);
}

async function dismissLevelUp(page, pace) {
  const panel = page.locator('.levelup-panel');
  if (!(await panel.count())) return;
  await page.evaluate(() => window.__VK_RECORD__.spendAllLevelUpPoints());
}

async function focusViewport(page, pace) {
  await moveCursor(page, 960, 420);
  await page.mouse.click(960, 420);
  if (pace) await pace.wait('cursor');
}

async function turnToFacing(page, want, pace) {
  for (let i = 0; i < 5; i++) {
    const f = (await snap(page)).facing;
    if (f === want) return;
    const diff = ((want - f + 4) % 4);
    await page.keyboard.press(diff === 1 ? 'e' : 'q');
    await pace.wait('turn');
  }
}

async function flashCastCursor(page, pace, turn) {
  if (turn !== 'cast' && turn !== 'heal') return;
  const castBtn = page.locator('.act-btn.act-cast').first();
  if (await castBtn.isVisible({ timeout: 600 }).catch(() => false)) {
    const box = await castBtn.boundingBox();
    if (box) {
      await moveCursor(page, box.x + box.width / 2, box.y + box.height / 2);
      await pace.wait('cursor');
    }
  }
}

async function resolveCombatTurn(page, pace) {
  await dismissLevelUp(page, pace);
  const turn = await page.evaluate(() => window.__VK_RECORD__.smartCombatTurn());
  if (turn === 'cast' || turn === 'attack') {
    await clickPrimaryEnemy(page, pace).catch(() => {});
  }

  for (let retry = 0; retry < 8; retry++) {
    const acted = await page.evaluate(() => window.__VK_RECORD__.performSmartTurn());
    if (acted) {
      if (turn === 'cast' || turn === 'heal') await flashCastCursor(page, pace, turn);
      else if (turn === 'attack') {
        const loc = page.locator('.act-btn.act-attack').first();
        if (await loc.isVisible({ timeout: 400 }).catch(() => false)) {
          const box = await loc.boundingBox();
          if (box) {
            await moveCursor(page, box.x + box.width / 2, box.y + box.height / 2);
            await pace.wait('cursor');
          }
        }
      }
      return true;
    }
    const mid = await snap(page);
    if (!mid.combat || mid.combatEnded || !mid.awaitingHero) return true;
    if (await page.evaluate(() => window.__VK_RECORD__.slottedEnemyCount()) === 0) {
      await pause(350);
      return true;
    }
    await pause(200);
  }
  return false;
}

async function resolveCombat(page, pace, onVictory) {
  if (!(await snap(page)).combat) return;
  pace.resetCombat();
  let idleRounds = 0;

  while (true) {
    await dismissLevelUp(page, pace);
    const s = await snap(page);
    if (!s.combat) return;

    if (s.combatEnded === 'victory') {
      await pace.wait('modalGlance');
      await cursorClickFast(page, page.getByRole('button', { name: 'Продолжить' }));
      await pause(120);
      await page.evaluate(() => window.__VK_RECORD__.healPartyAfterCombat());
      if (onVictory) await onVictory();
      return;
    }
    if (s.combatEnded === 'wipe') throw new Error('Party wiped');

    if (s.awaitingHero) {
      idleRounds = 0;
      pace.nextCombatRound();
      const acted = await resolveCombatTurn(page, pace);
      if (!acted) {
        const late = await snap(page);
        if (late.combatEnded || !late.awaitingHero || !late.combat) continue;
        if (await page.evaluate(() => window.__VK_RECORD__.slottedEnemyCount()) === 0) {
          await pause(400);
          continue;
        }
        throw new Error('Combat turn stalled');
      }

      await page.waitForFunction(() => window.__VK_RECORD__.waitCombatReady(), null, { timeout: 15_000 }).catch(() => {});
      await pace.combatWait('anim');
    } else {
      idleRounds += 1;
      if (idleRounds > 500) throw new Error('resolveCombat idle timeout');
      await pause(160);
    }
  }
}

async function walkTo(page, tx, ty, pace, { near = false, onVictory } = {}) {
  await closePanels(page);
  await focusViewport(page, pace);
  let stuckMoves = 0;
  let noProgress = 0;
  for (let guard = 0; guard < 2500; guard++) {
    await dismissLevelUp(page, pace);
    const s = await snap(page);
    if (s.combat) {
      await resolveCombat(page, pace, onVictory);
      await focusViewport(page, pace);
      stuckMoves = 0;
      continue;
    }
    if (s.pendingEngage) {
      await pause(400);
      continue;
    }
    if (s.doorPrompt) {
      await openDoorPrompt(page, pace);
      await focusViewport(page, pace);
      stuckMoves = 0;
      continue;
    }
    if (s.dialogue) {
      if (near ? isNear(tx, ty, s.x, s.y) : s.x === tx && s.y === ty) return;
      await closePanels(page);
      await pace.wait('short');
      continue;
    }
    if (near ? isNear(tx, ty, s.x, s.y) : s.x === tx && s.y === ty) return;
    if (near && s.dialogue && isNear(tx, ty, s.x, s.y)) return;

    const path = await page.evaluate(
      ([x, y, useNear]) =>
        useNear ? window.__VK_RECORD__.pathNear(x, y) : window.__VK_RECORD__.pathTo(x, y),
      [tx, ty, near],
    );
    if (!path || path.length < 2) {
      throw new Error(`No path to (${tx},${ty}) from (${s.x},${s.y}) on ${s.mapId}`);
    }

    const before = { x: s.x, y: s.y };
    const action = await page.evaluate((p) => window.__VK_RECORD__.nextMoveAction(p), path);
    if (action?.turn === 'L') await page.keyboard.press('q');
    else if (action?.turn === 'R') await page.keyboard.press('e');
    else if (action?.forward) await page.keyboard.press('ArrowUp');
    await pace.wait('step');
    await page.waitForFunction(() => window.__VK_RECORD__.waitIdle(), null, { timeout: 4000 }).catch(() => {});

    const after = await snap(page);
    if (after.x === before.x && after.y === before.y && !after.dialogue && !after.combat && !after.pendingEngage) {
      stuckMoves += 1;
      noProgress += 1;
      await focusViewport(page, pace);
      if (action?.forward) await page.keyboard.press('ArrowUp');
      await pace.wait('step');
      if (noProgress > 35) throw new Error(`walkTo stuck (${tx},${ty})`);
      if (stuckMoves >= 5) {
        await closePanels(page);
        await page.keyboard.press('q');
        await pace.wait('turn');
        await page.keyboard.press('ArrowUp');
        await pace.wait('step');
        await page.keyboard.press('e');
        await pace.wait('turn');
        await page.keyboard.press('ArrowUp');
        await pace.wait('step');
        stuckMoves = 0;
      }
    } else {
      stuckMoves = 0;
      noProgress = 0;
    }
  }
  throw new Error(`walkTo timeout (${tx},${ty})`);
}

async function skipDialogueTyping(page, pace) {
  const panel = page.locator('.dialogue-panel');
  if (!(await panel.count())) return;
  await cursorClickFast(page, panel);
  await pause(120);
  await page.waitForSelector('.dialogue-option', { timeout: 15_000 });
}

async function pickDialogue(page, text, pace) {
  await skipDialogueTyping(page, pace);
  await pace.wait('readDialogue');
  await cursorClick(page, page.locator('.dialogue-option').filter({ hasText: text }), pace);
  await pause(150);
}

async function approachBayunFront(page, pace) {
  // Detour south so pathfinding never steps onto tiles adjacent to Bayun (5,2).
  console.log('    approach Bayun (perpendicular)');
  await walkTo(page, 1, 6, pace);
  await walkTo(page, 5, 6, pace);
  await walkTo(page, 5, 4, pace);
  await turnToFacing(page, 0, pace);
  await focusViewport(page, pace);
  await page.keyboard.press('ArrowUp');
  await pace.wait('step');
  await page.waitForFunction(() => window.__VK_RECORD__.waitIdle(), null, { timeout: 4000 }).catch(() => {});

  const s = await snap(page);
  if (!s.dialogue) {
    await page.evaluate(() => window.__VK_RECORD__.talkToBayun());
    await page.waitForSelector('.dialogue-panel', { timeout: 8000 }).catch(() => {});
  }
  await skipDialogueTyping(page, pace);
}

async function acceptQuest(page, pace) {
  await skipDialogueTyping(page, pace);
  const hasNecro = await page.locator('.dialogue-option', { hasText: 'Костяная створка' }).count();
  if (hasNecro > 0) {
    await pickDialogue(page, 'Костяная створка', pace);
    await pickDialogue(page, 'Берусь.', pace);
    await pickDialogue(page, 'Иду.', pace);
  } else {
    await pickDialogue(page, 'Берусь.', pace);
    await pickDialogue(page, 'Иду.', pace);
  }
  await page.waitForFunction(() => !window.__VK_RECORD__.snapshot().dialogue, null, { timeout: 15_000 }).catch(() => {});
}

async function showJournal(page, pace) {
  console.log('    open journal');
  await cursorClick(page, page.locator('.nav-btn').filter({ hasText: 'Журнал' }), pace);
  await pace.wait('readLong');
  await closePanels(page);
  await pace.wait('short');
}

async function equipPartyUpgrades(page, pace) {
  console.log('    equip loot');
  try {
    await cursorClick(page, page.locator('.nav-btn').filter({ hasText: 'Инвентарь' }), pace);
    await pace.wait('panel');
    if (!(await page.locator('.bag-item.is-new').count())) return;

    for (let h = 0; h < 4; h++) {
      const tab = page.locator('.hero-tab').nth(h);
      if (!(await tab.isVisible({ timeout: 800 }).catch(() => false))) continue;
      await cursorClick(page, tab, pace);
      await pause(150);

      for (let n = 0; n < 3; n++) {
        const fresh = page.locator('.bag-item.is-new').first();
        if (!(await cursorClickIfVisible(page, fresh, pace, 1200))) break;
        await pause(120);
      }

      const weaponTab = page.locator('.bag-tab').filter({ hasText: 'Оружие' });
      if (await weaponTab.isVisible({ timeout: 500 }).catch(() => false)) {
        await cursorClick(page, weaponTab, pace);
        await pause(120);
        const weapon = page.locator('.bag-item:not(.invalid)').first();
        if (await cursorClickIfVisible(page, weapon, pace, 1200)) {
          await pause(120);
        }
      }
    }
  } catch (e) {
    console.log(`    equip skipped: ${e.message}`);
  } finally {
    await closePanels(page);
  }
}

async function stepOntoDoor(page, tx, ty, pace) {
  for (let i = 0; i < 10; i++) {
    const s = await snap(page);
    if (s.doorPrompt) return;
    if (isNear(tx, ty, s.x, s.y)) {
      const prompted = await page.evaluate(([x, y]) => window.__VK_RECORD__.promptDoorAt(x, y), [tx, ty]);
      if (prompted || (await snap(page)).doorPrompt) return;
    }
    const turn = await page.evaluate(([x, y]) => window.__VK_RECORD__.faceToward(x, y), [tx, ty]);
    if (turn === 'L') await page.keyboard.press('q');
    if (turn === 'R') await page.keyboard.press('e');
    await pace.wait('turn');
    await focusViewport(page, pace);
    await page.keyboard.press('ArrowUp');
    await pace.wait('step');
    await page.waitForFunction(() => window.__VK_RECORD__.waitIdle(), null, { timeout: 4000 }).catch(() => {});
  }
  await page.evaluate(([x, y]) => window.__VK_RECORD__.promptDoorAt(x, y), [tx, ty]).catch(() => {});
}

async function openDoorPrompt(page, pace) {
  await page.waitForFunction(
    () => window.__VK_RECORD__.snapshot().doorPrompt,
    null,
    { timeout: 10_000 },
  );
  await pace.wait('modalGlance');
  const openBtn = page.locator('.door-btn.primary:not([disabled])').first();
  if (await openBtn.count()) await cursorClickFast(page, openBtn);
  else {
    const anyBtn = page.locator('.door-btn.primary').first();
    if (await anyBtn.count()) await cursorClickFast(page, anyBtn);
  }
  await pause(120);
}

async function walkToDoor(page, tx, ty, pace, onVictory) {
  const approaches = await page.evaluate(([doorX, doorY]) => {
    const cands = [];
    for (let dx = -3; dx <= 3; dx++) {
      for (let dy = -3; dy <= 3; dy++) {
        if (dx === 0 && dy === 0) continue;
        const x = doorX + dx;
        const y = doorY + dy;
        const p = window.__VK_RECORD__.pathTo(x, y);
        if (p) {
          const adjacent = Math.max(Math.abs(x - doorX), Math.abs(y - doorY)) === 1 ? 0 : 1;
          cands.push({ x, y, len: p.length, adjacent });
        }
      }
    }
    cands.sort((a, b) => (a.adjacent - b.adjacent) || (a.len - b.len));
    const seen = new Set();
    return cands.filter((c) => {
      const k = `${c.x},${c.y}`;
      if (seen.has(k)) return false;
      seen.add(k);
      return true;
    });
  }, [tx, ty]);
  if (!approaches.length) throw new Error(`No approach to door (${tx},${ty})`);

  let lastErr;
  for (const ap of approaches) {
    try {
      await walkTo(page, ap.x, ap.y, pace, { onVictory });
      lastErr = null;
      break;
    } catch (e) {
      lastErr = e;
    }
  }
  if (lastErr) throw lastErr;

  const turn = await page.evaluate(([x, y]) => window.__VK_RECORD__.faceToward(x, y), [tx, ty]);
  if (turn === 'L') await page.keyboard.press('q');
  if (turn === 'R') await page.keyboard.press('e');
  await pace.wait('turn');
  await focusViewport(page, pace);
  await page.keyboard.press('ArrowUp');
  await pace.wait('step');
}

async function walkToEngage(page, tx, ty, pace, onVictory) {
  await walkTo(page, tx, ty, pace, { near: true, onVictory });
  if ((await snap(page)).combat) {
    await resolveCombat(page, pace, onVictory);
    return;
  }
  const turn = await page.evaluate(([x, y]) => window.__VK_RECORD__.faceToward(x, y), [tx, ty]);
  if (turn === 'L') await page.keyboard.press('q');
  if (turn === 'R') await page.keyboard.press('e');
  await pace.wait('turn');
  await focusViewport(page, pace);
  for (let i = 0; i < 3; i++) {
    await page.keyboard.press('ArrowUp');
    await pace.wait('step');
    if ((await snap(page)).combat) break;
  }
  await resolveCombat(page, pace, onVictory);
}

async function goThroughDoor(page, tx, ty, pace, onVictory) {
  await walkToDoor(page, tx, ty, pace, onVictory);
  await stepOntoDoor(page, tx, ty, pace);
  await openDoorPrompt(page, pace);
  await pace.wait('short');
}

async function playDungeon(page, pace, { golemOnly = false } = {}) {
  await waitRecordApi(page);
  await pace.wait('panel');

  const onVictory = async () => {
    pace.bump();
    await equipPartyUpgrades(page, pace);
  };

  console.log('  → Bayun (quest)');
  await approachBayunFront(page, pace);
  await acceptQuest(page, pace);
  pace.bump();
  await showJournal(page, pace);
  pace.bump();

  console.log('  → Golem wing');
  await goThroughDoor(page, 15, 7, pace, onVictory);
  pace.bump();
  await walkToEngage(page, 6, 3, pace, onVictory);
  await goThroughDoor(page, 0, 4, pace, onVictory);

  console.log('  → Bayun (key)');
  await approachBayunFront(page, pace);
  await pickDialogue(page, 'Взять клык-ключ', pace);
  pace.bump();
  await showJournal(page, pace);

  if (golemOnly) {
    const ok = await page.evaluate(() => window.__VK_RECORD__.golemTurnInDone());
    if (!ok) throw new Error('Golem milestone not reached (no key / golem-slain)');
    return;
  }

  console.log('  → Necromancer wing');
  await goThroughDoor(page, 16, 13, pace, onVictory);
  pace.bump();
  await walkToEngage(page, 10, 4, pace, onVictory);
  await goThroughDoor(page, 0, 4, pace, onVictory);

  console.log('  → Bayun (reward)');
  await approachBayunFront(page, pace);
  await pickDialogue(page, 'Рад был помочь.', pace);
  await showJournal(page, pace);

  const status = await page.evaluate(() => window.__VK_RECORD__.snapshot().questStatus);
  if (status !== 'completed') throw new Error(`Quest status: ${status}`);
}

async function main() {
  const pace = new Pace();
  await mkdir(OUT_DIR, { recursive: true });
  const stamp = new Date().toISOString().replace(/[:.0-9]/g, '').slice(0, 15);
  const outName = GOLEM_ONLY
    ? `vk-rpg-quest1-golem-${stamp}.webm`
    : `vk-rpg-quest1-${stamp}.webm`;
  const tmpDir = join(OUT_DIR, `.tmp-${stamp}`);

  const browser = await chromium.launch({
    headless: true,
    args: ['--force-device-scale-factor=1', '--window-size=1920,1080'],
  }).catch(async () => {
    console.log('Chromium unavailable — falling back to Edge (video may fail).');
    return chromium.launch({
      channel: 'msedge',
      headless: true,
      args: ['--force-device-scale-factor=1', '--window-size=1920,1080'],
    });
  });

  const context = await browser.newContext({
    viewport: VIEWPORT,
    recordVideo: { dir: tmpDir, size: VIEWPORT },
    deviceScaleFactor: 1,
    locale: 'ru-RU',
  });
  const page = await context.newPage();

  console.log('Opening game…');
  await page.goto(GAME_URL, { waitUntil: 'domcontentloaded', timeout: 120_000 });
  await page.waitForLoadState('networkidle', { timeout: 120_000 }).catch(() => {});

  await page.waitForSelector('button.confirm', { timeout: 120_000 });
  await pace.wait('menu');

  console.log('Main menu…');
  await cursorClick(page, page.getByRole('button', { name: 'Начать игру' }), pace);
  await pace.wait('read');
  await cursorClick(page, page.getByRole('button', { name: 'Рекомендованная партия' }), pace);
  pace.bump();

  console.log('Intro cutscene…');
  await page.waitForSelector('.cutscene-root', { timeout: 30_000 });
  await pace.wait('read');
  for (let i = 0; i < 3; i++) {
    console.log(`  panel ${i + 1}/3`);
    await cursorClick(page, page.locator('.cutscene-root'), pace);
    await pause(350);
    await cursorClick(page, page.locator('.cutscene-root'), pace);
    await pace.wait(i === 0 ? 'readLong' : 'read');
  }
  pace.bump();

  console.log(GOLEM_ONLY ? 'Dungeon (golem milestone)…' : 'Dungeon…');
  await playDungeon(page, pace, { golemOnly: GOLEM_ONLY });

  console.log(GOLEM_ONLY
    ? 'Done — golem turn-in, holding on journal…'
    : 'Done — holding on quest toast…');
  await pace.wait('readLong');

  const final = join(OUT_DIR, outName);
  const video = page.video();
  await page.close();
  await context.close();
  if (!video) {
    await browser.close();
    throw new Error('No video attached to page');
  }
  await video.saveAs(final);
  await browser.close();
  await rm(tmpDir, { recursive: true, force: true }).catch(() => {});

  const { statSync } = await import('node:fs');
  console.log(`\nSaved: ${final}`);
  console.log(`Size: ${(statSync(final).size / (1024 * 1024)).toFixed(1)} MB`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});

/**
 * Capture showcase screenshots for press / pitch decks.
 *
 *   npm run dev
 *   node tools/capture_screenshots.mjs
 *
 * Writes PNGs to recordings/screenshots/
 */
import { chromium } from 'playwright';
import { mkdir } from 'node:fs/promises';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawn } from 'node:child_process';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = join(ROOT, 'recordings', 'screenshots');
const GAME_URL = 'http://127.0.0.1:5173/?demo=record';
const VIEWPORT = { width: 1920, height: 1080 };

const pause = (ms) => new Promise((r) => setTimeout(r, ms));

async function waitApi(page) {
  await page.waitForFunction(() => window.__VK_RECORD__?.snapshot, null, { timeout: 90_000 });
}

async function snap(page, name) {
  await page.evaluate(() => window.__VK_RECORD__?.hideRecordCursor?.(true));
  await pause(120);
  const path = join(OUT, `${name}.png`);
  await page.screenshot({ path, type: 'png' });
  console.log('  ✓', name);
  return path;
}

async function clickText(page, re, timeout = 20_000) {
  const btn = page.getByRole('button', { name: re }).first();
  await btn.waitFor({ state: 'visible', timeout });
  await btn.click();
}

async function teleport(page, x, y, facing = 1) {
  await page.evaluate(([px, py, f]) => window.__VK_RECORD__.teleport(px, py, f), [x, y, facing]);
  await pause(400);
}

async function waitIdle(page, timeout = 15_000) {
  await page.waitForFunction(() => window.__VK_RECORD__?.waitIdle?.() === true, null, { timeout });
}

async function waitCombat(page, timeout = 20_000) {
  await page.waitForFunction(() => window.__VK_RECORD__?.snapshot?.().combat === true, null, {
    timeout,
  });
}

async function ensureDevServer() {
  try {
    const res = await fetch('http://127.0.0.1:5173/');
    if (res.ok || res.status === 404) return null;
  } catch {
    /* start below */
  }
  console.log('Starting vite…');
  const child = spawn('npm', ['run', 'dev', '--', '--host', '127.0.0.1', '--port', '5173'], {
    cwd: ROOT,
    shell: true,
    stdio: 'pipe',
  });
  for (let i = 0; i < 60; i++) {
    await pause(500);
    try {
      const res = await fetch('http://127.0.0.1:5173/');
      if (res.ok || res.status === 404) {
        console.log('Vite ready');
        return child;
      }
    } catch {
      /* retry */
    }
  }
  throw new Error('Vite failed to start');
}

async function approachAndFight(page, enemyType, shotName) {
  const enemies = await page.evaluate(() => window.__VK_RECORD__.listAliveEnemies());
  const target = enemies.find((e) => e.type === enemyType);
  if (!target) {
    console.log('  skip (no enemy)', enemyType);
    return;
  }
  const tries = [
    [target.x - 1, target.y, 1],
    [target.x + 1, target.y, 3],
    [target.x, target.y + 1, 0],
    [target.x, target.y - 1, 2],
  ];
  let engaged = false;
  for (const [x, y, facing] of tries) {
    await teleport(page, x, y, facing);
    await pause(200);
    const ok = await page.evaluate(() => window.__VK_RECORD__.forceEngageNearby());
    if (ok) {
      engaged = true;
      break;
    }
  }
  if (!engaged) {
    console.log('  skip (could not engage)', enemyType);
    return;
  }
  await pause(1100);
  await page
    .waitForFunction(() => window.__VK_RECORD__?.waitCombatReady?.() === true, null, {
      timeout: 15_000,
    })
    .catch(() => {});
  await page.evaluate(() => window.__VK_RECORD__?.performSmartTurn?.());
  await pause(1300);
  await snap(page, shotName);
}

async function reenterTestRoom(page) {
  await page.goto(GAME_URL, { waitUntil: 'domcontentloaded' });
  await waitApi(page);
  await page.evaluate(() => window.__VK_RECORD__?.hideRecordCursor?.(true));
  await page.waitForSelector('button', { timeout: 90_000 });
  for (let i = 0; i < 50; i++) {
    const n = await page.getByRole('button', { name: /Тестовая комната|Test Room/i }).count();
    if (n > 0) break;
    await pause(400);
  }
  await pause(600);
  await page.getByRole('button', { name: /Тестовая комната|Test Room/i }).first().click();
  await page.waitForFunction(() => window.__VK_RECORD__?.snapshot?.().scene === 'dungeon', null, {
    timeout: 60_000,
  });
  await pause(1000);
}

async function main() {
  await mkdir(OUT, { recursive: true });
  const vite = await ensureDevServer();
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({ viewport: VIEWPORT, deviceScaleFactor: 1 });

  try {
    console.log('\n1) Main menu');
    await page.goto(GAME_URL, { waitUntil: 'domcontentloaded' });
    await waitApi(page);
    await page.evaluate(() => window.__VK_RECORD__?.hideRecordCursor?.(true));
    await page.waitForSelector('button', { timeout: 90_000 });
    await pause(2500);
    await snap(page, '01-main-menu');

    console.log('\n2) Cutscene intro');
    // Recommended party starts intro cutscene
    const begin = page.getByRole('button', { name: /Начать игру/i }).first();
    if (await begin.isVisible().catch(() => false)) {
      await begin.click();
      await pause(500);
    }
    const recommended = page.getByRole('button', { name: /Рекоменд|Готовая|партия/i }).first();
    if (await recommended.isVisible().catch(() => false)) {
      await recommended.click();
    } else {
      // Fallback labels
      await clickText(page, /Рекоменд|партия|Быстрый/i);
    }
    await page.waitForSelector('.cutscene-root', { timeout: 60_000 });
    await pause(1800);
    await snap(page, '02-cutscene-intro');
    // Advance one shot for variety
    await page.keyboard.press('Space');
    await pause(1400);
    await snap(page, '03-cutscene-shot-2');
    // Skip rest
    const skip = page.getByRole('button', { name: /Пропуст|Skip/i }).first();
    if (await skip.isVisible().catch(() => false)) await skip.click();
    else {
      for (let i = 0; i < 6; i++) {
        await page.keyboard.press('Space');
        await pause(400);
      }
    }
    await page.waitForFunction(
      () => !document.querySelector('.cutscene-root') || window.__VK_RECORD__.snapshot().scene === 'dungeon',
      null,
      { timeout: 30_000 },
    ).catch(() => {});
    await pause(1200);

    console.log('\n3) Dungeon atmosphere + wall décor');
    // Near Bayun / banners / torches in m1-dungeon (see m1-test.txt)
    await teleport(page, 3, 18, 3); // look west toward Bayun+torch
    await pause(500);
    await snap(page, '04-dungeon-bayun-approach');

    await teleport(page, 12, 20, 1); // corridor with banners / enemies / torch mix
    await pause(500);
    await snap(page, '05-dungeon-decor-corridor');

    await teleport(page, 6, 24, 2); // chains / quest door area
    await pause(500);
    await snap(page, '06-dungeon-chains-hall');

    console.log('\n4) Dialogue with Bayun');
    await teleport(page, 2, 19, 0); // south of Bayun, face north
    await pause(300);
    const talked = await page.evaluate(() => {
      // Prefer standing adjacent
      window.__VK_RECORD__.teleport(2, 19, 0);
      return window.__VK_RECORD__.talkToBayun();
    });
    if (!talked) {
      await teleport(page, 3, 18, 3);
      await page.evaluate(() => window.__VK_RECORD__.talkToBayun());
    }
    await page.waitForFunction(() => window.__VK_RECORD__?.snapshot?.().dialogue === true, null, {
      timeout: 10_000,
    });
    await pause(900);
    await snap(page, '07-dialogue-bayun');
    await page.evaluate(() => window.__VK_RECORD__.closePanels());
    await pause(400);

    console.log('\n5) Test-room combat showcase');
    await reenterTestRoom(page);

    // Atmospheric hub of test room with campfire
    await teleport(page, 2, 2, 1);
    await pause(600);
    await snap(page, '08-test-hub-campfire');

    const fights = [
      ['kobold-scavenger', '09-combat-kobolds'],
      ['snake-man', '10-combat-snake-man'],
      ['gargoyle', '11-combat-gargoyle'],
      ['cave-troll', '12-combat-cave-troll'],
      ['black-knight', '13-combat-black-knight'],
      ['black-slime', '14-combat-black-slime'],
      ['flying-eye', '15-combat-flying-eye'],
      ['night-lady', '16-combat-night-lady'],
      ['labyrinth-minotaur', '17-combat-minotaur'],
      ['crimson-sorcerer', '18-combat-crimson-sorcerer'],
    ];

    for (const [type, name] of fights) {
      console.log('  fight', type);
      // Fresh room each fight so combat state is clean
      await reenterTestRoom(page);
      await approachAndFight(page, type, name);
    }

    console.log('\nDone →', OUT);
  } finally {
    await browser.close();
    if (vite) vite.kill();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

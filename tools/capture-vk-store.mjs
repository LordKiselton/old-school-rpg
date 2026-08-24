/**
 * 16:9 store screenshots for VK Play (max ~500 KB jpeg).
 *
 *   npm run screenshots:vk
 *
 * Writes to recordings/vk-store/
 */
import { chromium } from 'playwright';
import { mkdir } from 'node:fs/promises';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawn } from 'node:child_process';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = join(ROOT, 'recordings', 'vk-store');
const GAME_URL = 'http://127.0.0.1:5173/?demo=record';
const VIEWPORT = { width: 1920, height: 1080 };

const pause = (ms) => new Promise((r) => setTimeout(r, ms));

async function waitApi(page) {
  await page.waitForFunction(() => window.__VK_RECORD__?.snapshot, null, { timeout: 120_000 });
}

async function snap(page, name) {
  await page.evaluate(() => window.__VK_RECORD__?.hideRecordCursor?.(true));
  await pause(200);
  const path = join(OUT, `${name}.jpg`);
  await page.screenshot({ path, type: 'jpeg', quality: 82 });
  console.log('  ✓', name);
}

async function teleport(page, x, y, facing = 1) {
  await page.evaluate(([px, py, f]) => window.__VK_RECORD__.teleport(px, py, f), [x, y, facing]);
  await pause(450);
}

async function ensureDevServer() {
  try {
    const res = await fetch('http://127.0.0.1:5173/');
    if (res.ok || res.status === 404) return null;
  } catch {
    /* start */
  }
  console.log('Starting vite…');
  const child = spawn('npm', ['run', 'dev', '--', '--host', '127.0.0.1', '--port', '5173'], {
    cwd: ROOT,
    shell: true,
    stdio: 'pipe',
  });
  for (let i = 0; i < 80; i++) {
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

async function startRecommended(page) {
  const begin = page.getByRole('button', { name: /Начать игру/i }).first();
  if (await begin.isVisible().catch(() => false)) {
    await begin.click();
    await pause(400);
  }
  const rec = page.getByRole('button', { name: /Рекоменд/i }).first();
  await rec.waitFor({ state: 'visible', timeout: 20_000 });
  await rec.click();
}

async function skipCutscene(page) {
  const skip = page.getByRole('button', { name: /Пропуст|Skip/i }).first();
  if (await skip.isVisible().catch(() => false)) {
    await skip.click();
  } else {
    for (let i = 0; i < 8; i++) {
      await page.keyboard.press('Space');
      await pause(250);
    }
  }
  await page.waitForFunction(
    () => !document.querySelector('.cutscene-root'),
    null,
    { timeout: 25_000 },
  ).catch(() => {});
  await pause(800);
}

async function main() {
  await mkdir(OUT, { recursive: true });
  const vite = await ensureDevServer();
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({ viewport: VIEWPORT, deviceScaleFactor: 1 });

  try {
    await page.goto(GAME_URL, { waitUntil: 'domcontentloaded' });
    await waitApi(page);
    await page.evaluate(() => window.__VK_RECORD__?.hideRecordCursor?.(true));
    await page.waitForSelector('button', { timeout: 120_000 });
    await pause(1800);

    console.log('menu');
    await snap(page, '01-menu');

    const begin = page.getByRole('button', { name: /Начать игру/i }).first();
    if (await begin.isVisible().catch(() => false)) {
      await begin.click();
      await pause(500);
      await snap(page, '02-menu-start');
    }

    console.log('intro cutscene');
    await startRecommended(page);
    await page.waitForSelector('.cutscene-root', { timeout: 60_000 });
    await pause(1600);
    await snap(page, '03-cutscene-intro-1');
    await page.keyboard.press('Space');
    await pause(1400);
    await snap(page, '04-cutscene-intro-2');
    await page.keyboard.press('Space');
    await pause(1400);
    await snap(page, '05-cutscene-intro-3');
    await skipCutscene(page);

    await page.waitForFunction(
      () => window.__VK_RECORD__?.snapshot?.().scene === 'dungeon',
      null,
      { timeout: 30_000 },
    );
    await pause(700);

    console.log('dungeon');
    await snap(page, '06-dungeon-start');
    await teleport(page, 10, 10, 1);
    await snap(page, '07-dungeon-hall');
    await teleport(page, 18, 18, 0);
    await snap(page, '08-dungeon-corridor');
    await teleport(page, 30, 10, 1);
    await snap(page, '09-dungeon-doorway');

    const doorOk = await page.evaluate(() => window.__VK_RECORD__.promptDoorAt(31, 10));
    if (doorOk) {
      await pause(600);
      await snap(page, '10-door-prompt');
      const openBtn = page.getByRole('button', { name: /^Открыть/ }).first();
      if (await openBtn.isVisible().catch(() => false)) {
        await openBtn.click();
        await pause(900);
      } else {
        await page.evaluate(() => window.__VK_RECORD__.closePanels());
      }
    }

    const npcs = await page.evaluate(() => window.__VK_RECORD__.listNpcs());
    const bayun = npcs.find((n) => n.type === 'bayun');
    if (bayun) {
      console.log('bayun');
      await teleport(page, bayun.x, bayun.y + 1, 0);
      await snap(page, '11-dungeon-bayun');
      await page.evaluate(() => window.__VK_RECORD__.talkToBayun());
      await page.waitForFunction(() => window.__VK_RECORD__?.snapshot?.().dialogue === true, null, {
        timeout: 8_000,
      }).catch(() => {});
      await pause(800);
      await snap(page, '12-dialogue-bayun');
      await page.evaluate(() => window.__VK_RECORD__.closePanels());
      await pause(300);
      await page.evaluate(() => window.__VK_RECORD__.openBayunShop());
      await pause(700);
      await snap(page, '13-shop-bayun');
      await page.keyboard.press('Escape');
      await pause(400);
    }

    console.log('overlays');
    await page.evaluate(() => window.__VK_RECORD__.setOverlay('inventory'));
    await pause(500);
    await snap(page, '14-inventory');
    await page.evaluate(() => window.__VK_RECORD__.setOverlay('character'));
    await pause(500);
    await snap(page, '15-character');
    await page.evaluate(() => window.__VK_RECORD__.setOverlay('spells'));
    await pause(500);
    await snap(page, '16-spells');
    await page.evaluate(() => window.__VK_RECORD__.setOverlay('quests'));
    await pause(500);
    await snap(page, '17-quests');
    await page.evaluate(() => window.__VK_RECORD__.setOverlay('map'));
    await pause(500);
    await snap(page, '18-map');
    await page.evaluate(() => window.__VK_RECORD__.setOverlay('settings'));
    await pause(500);
    await snap(page, '19-settings');
    await page.evaluate(() => window.__VK_RECORD__.setOverlay(null));
    await pause(300);

    const camp = await page.evaluate(() => window.__VK_RECORD__.promptCampfire());
    if (camp) {
      await pause(500);
      await snap(page, '20-campfire');
      await page.keyboard.press('Escape');
      await pause(300);
    }

    console.log('combat');
    const enemies = await page.evaluate(() => window.__VK_RECORD__.listAliveEnemies());
    const target = enemies[0];
    if (target) {
      const tries = [
        [target.x - 1, target.y, 1],
        [target.x + 1, target.y, 3],
        [target.x, target.y + 1, 0],
        [target.x, target.y - 1, 2],
      ];
      for (const [x, y, facing] of tries) {
        await teleport(page, x, y, facing);
        const ok = await page.evaluate(() => window.__VK_RECORD__.forceEngageNearby());
        if (ok) break;
      }
      await page
        .waitForFunction(() => window.__VK_RECORD__?.waitCombatReady?.() === true, null, {
          timeout: 12_000,
        })
        .catch(() => {});
      await page.evaluate(() => window.__VK_RECORD__?.performSmartTurn?.());
      await pause(1400);
      await snap(page, '21-combat');
      await page.keyboard.press('Escape');
      await pause(400);
      await snap(page, '22-combat-settings');
      await page.keyboard.press('Escape');
      await pause(300);
    }

    console.log('outro');
    await page.evaluate(() => {
      window.__VK_RECORD__.setOverlay(null);
      window.__VK_RECORD__.playCutscene('demo-outro');
    });
    await page.waitForSelector('.cutscene-root', { timeout: 15_000 }).catch(() => {});
    await pause(1600);
    await snap(page, '23-cutscene-outro');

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

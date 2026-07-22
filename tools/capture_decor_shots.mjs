/**
 * Extra décor-focused screenshots (wall twins + torch).
 * Assumes vite on :5173. Run: node tools/capture_decor_shots.mjs
 */
import { chromium } from 'playwright';
import { mkdir } from 'node:fs/promises';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = join(ROOT, 'recordings', 'screenshots');
const GAME_URL = 'http://127.0.0.1:5173/?demo=record';
const pause = (ms) => new Promise((r) => setTimeout(r, ms));

async function main() {
  await mkdir(OUT, { recursive: true });
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
  await page.goto(GAME_URL, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.__VK_RECORD__?.snapshot, null, { timeout: 90_000 });
  await page.evaluate(() => window.__VK_RECORD__?.hideRecordCursor?.(true));
  await page.waitForSelector('button', { timeout: 90_000 });
  for (let i = 0; i < 40; i++) {
    if ((await page.getByRole('button', { name: /Начать игру/i }).count()) > 0) break;
    await pause(400);
  }
  await page.getByRole('button', { name: /Начать игру/i }).click();
  await pause(500);
  await page.getByRole('button', { name: /Рекомендованная партия/i }).click();
  await page.waitForSelector('.cutscene-root', { timeout: 60_000 });
  const skip = page.getByRole('button', { name: /Пропуст/i }).first();
  if (await skip.isVisible().catch(() => false)) await skip.click();
  else for (let i = 0; i < 8; i++) { await page.keyboard.press('Space'); await pause(300); }
  await page.waitForFunction(() => window.__VK_RECORD__?.snapshot?.().scene === 'dungeon', null, { timeout: 30_000 });
  await pause(800);

  const shots = [
    // Face west into banner+torch wall (m1 y=20)
    ['19-decor-banners-torch', 5, 20, 3],
    // Face north/west into skull / relief zone
    ['20-decor-skull-niche', 14, 12, 3],
    // Chains hall looking at & walls
    ['21-decor-chains-wall', 10, 24, 1],
    // Weapons rack %
    ['22-decor-weapons-wall', 24, 20, 1],
    // Tall geometry / torch corner near start
    ['23-atmosphere-torch-corner', 2, 15, 0],
  ];

  for (const [name, x, y, f] of shots) {
    await page.evaluate(([px, py, facing]) => {
      window.__VK_RECORD__.teleport(px, py, facing);
      window.__VK_RECORD__.hideRecordCursor(true);
    }, [x, y, f]);
    await pause(700);
    await page.screenshot({ path: join(OUT, `${name}.png`), type: 'png' });
    console.log('✓', name);
  }

  await browser.close();
  console.log('Done →', OUT);
}

main().catch((e) => { console.error(e); process.exit(1); });

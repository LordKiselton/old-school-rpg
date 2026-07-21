#!/usr/bin/env python3
"""Record a gameplay walkthrough: main menu → first quest complete.

Requires: pip install playwright && playwright install chromium
Run dev server separately: npm run dev

Output: recordings/vk-rpg-quest1-<timestamp>.webm (1920×1080, no letterbox)
"""
from __future__ import annotations

import asyncio
import glob
import os
import shutil
import sys
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
OUT_DIR = ROOT / "recordings"
URL = "http://127.0.0.1:5173/?demo=record"
VIEWPORT = {"width": 1920, "height": 1080}


async def pause(ms: int) -> None:
    await asyncio.sleep(ms / 1000)


async def click_text(page, text: str, timeout: float = 30_000) -> None:
    await page.get_by_role("button", name=text, exact=False).first.click(timeout=timeout)


async def advance_cutscene(page, read_ms: int = 2800) -> None:
    """Finish typing, let viewer read, go to next panel."""
    await page.mouse.click(960, 540)
    await pause(350)
    await page.mouse.click(960, 540)
    await pause(read_ms)


async def main() -> int:
    try:
        from playwright.async_api import async_playwright
    except ImportError:
        print("Install Playwright: pip install playwright && playwright install chromium", file=sys.stderr)
        return 1

    OUT_DIR.mkdir(exist_ok=True)
    stamp = time.strftime("%Y%m%d-%H%M%S")
    out_name = f"vk-rpg-quest1-{stamp}.webm"
    video_tmp = OUT_DIR / f".tmp-{stamp}"

    async with async_playwright() as p:
        browser = await p.chromium.launch(headless=True)
        context = await browser.new_context(
            viewport=VIEWPORT,
            record_video_dir=str(video_tmp),
            record_video_size=VIEWPORT,
            device_scale_factor=1,
            color_scheme="dark",
        )
        page = await context.new_page()

        print("Opening game…")
        await page.goto(URL, wait_until="networkidle", timeout=120_000)

        # Loading screen → main menu
        await page.wait_for_selector("button.confirm", timeout=120_000)
        await pause(2800)

        print("Main menu…")
        await click_text(page, "Начать игру")
        await pause(1800)

        print("Recommended party…")
        await click_text(page, "Рекомендованная партия")

        # Intro cutscene (3 panels)
        print("Intro cutscene…")
        await page.wait_for_selector(".cutscene-root", timeout=30_000)
        await pause(1500)
        for i in range(3):
            print(f"  panel {i + 1}/3")
            await advance_cutscene(page, read_ms=3200 if i == 0 else 2600)

        # Wait for dungeon + auto demo driver
        print("Dungeon playthrough (automated)…")
        await page.wait_for_function(
            "() => window.__VK_DEMO__ && typeof window.__VK_DEMO__.start === 'function'",
            timeout=30_000,
        )
        await page.evaluate("window.__VK_DEMO__.start()")

        await page.wait_for_function(
            "() => window.__VK_DEMO__?.done === true || window.__VK_DEMO__?.error",
            timeout=600_000,
        )
        err = await page.evaluate("window.__VK_DEMO__?.error")
        if err:
            raise RuntimeError(f"Demo failed: {err}")

        print("Quest complete — hold on reward toast…")
        await pause(4500)

        video_path = await page.video.path()
        await context.close()
        await browser.close()

    final = OUT_DIR / out_name
    shutil.move(video_path, final)
    if video_tmp.exists():
        shutil.rmtree(video_tmp, ignore_errors=True)

    # Playwright sometimes leaves stray webm in tmp dir — grab newest if move failed
    if not final.exists():
        candidates = sorted(glob.glob(str(video_tmp / "*.webm")), key=os.path.getmtime)
        if candidates:
            shutil.move(candidates[-1], final)

    print(f"\nSaved: {final}")
    print(f"Size: {final.stat().st_size / (1024 * 1024):.1f} MB")
    return 0


if __name__ == "__main__":
    raise SystemExit(asyncio.run(main()))

"""Crop hero portraits to a fixed square — top-aligned, horizontally centered."""

from __future__ import annotations

import re
import sys
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
PORTRAITS = ROOT / "public" / "sprites" / "portraits"
OUT_SIZE = 240
HERO_RE = re.compile(r"^(knight|mage|rogue|cleric)-(m|f)-\d+\.png$")


def top_center_square(img: Image.Image, size: int) -> Image.Image:
    w, h = img.size
    side = min(w, h)
    left = (w - side) // 2
    top = 0
    cropped = img.crop((left, top, left + side, top + side))
    if cropped.size[0] != size:
        cropped = cropped.resize((size, size), Image.Resampling.LANCZOS)
    return cropped


def main() -> int:
    paths = sorted(p for p in PORTRAITS.glob("*.png") if HERO_RE.match(p.name))
    if not paths:
        print("No hero portraits found.", file=sys.stderr)
        return 1

    for path in paths:
        with Image.open(path) as src:
            rgb = src.convert("RGB")
            out = top_center_square(rgb, OUT_SIZE)
            out.save(path, format="PNG", optimize=True)
        print(f"{path.name}: {src.size} -> {OUT_SIZE}x{OUT_SIZE}")

    print(f"Done: {len(paths)} portraits.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())

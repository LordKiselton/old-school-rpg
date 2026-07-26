#!/usr/bin/env python3
"""Nearest-neighbor downscale for shipped public/ PNGs (STYLE.md pipeline).

Skips _candidates/. Only rewrites files larger than the target max edge.
Run from repo root: python tools/downscale_public_assets.py
"""
from __future__ import annotations

import sys
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
PUBLIC = ROOT / "public"


def max_edge_for(rel: Path) -> int:
  """Target max(width, height) by asset role."""
  parts = rel.parts
  name = rel.name.lower()

  if "audio" in parts:
    return 10_000  # never touch

  # UI icons — displayed tiny; 256 is 4× a 64px slot.
  if parts[:2] == ("sprites", "spells"):
    return 256
  if parts[:2] == ("sprites", "items"):
    return 256
  if parts[:2] == ("sprites", "skills"):
    return 256
  if parts[:2] == ("sprites", "ui"):
    return 256
  if parts[:2] == ("ui", "nav"):
    return 256

  if parts[:2] == ("sprites", "portraits"):
    return 256

  if parts[:2] == ("sprites", "tiles"):
    return 256
  if parts[:2] == ("sprites", "sky"):
    return 1024  # wide skies; cap longest edge

  if parts[0] == "cutscenes":
    return 768  # 16:9 panels

  if parts[0] == "ui":
    # menu key-art plates
    if "menu" in name or name.startswith("logo"):
      return 768
    return 512

  # monsters / npcs / props / vfx / legacy root sprites
  if parts[0] == "sprites":
    return 256

  return 512


def resize_nn(im: Image.Image, max_edge: int) -> Image.Image:
  w, h = im.size
  longest = max(w, h)
  if longest <= max_edge:
    return im
  scale = max_edge / longest
  nw = max(1, int(round(w * scale)))
  nh = max(1, int(round(h * scale)))
  return im.resize((nw, nh), Image.Resampling.NEAREST)


def process(path: Path) -> tuple[int, int] | None:
  rel = path.relative_to(PUBLIC)
  if "_candidates" in rel.parts:
    return None
  if path.suffix.lower() != ".png":
    return None

  max_edge = max_edge_for(rel)
  before = path.stat().st_size
  with Image.open(path) as im:
    im.load()
    # Keep palette / alpha modes intact where possible.
    out = resize_nn(im, max_edge)
    if out.size == im.size:
      return None
    # Convert uncommon modes so PNG save is reliable.
    if out.mode not in ("RGBA", "RGB", "P", "L", "LA"):
      out = out.convert("RGBA")
    out.save(path, format="PNG", optimize=True)
  after = path.stat().st_size
  return before, after


def main() -> int:
  if not PUBLIC.is_dir():
    print("public/ missing", file=sys.stderr)
    return 1

  changed = 0
  saved = 0
  for path in sorted(PUBLIC.rglob("*.png")):
    result = process(path)
    if result is None:
      continue
    before, after = result
    changed += 1
    saved += before - after
    rel = path.relative_to(PUBLIC)
    print(f"  {before/1024:7.0f}K -> {after/1024:6.0f}K  {rel.as_posix()}")

  print(f"\nRewrote {changed} files, saved {saved/1024/1024:.1f} MB")
  return 0


if __name__ == "__main__":
  raise SystemExit(main())

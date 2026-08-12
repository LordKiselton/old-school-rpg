"""Unify hero portrait visual style — pixel grid + limited palette.

Downscale → quantize (~32 colors, Floyd–Steinberg) → upscale with nearest-neighbor.
Preserves identity/composition; makes smooth painted portraits match the older pixel-art set.
"""

from __future__ import annotations

import argparse
import re
import shutil
import sys
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
PORTRAITS = ROOT / "public" / "sprites" / "portraits"
OUT_SIZE = 240
HERO_RE = re.compile(r"^(knight|mage|rogue|cleric)-(m|f)-\d+\.png$")
DEFAULT_BACKUP = ROOT / "public" / "sprites" / "portraits" / "_backup-pre-unify"


def unify(
    img: Image.Image,
    *,
    internal: int = 96,
    colors: int = 32,
    out_size: int = OUT_SIZE,
) -> Image.Image:
    rgb = img.convert("RGB")
    small = rgb.resize((internal, internal), Image.Resampling.BOX)
    q = small.quantize(
        colors=colors,
        method=Image.Quantize.MEDIANCUT,
        dither=Image.Dither.FLOYDSTEINBERG,
    )
    return q.convert("RGB").resize((out_size, out_size), Image.Resampling.NEAREST)


def hero_paths() -> list[Path]:
    return sorted(p for p in PORTRAITS.glob("*.png") if HERO_RE.match(p.name))


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--internal", type=int, default=96, help="Downscale side before quantize (default: 96)")
    parser.add_argument("--colors", type=int, default=32, help="Palette size (default: 32)")
    parser.add_argument("--backup", type=Path, default=DEFAULT_BACKUP, help="Backup dir (default: portraits/_backup-pre-unify)")
    parser.add_argument("--dry-run", action="store_true", help="Write previews to tools/.out/portraits-unified/ instead of overwriting")
    args = parser.parse_args()

    paths = hero_paths()
    if not paths:
        print("No hero portraits found.", file=sys.stderr)
        return 1

    if args.dry_run:
        out_dir = ROOT / "tools" / ".out" / "portraits-unified"
        out_dir.mkdir(parents=True, exist_ok=True)
        dest_root = out_dir
    else:
        args.backup.mkdir(parents=True, exist_ok=True)
        dest_root = PORTRAITS

    for path in paths:
        with Image.open(path) as src:
            out = unify(src, internal=args.internal, colors=args.colors)
            if args.dry_run:
                dest = dest_root / path.name
            else:
                backup = args.backup / path.name
                if not backup.exists():
                    shutil.copy2(path, backup)
                dest = path
            out.save(dest, format="PNG", optimize=True)
        print(f"{path.name}: {src.size} -> unified {OUT_SIZE}x{OUT_SIZE} (internal={args.internal}, colors={args.colors})")

    if args.dry_run:
        print(f"Dry run: {len(paths)} previews in {dest_root}")
    else:
        print(f"Done: {len(paths)} portraits. Backups in {args.backup}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())

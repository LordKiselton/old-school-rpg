"""Process cursor art into crisp game-ready PNGs (64×64 by default)."""

from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
SRC_DIR = ROOT / "tools" / ".cursor-src"
OUT_DIR = ROOT / "public" / "ui" / "cursors"
ASSET_DIR = Path(r"C:\Users\adkop\.cursor\projects\c-old-school-rpg\assets")

DEFAULT_CANVAS = 64
DEFAULT_ICON_MAX = 58
DEFAULT_TIP = (6, 6)

CURSORS: dict[str, str] = {
    "cursor-wizard-hand-src.png": "wizard-hand",
    "cursor-dagger-src.png": "dagger",
    "cursor-crystal-src.png": "crystal",
    "cursor-gauntlet-src.png": "gauntlet",
    "cursor-gauntlet-v2-src.png": "gauntlet",
    "cursor-rune-arrow-src.png": "rune-arrow",
}


def strip_checkerboard(img: Image.Image) -> Image.Image:
    rgba = img.convert("RGBA")
    px = rgba.load()
    w, h = rgba.size
    for y in range(h):
        for x in range(w):
            r, g, b, a = px[x, y]
            if a < 16:
                px[x, y] = (0, 0, 0, 0)
                continue
            if abs(r - g) < 14 and abs(g - b) < 14 and r > 175:
                px[x, y] = (0, 0, 0, 0)
    return rgba


def opaque_bounds(img: Image.Image) -> tuple[int, int, int, int] | None:
    px = img.load()
    w, h = img.size
    xs, ys, xe, ye = w, h, -1, -1
    for y in range(h):
        for x in range(w):
            if px[x, y][3] > 32:
                xs = min(xs, x)
                ys = min(ys, y)
                xe = max(xe, x)
                ye = max(ye, y)
    if xe < 0:
        return None
    pad = max(2, min(w, h) // 64)
    xs = max(0, xs - pad)
    ys = max(0, ys - pad)
    xe = min(w, xe + 1 + pad)
    ye = min(h, ye + 1 + pad)
    return xs, ys, xe, ye


def find_hotspot(img: Image.Image) -> tuple[int, int]:
    px = img.load()
    w, h = img.size
    best = (0, 0)
    best_score = 10**9
    for y in range(h):
        for x in range(w):
            if px[x, y][3] > 128:
                score = x + y
                if score < best_score:
                    best_score = score
                    best = (x, y)
    return best


def pixel_downscale(img: Image.Image, target_max: int) -> Image.Image:
    """Integer-step downscale keeps pixel-art crisp (no mushy LANCZOS mush)."""
    current = img.convert("RGBA")
    while max(current.size) > target_max * 2:
        nw = max(1, current.width // 2)
        nh = max(1, current.height // 2)
        current = current.resize((nw, nh), Image.Resampling.BOX)
    ratio = target_max / max(current.size)
    nw = max(1, int(round(current.width * ratio)))
    nh = max(1, int(round(current.height * ratio)))
    return current.resize((nw, nh), Image.Resampling.NEAREST)


def pointer_tint(img: Image.Image) -> Image.Image:
    """Hover variant: warmer gold trim + brighter metal highlights."""
    rgba = img.convert("RGBA")
    px = rgba.load()
    w, h = rgba.size
    for y in range(h):
        for x in range(w):
            r, g, b, a = px[x, y]
            if a < 32:
                continue
            lum = 0.299 * r + 0.587 * g + 0.114 * b
            # Gold trim / warm highlights
            if r > 150 and g > 120 and b < 130:
                r = min(255, int(r * 1.08 + 18))
                g = min(255, int(g * 1.05 + 10))
                b = max(0, int(b * 0.9))
            elif lum > 170:
                r = min(255, int(r * 1.12 + 8))
                g = min(255, int(g * 1.12 + 8))
                b = min(255, int(b * 1.12 + 8))
            else:
                r = min(255, int(r * 1.06 + 4))
                g = min(255, int(g * 1.06 + 4))
                b = min(255, int(b * 1.06 + 4))
            px[x, y] = (r, g, b, a)
    return rgba


def pack_cursor(
    icon: Image.Image,
    hotspot_local: tuple[int, int],
    *,
    canvas: int,
    tip_at: tuple[int, int],
) -> tuple[Image.Image, tuple[int, int]]:
    iw, ih = icon.size
    hx, hy = hotspot_local
    tx, ty = tip_at
    ox = tx - hx
    oy = ty - hy
    out = Image.new("RGBA", (canvas, canvas), (0, 0, 0, 0))
    out.paste(icon, (ox, oy), icon)
    return out, (tx, ty)


def process_one(
    src: Path,
    out_id: str,
    *,
    canvas: int,
    icon_max: int,
    tip_at: tuple[int, int],
) -> dict:
    with Image.open(src) as raw:
        img = strip_checkerboard(raw)
    bounds = opaque_bounds(img)
    if not bounds:
        raise RuntimeError(f"No opaque pixels in {src.name}")
    cropped = img.crop(bounds)
    tip_local = find_hotspot(cropped)

    icon = pixel_downscale(cropped, icon_max)
    # Re-find tip after downscale (scale coords)
    sx = icon.width / cropped.width
    sy = icon.height / cropped.height
    tip_scaled = (int(round(tip_local[0] * sx)), int(round(tip_local[1] * sy)))

    normal, hotspot = pack_cursor(icon, tip_scaled, canvas=canvas, tip_at=tip_at)
    pointer_icon = pixel_downscale(pointer_tint(cropped), icon_max)
    pointer, _ = pack_cursor(pointer_icon, tip_scaled, canvas=canvas, tip_at=tip_at)

    OUT_DIR.mkdir(parents=True, exist_ok=True)
    normal.save(OUT_DIR / f"{out_id}.png", format="PNG")
    pointer.save(OUT_DIR / f"{out_id}-pointer.png", format="PNG")

    labels = {
        "gauntlet": "Gauntlet",
        "wizard-hand": "Wizard Hand",
        "dagger": "Dagger",
        "crystal": "Crystal",
        "rune-arrow": "Rune Arrow",
    }
    return {
        "id": out_id,
        "label": labels.get(out_id, out_id.replace("-", " ").title()),
        "hotspot": list(hotspot),
        "size": canvas,
        "normal": f"/ui/cursors/{out_id}.png",
        "pointer": f"/ui/cursors/{out_id}-pointer.png",
    }


def resolve_src(src_name: str) -> Path | None:
    for base in (ASSET_DIR, SRC_DIR):
        p = base / src_name
        if p.exists():
            return p
    return None


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--only", help="Process single output id (e.g. gauntlet)")
    parser.add_argument("--src", help="Override source filename")
    parser.add_argument("--canvas", type=int, default=DEFAULT_CANVAS)
    parser.add_argument("--icon-max", type=int, default=DEFAULT_ICON_MAX)
    parser.add_argument("--tip", type=int, nargs=2, default=DEFAULT_TIP, metavar=("X", "Y"))
    args = parser.parse_args()

    tip_at = (args.tip[0], args.tip[1])
    icon_max = args.icon_max

    jobs: list[tuple[Path, str]] = []
    if args.src and args.only:
        src = resolve_src(args.src)
        if not src:
            print(f"Source not found: {args.src}", file=sys.stderr)
            return 1
        jobs.append((src, args.only))
    elif args.only:
        for src_name, out_id in CURSORS.items():
            if out_id != args.only:
                continue
            src = resolve_src(src_name)
            if src:
                jobs.append((src, out_id))
        if not jobs:
            print(f"No source for id: {args.only}", file=sys.stderr)
            return 1
        # Prefer v2 for gauntlet
        if args.only == "gauntlet":
            v2 = resolve_src("cursor-gauntlet-v2-src.png")
            if v2:
                jobs = [(v2, "gauntlet")]
    else:
        seen: set[str] = set()
        for src_name, out_id in CURSORS.items():
            if out_id in seen:
                continue
            src = resolve_src(src_name)
            if not src:
                continue
            if out_id == "gauntlet":
                v2 = resolve_src("cursor-gauntlet-v2-src.png")
                if v2:
                    src = v2
            jobs.append((src, out_id))
            seen.add(out_id)

    manifest_path = OUT_DIR / "manifest.json"
    existing: list[dict] = []
    if manifest_path.exists():
        existing = json.loads(manifest_path.read_text(encoding="utf-8"))

    updated: dict[str, dict] = {e["id"]: e for e in existing}
    for src, out_id in jobs:
        info = process_one(src, out_id, canvas=args.canvas, icon_max=icon_max, tip_at=tip_at)
        updated[out_id] = info
        hx, hy = info["hotspot"]
        print(f"{out_id}: {args.canvas}x{args.canvas} from {src.name}, hotspot ({hx},{hy})")

    meta = list(updated.values())
    meta.sort(key=lambda e: e["id"])
    manifest_path.parent.mkdir(parents=True, exist_ok=True)
    manifest_path.write_text(json.dumps(meta, indent=2), encoding="utf-8")
    print(f"Done -> {OUT_DIR}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())

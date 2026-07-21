"""Convert a generated near-white/checkerboard sprite background to hard alpha.

Only neutral, bright pixels connected to a canvas edge are removed. Light details
enclosed by the character's dark outline (eyes, teeth, metal highlights) remain.
All retained pixels become fully opaque to satisfy the raycaster asset contract.
"""

from __future__ import annotations

import argparse
from collections import deque
from pathlib import Path

from PIL import Image


def is_background(pixel: tuple[int, int, int, int]) -> bool:
    red, green, blue, _ = pixel
    return min(red, green, blue) >= 215 and max(red, green, blue) - min(red, green, blue) <= 18


def clean_background(source: Path, destination: Path) -> None:
    image = Image.open(source).convert("RGBA")
    pixels = image.load()
    width, height = image.size

    outside = bytearray(width * height)
    queue: deque[tuple[int, int]] = deque()

    def enqueue(x: int, y: int) -> None:
        index = y * width + x
        if outside[index] or not is_background(pixels[x, y]):
            return
        outside[index] = 1
        queue.append((x, y))

    for x in range(width):
        enqueue(x, 0)
        enqueue(x, height - 1)
    for y in range(height):
        enqueue(0, y)
        enqueue(width - 1, y)

    while queue:
        x, y = queue.popleft()
        if x > 0:
            enqueue(x - 1, y)
        if x + 1 < width:
            enqueue(x + 1, y)
        if y > 0:
            enqueue(x, y - 1)
        if y + 1 < height:
            enqueue(x, y + 1)

    output = Image.new("RGBA", image.size, (0, 0, 0, 0))
    output_pixels = output.load()
    for y in range(height):
        for x in range(width):
            if not outside[y * width + x]:
                red, green, blue, _ = pixels[x, y]
                output_pixels[x, y] = (red, green, blue, 255)

    destination.parent.mkdir(parents=True, exist_ok=True)
    output.save(destination)


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("source", type=Path)
    parser.add_argument("destination", type=Path)
    args = parser.parse_args()
    clean_background(args.source, args.destination)


if __name__ == "__main__":
    main()

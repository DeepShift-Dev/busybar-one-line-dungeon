#!/usr/bin/env python3
"""
Draws One-Line Dungeon's two app icons: the game's twenty-sided die, seen face on.

    .tools/venv/bin/python tools/make_icon.py

Writes src/appmeta/icon_front_8x8.png and src/appmeta/icon_back_11x11.png, following BUSY's icon rules:

- Front, 8x8: the die itself on a clear background, a filled silhouette with no outline. One material (violet
  resin) in three strongly different tones lit from the top right: the top facets light, the front face in the base
  tone, the lower facets in shadow, and the right edge lit.
- Back, 11x11: the same die in one grey (#888888) with no shading, the front face marked by clear lines.

Every pixel is fully opaque or fully clear. Needs Pillow.
"""

from pathlib import Path

from PIL import Image

APPMETA = Path(__file__).resolve().parent.parent / "src/appmeta"

COLORS = {
    "H": (0xE8, 0xC8, 0xFF, 255),  # highlight
    "B": (0xA0, 0x60, 0xF0, 255),  # base
    "S": (0x48, 0x20, 0x88, 255),  # shadow
    "#": (0x88, 0x88, 0x88, 255),  # the back display's one grey
}

FRONT = (
    "...HH...",
    ".HHBBHH.",
    "HHBBBBHH",
    "SBBBBBBH",
    "SBBBBBBH",
    "SSSSSSBB",
    ".SSSSBB.",
    "...SS...",
)

BACK = (
    "....###....",
    "..###.###..",
    ".###.#.###.",
    "###.###.###",
    "##.#####.##",
    "#.#######.#",
    "#.........#",
    "###########",
    ".#########.",
    "..#######..",
    "....###....",
)


def draw(rows):
    im = Image.new("RGBA", (len(rows[0]), len(rows)), (0, 0, 0, 0))
    for y, row in enumerate(rows):
        for x, mark in enumerate(row):
            if mark in COLORS:
                im.putpixel((x, y), COLORS[mark])
    return im


def main():
    draw(FRONT).save(APPMETA / "icon_front_8x8.png")
    draw(BACK).save(APPMETA / "icon_back_11x11.png")


if __name__ == "__main__":
    main()

#!/usr/bin/env python3
"""
How wide a text comes out on the BUSY Bar, in pixels: python3 tools/text_width.py <font> "text" ["text" ...]

Reads the fonts' own advances from busy-lib (node_modules). The front display is 72 px wide; the back one has
148 px to the left of the BUSY Bar's status bar. Used to keep every card and label of the app within its room.

Letter widths are measured from the BUSY Bar's built-in fonts (SIL Open Font License 1.1, based on Ark Pixel
Font, © 2021 TakWolf, © 2024-2026 Flipper FZCO).
"""
import json
import sys
from pathlib import Path

MAPS = Path(__file__).resolve().parent.parent / "node_modules/@busy-app/busy-lib/dist/Utils/font/maps"


def widths(font):
    raw = json.loads((MAPS / f"{font}.json").read_text())["fonts"][font]
    runs, table, prev = raw["runs"], [], raw["firstCode"]
    for i in range(0, len(runs), 5):
        first = prev + runs[i]
        last = first + runs[i + 1]
        table.append((first, last, runs[i + 2]))
        prev = last
    return {chr(c): next((w for a, b, w in table if a <= c <= b), raw["fallback"][0]) for c in range(32, 127)}


def width(table, text):
    # The bar draws printable ASCII only; anything else counts as a space here.
    return sum(table.get(letter, table[" "]) for letter in text) - 1 if text else 0


if __name__ == "__main__":
    if len(sys.argv) < 3:
        sys.exit('usage: text_width.py <font> "text" ["text" ...]   (fonts: tiny small normal bold large ...)')
    table = widths(sys.argv[1])
    for text in sys.argv[2:]:
        print(f"{width(table, text):4d}  {text}")

#!/usr/bin/env python3
"""
Draws One-Line Dungeon's animations: every .anim under src/animations.

    .tools/venv/bin/python tools/make_art.py [--sheets <folder>]

Everything is drawn here, pixel by pixel, for this game: the hero walking down the hall of each floor, the
portraits of the foes and of the things in the rooms, the twenty-sided die tumbling, the puff of smoke when a foe
is beaten. The frames are packed with the BUSY Bar firmware's own encoder (scripts/seq2anim.py of
github.com/busy-app/busybar-firmware), found in .tools/firmware-encoder/scripts or BUSY_FIRMWARE_SCRIPTS.

--sheets also writes the pictures enlarged, to look at without a BUSY Bar.

Why animation files: the firmware plays a .anim by itself, 25 frames a second, while the app only names it.
Drawing a frame from the app's JavaScript costs a request to the BUSY Bar each time (about 3.5 a second at best).
"""

import json
import math
import os
import random
import sys
import tempfile
import types
from pathlib import Path

from PIL import Image

HERE = Path(__file__).resolve().parent
APP = HERE.parent
ENCODER = Path(os.environ.get("BUSY_FIRMWARE_SCRIPTS", APP.parent / ".tools/firmware-encoder/scripts"))
OUT = APP / "src/animations"

FPS = 25
CLEAR = (0, 0, 0, 0)

COLORS = {
    "W": "#FFFFFF", "w": "#C8D0DC", "S": "#98A4B4", "s": "#5C6878", "d": "#343C48",
    "K": "#F8C890", "k": "#C08858", "Q": "#C8B070", "q": "#887040",
    "B": "#4890FF", "b": "#2050B0", "C": "#A8F0FF", "c": "#4898B0",
    "R": "#FF4040", "r": "#A01818", "T": "#FF98B0",
    "G": "#50D050", "g": "#207828", "N": "#90F060", "n": "#48A030",
    "Y": "#FFE040", "y": "#FF9820", "L": "#FFF8C0",
    "O": "#C07838", "o": "#784020", "P": "#A060F0", "p": "#502890", "M": "#E0B0FF",
}


def rgb(code):
    h = code.lstrip("#")
    return (int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16), 255)


PAINT = {letter: rgb(code) for letter, code in COLORS.items()}


class Frame:
    """One frame: a grid of colors, clear where nothing is lit."""

    def __init__(self, width, height):
        self.width, self.height = width, height
        self.cells = [[CLEAR] * width for _ in range(height)]

    def dot(self, x, y, paint):
        if 0 <= x < self.width and 0 <= y < self.height:
            self.cells[y][x] = PAINT[paint] if isinstance(paint, str) else paint
        return self

    def rows(self, rows, dx=0, dy=0):
        """Paints a picture written as rows of letters; '.' leaves what is there."""
        for y, row in enumerate(rows):
            for x, letter in enumerate(row):
                if letter != ".":
                    self.dot(x + dx, y + dy, letter)
        return self

    def image(self):
        im = Image.new("RGBA", (self.width, self.height), CLEAR)
        for y, row in enumerate(self.cells):
            for x, cell in enumerate(row):
                if cell[3]:
                    im.putpixel((x, y), cell)
        return im


def pic(text):
    rows = [r for r in text.strip("\n").split("\n")]
    for r in rows:
        assert len(r) == 16, f"a row of {len(r)} letters, not 16: {r!r}"
    return rows


def shade(color, share):
    return (int(color[0] * share), int(color[1] * share), int(color[2] * share), 255)


# ---------------------------------------------------------------- portraits, 16x16
#
# Each portrait is two pictures that take turns twice a second (a breath, a flap, a flicker). Pictures shorter than
# 16 rows stand on the bottom row, `lift` rows above it.

def portrait(a, b=None, lift=0, hold=12, bob=False):
    a = pic(a)
    b = pic(b) if b else None

    def draw():
        frames = []
        for t in range(hold * 2):
            second = t >= hold
            rows = b if (second and b) else a
            f = Frame(16, 16)
            top = 16 - len(rows) - lift - (1 if (second and bob) else 0)
            f.rows(rows, 0, top)
            frames.append(f)
        return frames, []
    # The first picture, kept for the foes' reactions (hit, jolt, miss), drawn from it.
    draw.rows, draw.lift = a, lift
    return draw


PORTRAITS = {
    "rat": portrait("""
.....TT.........
....TwwT........
...wwwwwww......
..wRwwwwwwww....
.Twwwwwwwwwww...
.wwwwwwwwwwwww.T
..wwwwwwwwwwwwT.
...w.w....w.w...
""", """
....TT..........
...TwwT.........
...wwwwwww......
..wRwwwwwwww....
.Twwwwwwwwwww..T
.wwwwwwwwwwwwwT.
..wwwwwwwwwwww..
...w.w....w.w...
"""),
    "bat": portrait("""
P..............P
PP............PP
PPP...p..p...PPP
.PPPPpPPPPpPPPP.
..PPPPRPPRPPPP..
....PPPPPPPP....
.....PWPPWP.....
......P..P......
""", """
................
......p..p......
.....pPPPPp.....
....PPRPPRPP....
..PPPPPPPPPPPP..
.PPPPPWPPWPPPPP.
PP..PP....PP..PP
P..............P
""", lift=5),
    "slime": portrait("""
......NNNN......
....NNNNNNNN....
...NNNNNNNNNN...
..NNNWWNNWWNNN..
..NNNWdNNWdNNN..
.NNNNNNNNNNNNNN.
.NNNNNnnnnNNNNN.
NNNNNNNNNNNNNNNN
nnnnnnnnnnnnnnnn
""", """
....NNNNNNNN....
..NNNNNNNNNNNN..
.NNNNWWNNWWNNNN.
.NNNNWdNNWdNNNN.
NNNNNNNNNNNNNNNN
NNNNNNnnnnNNNNNN
NNNNNNNNNNNNNNNN
nnnnnnnnnnnnnnnn
"""),
    "goblin": portrait("""
.....GGGGGG.....
G...GGGGGGGG...G
GGGGGRGGGGRGGGGG
..GGGGGGGGGGGG..
....GGWgWgGG....
.....GGGGGG.....
...ooOOOOOOoo...
..GooOOOOOOooG.S
..G.oOOYYOOo.GS.
....oOOOOOOo..S.
.....OOo.OO.....
....ooo..ooo....
""", """
.....GGGGGG.....
G...GGGGGGGG...G
GGGGGRGGGGRGGGGG
..GGGGGGGGGGGG..
....GGgggGGG....
.....GGGGGG.....
...ooOOOOOOoo.S.
..GooOOOOOOooGS.
..G.oOOYYOOo.GS.
....oOOOOOOo....
.....OOo.OO.....
....ooo..ooo....
"""),
    "skeleton": portrait("""
.....wwwwww.....
....wwwwwwww....
....wR.ww.Rw....
....wwwwwwww....
.....w.w.w.w....
......wwwww.....
...wwwwwwwwww...
..w...wwww...w..
..w..wwwwww..w..
.....wwwwww.....
......w..w......
.....ww..ww.....
.....w....w.....
....ww....ww....
""", None, bob=True),
    "spider": portrait("""
.......s........
.......s........
.......s........
.......s........
.....pPPPp......
..P.PPPPPPP.P...
.P.PPRPPPRPP.P..
P.PPPPPPPPPPP.P.
P..PPPPPPPPP..P.
..P..PPPPP..P...
.P...P...P...P..
P...P.....P...P.
""", """
.......s........
.......s........
.......s........
.....pPPPp......
..P.PPPPPPP.P...
.P.PPRPPPRPP.P..
P.PPPPPPPPPPP.P.
P..PPPPPPPPP..P.
..P..PPPPP..P...
.P...P...P...P..
.P..P.....P..P..
................
""", lift=2),
    "ghost": portrait("""
.....CCCCCC.....
...CCCCCCCCCC...
..CCCCCCCCCCCC..
..CCbbCCCCbbCC..
..CCbbCCCCbbCC..
..CCCCCCCCCCCC..
..CCCCCbbCCCCC..
..CCCCCbbCCCCC..
..CCCCCCCCCCCC..
..CCCCCCCCCCCC..
..CC.CCC.CCC.C..
..C...C...C.....
""", """
.....CCCCCC.....
...CCCCCCCCCC...
..CCCCCCCCCCCC..
..CCbbCCCCbbCC..
..CCbbCCCCbbCC..
..CCCCCCCCCCCC..
..CCCCCbbCCCCC..
..CCCCCbbCCCCC..
..CCCCCCCCCCCC..
..CCCCCCCCCCCC..
..C.CCC.CCC.CC..
....C...C...C...
""", lift=2, bob=True),
    "ogre": portrait("""
.....QQQQQQ.....
....QQQQQQQQ....
....QRQQQQRQ....
....QQQQQQQQ.oo.
....QWQQQQWQ.OO.
.....QQQQQQ..OO.
...ooooooooooOO.
..QooooooooooQ..
..Q.oooooooo....
..Q.oooooooo....
....QQQ..QQQ....
....QQQ..QQQ....
...ooo....ooo...
""", """
.....QQQQQQ.....
....QQQQQQQQ.oo.
....QRQQQQRQ.OO.
....QQQQQQQQ.OO.
....QWQQQQWQ.OO.
.....QQQQQQ..Q..
...oooooooooQ...
..QoooooooooQ...
..Q.oooooooo....
..Q.oooooooo....
....QQQ..QQQ....
....QQQ..QQQ....
...ooo....ooo...
"""),
    "wolf": portrait("""
..S.S...........
..SSS...........
.SSRSS..........
SSSSSSS......S..
WSSSSSSSSSSSSSS.
.WSSSSSSSSSSSS..
..SSSSSSSSSSSS..
...SS.S....S.SS.
...S..S....S..S.
..SS.SS...SS.SS.
""", """
..S.S...........
..SSS...........
.SSRSS.........S
SSSSSSS.......S.
SSSSSSSSSSSSSSS.
WWSSSSSSSSSSSS..
..SSSSSSSSSSSS..
...SS.S....S.SS.
...S..S....S..S.
..SS.SS...SS.SS.
"""),
    "dragon": portrait("""
..........r.....
.........rRr..r.
...r....rRRRrrR.
..rRr..rRRRRRRR.
.rRRRrrRRRRRRr..
rYRRRRRRRRRRRR..
RRRRRRRRRRRRRRr.
.WRWRRRRRRRRRRRr
..RRRRYYYYRRRR.r
...RRRYYYYRRRR..
.....RRR..RRR...
....rrr..rrr....
""", """
..........r.....
.........rRr..r.
...r....rRRRrrR.
..rRr..rRRRRRRR.
.rRRRrrRRRRRRr..
rYRRRRRRRRRRRR..
RRRRRRRRRRRRRRr.
yy.RRRRRRRRRRRRr
Yyy.RRYYYYRRRR.r
yy.RRRYYYYRRRR..
.....RRR..RRR...
....rrr..rrr....
"""),
    "spikes": portrait("""
..S...S...S...S.
.SwS.SwS.SwS.SwS
.SSS.SSS.SSS.SSS
.SSS.SSS.SSS.SSS
oooooooooooooooo
oOoOoOoOoOoOoOoO
""", """
..W...S...S...S.
.SwS.SWS.SwS.SwS
.SSS.SSS.SSS.SWS
.SSS.SSS.SSS.SSS
oooooooooooooooo
oOoOoOoOoOoOoOoO
"""),
    "pit": portrait("""
OOOO........OOOO
oOOo........oOOo
oooo........oooo
ooo..........ooo
oo............oo
o..............o
o.......d......o
o..............o
""", """
OOOO........OOOO
oOOo........oOOo
oooo...O....oooo
ooo..........ooo
oo............oo
o..............o
o..............o
o.......d......o
"""),
    "rocks": portrait("""
dddddddddddddddd
.ssd..dd..dss...
..S......SSs....
.........sS.....
...SSs..........
...sSS......Ss..
............sS..
................
................
................
................
................
oOoOoOoOoOoOoOoO
oooooooooooooooo
""", """
dddddddddddddddd
.ssd..dd..dss...
................
..S.............
.........SSs....
.........sS.....
...SSs..........
...sSS..........
............Ss..
............sS..
................
................
oOoOoOoOoOoOoOoO
oooooooooooooooo
"""),
    "chest": portrait("""
...oooooooooo...
..oOOOOOOOOOOo..
.oOOOOOOOOOOOOo.
.oOOOOOOOOOOOOo.
.YYYYYYKKYYYYYY.
.oOOOOOYYOOOOOo.
.oOOOOOOOOOOOOo.
.oOOOOOOOOOOOOo.
.oooooooooooooo.
""", """
...oooooooooo..W
..oOOOOOOOOOOoWL
.oOOOOOOOOOOOOoW
.oOOOOOOOOOOOOo.
.YYYYYYKKYYYYYY.
.oOOOOOYYOOOOOo.
.oOOOOOOOOOOOOo.
.oOOOOOOOOOOOOo.
.oooooooooooooo.
"""),
    "fountain": portrait("""
.......C........
......CBC.......
.....C.B.C......
....C..B..C.....
...C...S...C....
.......S........
..SSSSSSSSSSSS..
..SBBBBBBBBBBS..
..SSSSSSSSSSSS..
....ssSSSSss....
.....sSSSSs.....
....ssssssss....
""", """
.......B........
......CCC.......
....C..B..C.....
...C...B...C....
.......S........
..C....S....C...
..SSSSSSSSSSSS..
..SBBCBBBBCBBS..
..SSSSSSSSSSSS..
....ssSSSSss....
.....sSSSSs.....
....ssssssss....
"""),
    "camp": portrait("""
.......Y........
......YY........
......YyY.......
.....yYYy.Y.....
.....yYLYyY.....
....ryYLLYyr....
....ryyYYyyr....
.....rrrrrr.....
..oOOo....oOOo..
....oOOooOOo....
..oOOo....oOOo..
""", """
........Y.......
........YY......
.......yYY......
....Y.yYYy......
....yYyYLYy.....
....ryYLLYyr....
....ryyYYyyr....
.....rrrrrr.....
..oOOo....oOOo..
....oOOooOOo....
..oOOo....oOOo..
"""),
    "trader": portrait("""
.....pppppp.....
....pPPPPPPp....
...pPPPPPPPPp...
...pPPKKKKPPp...
...pPKWKKWKPp...
...pPPKKKKPPp...
...pPPPPPPPPp...
..pPPPPPPPPPPp..
.pPPPPPPPPPPPPp.
.pPPKKPPPPPPPPYO
.pPPPPPPPPPPPOOO
.pPPPPPPPPPPPOOO
""", """
.....pppppp.....
....pPPPPPPp....
...pPPPPPPPPp...
...pPPKKKKPPp...
...pPK.KK.KPp...
...pPPKKKKPPp...
...pPPPPPPPPp...
..pPPPPPPPPPPp.L
.pPPPPPPPPPPPpLY
.pPPKKPPPPPPPPYO
.pPPPPPPPPPPPOOO
.pPPPPPPPPPPPOOO
"""),
    # A hooded ranger: green hood with the face showing, brown leather tunic and belt, boots, and a short sword held
    # out to the side in the right hand (the blade stands clear of the head, from the fist up).
    "hero": portrait("""
.....gggg.....W.
....gGGGGg....W.
...gGGGGGGg...W.
...gGKKKKGg...W.
...gKdKKdKg...W.
...gKKKKKKg...W.
....gKkkKg....W.
...gGGOOGGg..YYY
..gGOOOOOOGg..o.
..gGOOOOOOGGGGK.
..KgddYdddg.....
...gOOOOOOg.....
...gOO..OOg.....
....oo..oo......
""", """
.....gggg.....L.
....gGGGGg....W.
...gGGGGGGg...W.
...gGKKKKGg...L.
...gKdKKdKg...W.
...gKKKKKKg...W.
....gKkkKg....W.
...gGGOOGGg..YYY
..gGOOOOOOGg..o.
..gGOOOOOOGGGGK.
..KgddYdddg.....
...gOOOOOOg.....
...gOO..OOg.....
....oo..oo......
"""),
    # A locked door: planks in an arch, two iron bands, a brass lock that glints.
    "door": portrait("""
.....oooooo.....
...ooOOOOOOoo...
..oOOOoOOoOOOo..
.oOOOOoOOoOOOOo.
.oOOOOoOOoOOOOo.
.osssssssssssso.
.oOOOOoOOoOOOOo.
.oOOOOoOOoYYOOo.
.oOOOOoOOodYOOo.
.oOOOOoOOoYYOOo.
.osssssssssssso.
.oOOOOoOOoOOOOo.
.oOOOOoOOoOOOOo.
dddddddddddddddd
""", """
.....oooooo.....
...ooOOOOOOoo...
..oOOOoOOoOOOo..
.oOOOOoOOoOOOOo.
.oOOOOoOOoOOOOo.
.osssssssssssso.
.oOOOOoOOoOOOOo.
.oOOOOoOOoLYOOo.
.oOOOOoOOodYOOo.
.oOOOOoOOoYYOOo.
.osssssssssssso.
.oOOOOoOOoOOOOo.
.oOOOOoOOoOOOOo.
dddddddddddddddd
"""),
    # The chest that was a mimic: red eyes on the lid, teeth, a tongue; it chomps.
    "mimic": portrait("""
..oooooooooooo..
.oOOOOOOOOOOOOo.
.oORrOOOOOORrOo.
.oooooooooooooo.
.WdWdWdWdWdWdWd.
.dddddTTTTddddd.
.dWdWdWdWdWdWdW.
.YYYYYYKKYYYYYY.
.oOOOOOYYOOOOOo.
.oOOOOOOOOOOOOo.
.oooooooooooooo.
""", """
..oooooooooooo..
.oOOOOOOOOOOOOo.
.oORrOOOOOORrOo.
.oooooooooooooo.
.WdWdWdWdWdWdWd.
.dWdWdWdWdWdWdW.
.YYYYYYKKYYYYYY.
.oOOOOOYYOOOOOo.
.oOOOOOOOOOOOOo.
.oooooooooooooo.
"""),
    # The gifts at the top of floors 2 and 3.
    "sword": portrait("""
.............WWL
............WWWW
...........WWWS.
..........WWWS..
.........WWWS...
........WWWS....
...Y...WWWS.....
...YY.WWWS......
....YYWWS.......
.....YYY........
....ooYYY.......
...oo..YY.......
..oo............
.Yo.............
YY..............
""", """
.............WWW
............WLWW
...........WWWS.
..........WWWS..
.........WLWS...
........WWWS....
...Y...WWWS.....
...YY.WWWS......
....YYWWS.......
.....YYY........
....ooYYY.......
...oo..YY.......
..oo............
.Yo.............
YY..............
"""),
    "boots": portrait("""
.oooo....oooo...
.oQQo....oQQo...
.oOOo....oOOo...
.oOOo....oOOo...
.oOOOo...oOOOo..
.oOOOOo..oOOOOo.
.oOOOOOo.oOOOOOo
.ddddddd.ddddddd
""", """
.oooo....oooo...
.oLQo....oQLo...
.oOOo....oOOo...
.oOOo....oOOo...
.oOOOo...oOOOo..
.oOOOOo..oOOOOo.
.oOOOOOo.oOOOOOo
.ddddddd.ddddddd
""", lift=2),
    # More items offered between floors.
    "shield": portrait("""
..ssssssssssss..
.sSSSSSSSSSSSSs.
.sSBBBBYYBBBBSs.
.sSBBBBYYBBBBSs.
.sSBBBBYYBBBBSs.
.sSYYYYYYYYYYSs.
.sSBBBBYYBBBBSs.
..sSBBBYYBBBSs..
..sSBBBYYBBBSs..
...sSBBYYBBSs...
....sSBYYBSs....
.....sSSSSs.....
......ssss......
""", """
..ssssssssssss..
.sSSSSSSSSSSSWs.
.sSBBBBYYBBBBSs.
.sSBBBBYYBBBBSs.
.sSBBBBYYBBBBSs.
.sSYYYYYYYYYYSs.
.sSBBBBYYBBBBSs.
..sSBBBYYBBBSs..
..sSBBBYYBBBSs..
...sSBBYYBBSs...
....sSBYYBSs....
.....sSSSSs.....
......ssss......
""", lift=1),
    "potions": portrait("""
...oo......oo...
...ww......ww...
..wTTw....wTTw..
.wTTTTw..wTTTTw.
.wTWTTw..wTWTTw.
.wTTTTw..wTTTTw.
.wTTTTw..wTTTTw.
..wwww....wwww..
""", """
...oo......oo...
...ww......ww...
..wTTw....wTTw..
.wTTTTw..wTTTTw.
.wTTWTw..wTTWTw.
.wTTTTw..wTTTTw.
.wTTTTw..wTTTTw.
..wwww....wwww..
""", lift=3),
    # One bomb, its fuse fizzing: the item gives one.
    "bombs": portrait("""
.........Y......
........y.......
.......o........
.....ssss.......
....sddddds.....
...sdWWdddds....
...sdWddddds....
...sddddddds....
...sddddddds....
....sdddddd.....
.....ssss.......
""", """
........L.Y.....
.........Y......
.......o........
.....ssss.......
....sddddds.....
...sdWWdddds....
...sdWddddds....
...sddddddds....
...sddddddds....
....sdddddd.....
.....ssss.......
""", lift=2),
    "heart": portrait("""
...RRR....RRR...
..RRRRR..RRRRR..
.RRTTRRRRRRRRRR.
.RTTRRRRRRRRRRR.
.RRRRRRRRRRRRRR.
.RRRRRRRRRRRRRR.
..RRRRRRRRRRRR..
...RRRRRRRRRR...
....RRRRRRRR....
.....RRRRRR.....
......RRRR......
.......RR.......
""", None, lift=2, bob=True),
    "tomb": portrait("""
.....SSSSSS.....
....SwwwwwwS....
....SwwSSwwS....
....SwSSSSwS....
....SwwSSwwS....
....SwwSSwwS....
....SwwwwwwS....
....SwwwwwwS..T.
....SwwwwwwS.TYT
....SwwwwwwS..g.
gGgGgGgGgGgGgGgg
""", """
.....SSSSSS.....
....SwwwwwwS....
....SwwSSwwS....
....SwSSSSwS....
....SwwSSwwS....
....SwwSSwwS....
....SwwwwwwS....
....SwwwwwwS.T..
....SwwwwwwSTYT.
....SwwwwwwS..g.
gGgGgGgGgGgGgGgg
"""),
    "crown": portrait("""
..Y....Y....Y...
..YY..YYY..YY...
..YYY.YRY.YYY...
..YYYYYYYYYYY...
..YBYYYRYYYBY...
..YYYYYYYYYYY...
..yyyyyyyyyyy...
""", """
..Y....W....Y...
..YY..WLW..YY...
..YYY.YWY.YYY..W
..YYYYYYYYYYY.WL
..YBYYYRYYYBY..W
..YYYYYYYYYYY...
..yyyyyyyyyyy...
""", lift=4),
    "stairs": portrait("""
SSSS............
ssssSSSS........
dddsssssSSSS....
ddddddssssssSSSS
dddddddddsssssss
dddddddddddddddd
""", """
SSSS............
ssssSSSS........
dddsssssSSSS....
ddddddssssssSSSS
dddddddddsssssss
dddddddddddddddd
""", lift=2),
}

# A first-floor monster on the hint cards needs nothing more; the menu's NEW RUN uses the hero, CONTINUE the stairs.


# ---------------------------------------------------------------- the die
#
# A twenty-sided die seen face on is a hexagon around a triangle. It tumbles for 20 frames (0.8 s), bouncing and
# turning with flecks of numbers flashing, and settles upright with its middle dark, where the app writes the roll.

def hexagon(f, cx, cy, radius, angle, edge, fill, inner=None):
    corners = [(cx + radius * math.cos(angle + k * math.pi / 3), cy + radius * math.sin(angle + k * math.pi / 3)) for k in range(6)]
    for y in range(16):
        for x in range(16):
            px, py = x + 0.5, y + 0.5
            inside = True
            for k in range(6):
                (x1, y1), (x2, y2) = corners[k], corners[(k + 1) % 6]
                if (x2 - x1) * (py - y1) - (y2 - y1) * (px - x1) < 0:
                    inside = False
                    break
            if inside:
                f.dot(x, y, fill)
    # The rim: walk each side.
    for k in range(6):
        (x1, y1), (x2, y2) = corners[k], corners[(k + 1) % 6]
        steps = 24
        for i in range(steps + 1):
            t = i / steps
            f.dot(int(x1 + (x2 - x1) * t), int(y1 + (y2 - y1) * t), edge)
    if inner:
        # The facets: lines from every other corner to the middle triangle.
        tri = [(cx + radius * 0.55 * math.cos(angle + math.pi / 6 + k * 2 * math.pi / 3), cy + radius * 0.55 * math.sin(angle + math.pi / 6 + k * 2 * math.pi / 3)) for k in range(3)]
        for k in range(3):
            (x1, y1), (x2, y2) = tri[k], tri[(k + 1) % 3]
            for i in range(17):
                t = i / 16
                f.dot(int(x1 + (x2 - x1) * t), int(y1 + (y2 - y1) * t), inner)


def die():
    frames = []
    noise = random.Random(20)
    count = 20
    for t in range(count):
        f = Frame(16, 16)
        share = t / (count - 1)
        # Bounces that shrink, and a turn that slows.
        bounce = abs(math.sin(share * math.pi * 3)) * (1 - share) * 3
        angle = (1 - share) ** 2 * math.pi * 3
        hexagon(f, 8, 8 - bounce, 7.6, angle, "M", "P", "M")
        for _ in range(3):
            f.dot(noise.randint(5, 10), int(noise.randint(5, 10) - bounce), "W")
        frames.append(f)
    # Upright, the middle dark for the number.
    for _ in range(3):
        f = Frame(16, 16)
        hexagon(f, 8, 8, 7.6, math.pi / 6, "M", "p")
        frames.append(f)
    return frames, []


def face():
    """The die at rest, for the screen that shows the roll (the same as die.anim's last frame)."""
    f = Frame(16, 16)
    hexagon(f, 8, 8, 7.6, math.pi / 6, "M", "p")
    return [f], []


def poof():
    """A slash, then a puff of smoke that spreads and fades: a foe is beaten."""
    frames = []
    for t in range(5):
        f = Frame(16, 16)
        for i in range(min(16, (t + 1) * 4)):
            f.dot(15 - i, i, "W")
            f.dot(15 - i, i + 1, "L") if i < 15 else None
        frames.append(f)
    # Little rings of smoke that drift apart, rise and fade.
    puffs = random.Random(5)
    spots = [(puffs.uniform(-1, 1), puffs.uniform(-1, 1), puffs.uniform(1.0, 1.8)) for _ in range(7)]
    for t in range(16):
        f = Frame(16, 16)
        tone = max(0.0, 1 - t / 15)
        for (dx, dy, r) in spots:
            cx = 8 + dx * (1 + t * 0.45) * 3
            cy = 8 + dy * (1 + t * 0.45) * 2.5 - t * 0.25
            rr = r + t * 0.12
            for y in range(16):
                for x in range(16):
                    d = math.hypot(x + 0.5 - cx, y + 0.5 - cy)
                    if abs(d - rr) < 0.6:
                        f.dot(x, y, shade(PAINT["w"], 0.2 + 0.8 * tone))
                    elif d < rr - 0.6 and t < 6:
                        f.dot(x, y, shade(PAINT["s"], 0.6 * tone))
        frames.append(f)
    frames.append(Frame(16, 16))
    return frames, []


def boom():
    """A bomb goes off: a flash, a ring of fire, sparks."""
    frames = []
    for t in range(18):
        f = Frame(16, 16)
        r = 1 + t * 0.6
        for y in range(16):
            for x in range(16):
                d = math.hypot(x + 0.5 - 8, y + 0.5 - 8)
                if t < 3 and d < 3 + t * 2:
                    f.dot(x, y, "L")
                elif abs(d - r) < 1.2 and t < 14:
                    f.dot(x, y, "Y" if t < 6 else "y" if t < 10 else "r")
        frames.append(f)
    frames.append(Frame(16, 16))
    return frames, []


def claws():
    """Three red scratches torn across the portrait, then fading: the hero was hurt. Played over the die."""
    frames = []
    # Down the sides of the portrait, clear of the middle where the die's number is written.
    marks = [(1, 1), (12, 1)]
    for t in range(16):
        f = Frame(16, 16)
        reach = min(14, (t + 1) * 4)
        tone = 1.0 if t < 7 else max(0.0, 1 - (t - 7) / 8)
        for (x0, y0) in marks:
            for i in range(reach):
                f.dot(x0 + 2 - i // 4, y0 + i, shade(PAINT["R"], tone))
                if i < reach - 2:
                    f.dot(x0 + 3 - i // 4, y0 + i, shade(PAINT["r"], tone))
        frames.append(f)
    frames.append(Frame(16, 16))
    return frames, []


def crit():
    """A natural 20: the die's rim flashes gold and big sparkles burst at its corners, over 0.9 s. Played over the die."""
    rim = Frame(16, 16)
    hexagon(rim, 8, 8, 7.6, math.pi / 6, "Y", "p")
    gold = [(x, y) for y in range(16) for x in range(16) if rim.cells[y][x] == PAINT["Y"]]
    frames = []
    for t in range(22):
        f = Frame(16, 16)
        if t < 14 and t % 4 != 3:
            for (x, y) in gold:
                f.dot(x, y, "L" if t < 4 else "Y")
        for (x, y, start) in ((2, 2, 0), (13, 2, 2), (2, 13, 4), (13, 13, 1), (8, 1, 6), (8, 14, 8)):
            sparkle(f, x, y, twinkle(t, start, hold=2), "L")
        frames.append(f)
    frames.append(Frame(16, 16))
    return frames, []


def fumble():
    """A natural 1: grey cracks run across the die's corners and two chips fall away. Played over the die."""
    frames = []
    cracks = [[(2, 3), (3, 4), (3, 5), (4, 6)], [(13, 11), (12, 11), (12, 12), (11, 13)], [(12, 2), (11, 3), (12, 4)]]
    for t in range(22):
        f = Frame(16, 16)
        tone = 1.0 if t < 14 else max(0.0, 1 - (t - 14) / 8)
        shown = min(len(cracks), 1 + t // 3)
        for crack in cracks[:shown]:
            for (x, y) in crack[: 1 + t]:
                f.dot(x, y, shade(PAINT["R"], tone))
        if 6 <= t < 18:
            fall = t - 6
            f.dot(3, 7 + fall, shade(PAINT["M"], tone)).dot(11, 12 + fall // 2, shade(PAINT["M"], tone))
        frames.append(f)
    frames.append(Frame(16, 16))
    return frames, []


def hero_x(t, count=40, door_x=63):
    """Where the walking hero is at frame t of a walk (as hall() draws it), so an encounter can react to him."""
    share = min(1.0, t / (count - 6))
    return int(-6 + share * (door_x + 1 + 6))


def encounter(kind):
    """A little scene that sometimes plays on the walk, over the hall, frame-locked to it (40 frames, no input)."""
    def draw():
        frames = []
        for t in range(40):
            f = Frame(72, 12)
            hx = hero_x(t)
            if kind == "mouse":
                # A mouse nibbling by the wall bolts away as the hero comes near.
                mx = 46 if hx < 32 else 46 + (hx - 32) * 3
                if mx < 72:
                    f.dot(mx, 10, "w").dot(mx + 1, 10, "w").dot(mx + 2, 9, "w").dot(mx + 3, 10, "T").dot(mx - 1, 10, "T")
                    f.dot(mx + 2, 10, "w")
            elif kind == "ghost":
                # A little ghost peeks out of the wall behind the hero, then floats up and fades.
                if 10 <= t < 36:
                    k = t - 10
                    gx, gy = 30, 7 - k // 4
                    tone = 1.0 if k < 16 else max(0.0, 1 - (k - 16) / 10)
                    paint = shade(PAINT["C"], tone)
                    for (x, y) in ((0, 0), (1, 0), (-1, 1), (0, 1), (1, 1), (2, 1), (-1, 2), (2, 2), (-1, 3), (0, 3), (1, 3), (2, 3)):
                        f.dot(gx + x, gy + y, paint)
                    f.dot(gx, gy + 2, shade(PAINT["d"], tone)).dot(gx + 1, gy + 2, shade(PAINT["d"], tone))
            elif kind == "fireflies":
                # Fireflies drift about the middle of the hall, blinking slowly.
                for i, (cx, cy, ph) in enumerate(((24, 5, 0), (36, 4, 9), (46, 6, 17), (30, 7, 25))):
                    if ((t + ph) // 6) % 3 != 2:
                        x = cx + int(3 * math.sin((t + ph) / 7))
                        y = cy + int(1.5 * math.cos((t + ph) / 5))
                        f.dot(x, y, "N" if i % 2 else "L")
            elif kind == "eyes":
                # Two eyes glow in the dark by the far wall, blink, and close as the hero comes near.
                if hx < 40 and (t // 5) % 6 != 3:
                    f.dot(50, 5, "Y").dot(52, 5, "Y")
            elif kind == "skull":
                # A skull rolls out from the right and comes to rest against the wall.
                sx = max(30, 70 - t * 2)
                turn = (t // 2) % 2
                f.dot(sx, 9, "w").dot(sx + 1, 9, "w").dot(sx, 10, "d" if turn else "w").dot(sx + 1, 10, "w" if turn else "d")
            elif kind == "coins":
                # A coin on the floor glints as the hero passes it.
                f.dot(38, 10, "Y").dot(39, 10, "y")
                if abs(hx - 35) < 8:
                    sparkle(f, 39, 8, twinkle(t, 16, hold=2), "L")
            frames.append(f)
        return frames, []
    return draw


def mood(kind):
    """A foe's mood over the top of its portrait, looping in 2 s: Zz drifting up, a red ! on guard, sweat drops."""
    def draw():
        frames = []
        for t in range(50):
            f = Frame(16, 16)
            if kind == "asleep":
                for start, size in ((0, 3), (25, 2)):
                    k = (t - start) % 50
                    if k < 30:
                        x, y = 11 + k // 10, 5 - k // 6
                        tone = 1.0 if k < 20 else max(0.0, 1 - (k - 20) / 10)
                        paint = shade(PAINT["W"], tone)
                        for i in range(size):
                            f.dot(x + i, y, paint).dot(x + i, y + size - 1, paint)
                        for i in range(size):
                            f.dot(x + size - 1 - i, y + i, paint)
            elif kind == "alert":
                if (t // 12) % 4 != 3:
                    for y in range(0, 4):
                        f.dot(14, y, "R")
                    f.dot(14, 5, "R")
            elif kind == "tired":
                for start, x in ((0, 2), (20, 13)):
                    k = (t - start) % 50
                    if k < 20:
                        y = 1 + k // 5
                        f.dot(x, y, "W").dot(x, y + 1, "C").dot(x - 1, y + 2, "C").dot(x, y + 2, "C").dot(x + 1, y + 2, "C")
            frames.append(f)
        return frames, []
    return draw


def clover():
    """A four-leaf clover with a twinkle: three good rolls in a row."""
    frames = []
    leaves = [(5.0, 4.5), (10.5, 4.5), (5.0, 9.5), (10.5, 9.5)]
    for t in range(24):
        f = Frame(16, 16)
        for y in range(16):
            for x in range(16):
                for (cx, cy) in leaves:
                    d = math.hypot(x + 0.5 - cx, y + 0.5 - cy)
                    if d < 2.9:
                        f.dot(x, y, "N" if d < 1.6 and x + 0.5 < cx else "G")
        for y in range(12, 16):
            f.dot(8 + (y - 12) // 2, y, "g")
        sparkle(f, 13, 2, twinkle(t, 4, hold=3), "L")
        frames.append(f)
    return frames, []


def title():
    """The start screen's picture: the hooded ranger, who raises his sword to the light now and then, beside a wall
    torch whose embers drift up. A 4 s loop: the flame changes shape every 8 frames, warm tones only, no flashing.
    18 px wide (the words start at x 19): the torch stands 1 px in from the edge, whole, and the ranger beside it.
    """
    hero = PORTRAITS["hero"]
    frames = []
    count = 100
    for t in range(count):
        f = Frame(18, 16)
        # A breath every second: the ranger rises a pixel.
        lift = 1 if t % 50 >= 25 else 0
        raised = 40 <= t < 60
        top = 16 - len(hero.rows) - hero.lift - lift
        for y, row in enumerate(hero.rows):
            for x, letter in enumerate(row):
                if letter == ".":
                    continue
                dy = -2 if raised and x >= 13 and y <= 8 else 0
                f.dot(x + 2, top + y + dy, letter)
        # The blade's glint runs down it while the sword is raised.
        if raised:
            g = (t - 40) // 2
            if g < 7:
                f.dot(16, top - 2 + g, "L")
        # The torch: bracket, a flame that changes shape, and embers rising from it.
        # The torch, whole: its iron cup and handle, and a two-wide flame.
        f.dot(1, 9, "s").dot(2, 9, "s").dot(1, 10, "o").dot(2, 10, "o").dot(1, 11, "o").dot(2, 11, "o")
        shape = (t // 8) % 3
        flames = [
            [(1, 8, "y"), (2, 8, "y"), (1, 7, "Y"), (2, 7, "Y"), (1, 6, "L")],
            [(1, 8, "y"), (2, 8, "y"), (1, 7, "Y"), (2, 7, "Y"), (2, 6, "L"), (2, 5, "Y")],
            [(1, 8, "y"), (2, 8, "y"), (1, 7, "Y"), (2, 7, "L"), (1, 6, "Y"), (1, 5, "L")],
        ]
        for (x, y, paint) in flames[shape]:
            f.dot(x, y, paint)
        for start in (0, 33, 66):
            k = (t - start) % count
            if k < 18:
                f.dot(1 + k // 9, 4 - k // 3, "y" if k < 9 else "o")
        frames.append(f)
    return frames, []


def foe_frame(rows, lift, dx=0, dy=0, white=False, share=1.0):
    """A foe's portrait, moved, lit white, or dimmed (share): the frames of its reactions."""
    f = Frame(16, 16)
    top = 16 - len(rows) - lift
    for y, row in enumerate(rows):
        for x, letter in enumerate(row):
            if letter != ".":
                paint = PAINT["W"] if white else PAINT[letter]
                f.dot(x + dx, top + y + dy, shade(paint, share) if share < 1 else paint)
    return f


def slash(f, t):
    """The hero's swing: a white cut drawn across the portrait from the top right, growing over 4 frames."""
    for i in range(min(16, (t + 1) * 5)):
        f.dot(15 - i, i, "W")
        f.dot(14 - i, i, "L")


def smoke(t):
    """Frame t of the puff of smoke that spreads and fades (as in poof)."""
    puffs = random.Random(5)
    spots = [(puffs.uniform(-1, 1), puffs.uniform(-1, 1), puffs.uniform(1.0, 1.8)) for _ in range(7)]
    f = Frame(16, 16)
    tone = max(0.0, 1 - t / 15)
    for (dx, dy, r) in spots:
        cx = 6 + dx * (1 + t * 0.45) * 3
        cy = 8 + dy * (1 + t * 0.45) * 2.5 - t * 0.25
        rr = r + t * 0.12
        for y in range(16):
            for x in range(16):
                d = math.hypot(x + 0.5 - cx, y + 0.5 - cy)
                if abs(d - rr) < 0.6:
                    f.dot(x, y, shade(PAINT["w"], 0.2 + 0.8 * tone))
                elif d < rr - 0.6 and t < 6:
                    f.dot(x, y, shade(PAINT["s"], 0.6 * tone))
    return f


def struck(rows, lift):
    """The swing lands: the foe at rest, the cut across it, a white flash, knocked back to the left."""
    frames = [foe_frame(rows, lift) for _ in range(2)]
    for t in range(4):
        f = foe_frame(rows, lift)
        slash(f, t)
        frames.append(f)
    frames += [foe_frame(rows, lift, white=True), foe_frame(rows, lift), foe_frame(rows, lift, white=True)]
    for dx in (-1, -2, -3, -3):
        frames.append(foe_frame(rows, lift, dx=dx))
    return frames


def hit(base):
    """A foe beaten by the sword: struck, knocked back, gone in a puff of smoke."""
    def draw():
        frames = struck(base.rows, base.lift)
        frames += [smoke(t) for t in range(16)]
        frames.append(Frame(16, 16))
        return frames, []
    return draw


def jolt(base):
    """The dragon hit but standing: struck, knocked back, then back where it was."""
    def draw():
        frames = struck(base.rows, base.lift)
        for dx in (-2, -1, 0, 0):
            frames.append(foe_frame(base.rows, base.lift, dx=dx))
        return frames, []
    return draw


def miss(base):
    """The swing misses, or the hero is seen: the foe ducks under a grey whoosh, then lunges and settles back."""
    def draw():
        rows, lift = base.rows, base.lift
        frames = [foe_frame(rows, lift) for _ in range(2)]
        for t in range(4):
            f = foe_frame(rows, lift, dy=2)
            for i in range(min(12, (t + 1) * 4)):
                f.dot(15 - i // 3, i, "S")
            frames.append(f)
        frames += [foe_frame(rows, lift, dy=1), foe_frame(rows, lift)]
        for dx in (1, 2, 3, 3, 2, 1):
            frames.append(foe_frame(rows, lift, dx=dx))
        frames += [foe_frame(rows, lift) for _ in range(3)]
        return frames, []
    return draw


def sparkles():
    """Golden twinkles around the crown and along the gap between the two lines of words: the dragon is beaten.

    The words stay clear: big twinkles only beside the crown, small ones in the rows between the lines. Loops in 2 s.
    """
    frames = []
    spots = random.Random(12)
    stars = [(spots.randint(2, 13), spots.randint(2, 13), spots.randint(0, 49), spots.choice("YLW"), 3) for _ in range(9)]
    stars += [(spots.randint(20, 70), 7, spots.randint(0, 49), spots.choice("YL"), 2) for _ in range(9)]
    for t in range(50):
        f = Frame(72, 16)
        for (x, y, start, paint, biggest) in stars:
            sparkle(f, x, y, min(biggest, twinkle((t - start) % 50, 0, hold=2)), paint)
        frames.append(f)
    return frames, []


def sparkle(frame, x, y, size, paint="W"):
    """A twinkle: size 1 is a dot, 2 a plus, 3 a four-pointed star."""
    if size <= 0:
        return
    frame.dot(x, y, paint)
    if size >= 2:
        for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            frame.dot(x + dx, y + dy, paint)
    if size >= 3:
        for dx, dy in ((2, 0), (-2, 0), (0, 2), (0, -2)):
            frame.dot(x + dx, y + dy, "L")


def twinkle(t, start, hold=3):
    """How big a twinkle that starts at frame `start` is at frame t: it grows, holds and shrinks."""
    steps = [1, 2, 3, 2, 1]
    i = (t - start) // hold
    return steps[i] if 0 <= i < len(steps) else 0


# ---------------------------------------------------------------- the hall: the hero walks to the next room
#
# 72 x 12: the top 12 rows of the display (the app draws the map of the run in the bottom 3). Each floor has its
# own stone and its own torchlight: brown and warm, then gray and cool, then dark purple. The hero walks in from
# the left to the door on the right in 1.6 s.

HALLS = {
    "hall1": {"brick": "#7A4A28", "mortar": "#3C2414", "floor": "#9A7050", "flame": ("Y", "y")},
    "hall2": {"brick": "#4C5A70", "mortar": "#262E3A", "floor": "#7C8898", "flame": ("C", "B")},
    "hall3": {"brick": "#5A2C64", "mortar": "#2C1432", "floor": "#7C4C88", "flame": ("G", "N")},
}

# The ranger walking: hood, face, sword held out in front in the right hand, legs taking turns.
HERO_WALK = [
    [
        "..ggg.W",
        ".gGGGgW",
        ".gKdKgW",
        "..KKK.Y",
        ".GOOOGK",
        "K.OYO..",
        "..OOO..",
        "..o.o..",
        ".o...o.",
    ],
    [
        "..ggg.W",
        ".gGGGgW",
        ".gKdKgW",
        "..KKK.Y",
        ".GOOOGK",
        ".KOYO..",
        "..OOO..",
        "..oo...",
        "..oo...",
    ],
]


# Each floor's hall comes in four looks, so no two walks in a row look the same: plain banners, cobwebs with a spider
# dropping on its thread, a bat flapping past, and water dripping onto old bones. The app picks one per room.
VARIANTS = "abcd"


def scenery(f, variant, t, style):
    """What a hall has on its walls and floor, drawn behind the hero."""
    if variant == "a":
        # Banners in the floor's torch colours, swaying a pixel now and then.
        hi, lo = style["flame"]
        for bx in (26, 52):
            sway = 1 if (t // 10 + bx) % 4 == 0 else 0
            for y in range(2, 7):
                f.dot(bx, y, hi).dot(bx + 1, y, lo).dot(bx + 2, y, hi)
            f.dot(bx + sway, 7, hi).dot(bx + 2 + sway, 7, hi)
    elif variant == "b":
        # Cobwebs in the corners by the ceiling, and a spider letting itself down on a thread and back up.
        for (x0, step) in ((0, 1), (61, -1)):
            for i in range(4):
                f.dot(x0 + (i if step > 0 else 3 - i), 2 + i, "w")
                f.dot(x0 + (0 if step > 0 else 3), 2 + i, "S")
            f.dot(x0 + (1 if step > 0 else 2), 3, "S")
        drop = 2 + int(4 * (1 - math.cos(t / 40 * 2 * math.pi)) / 2 * 1.6)
        for y in range(2, drop):
            f.dot(32, y, "S")
        f.dot(31, drop, "d").dot(32, drop, "P").dot(33, drop, "d").dot(32, drop + 1, "p")
    elif variant == "d":
        # Water dripping from the ceiling and splashing, and a skull and bones by the wall.
        for (dx, start) in ((22, 0), (48, 17)):
            k = (t - start) % 26
            if k < 9:
                f.dot(dx, 2 + k, "C")
            elif k < 12:
                f.dot(dx - 1, 10, "c").dot(dx + 1, 10, "c")
        for (x, y, p) in ((34, 9, "w"), (35, 9, "w"), (36, 9, "w"), (34, 10, "d"), (35, 10, "w"), (36, 10, "d"), (38, 10, "w"), (39, 10, "S"), (40, 10, "w")):
            f.dot(x, y, p)


def critter(f, variant, t):
    """What crosses the hall in front of the hero: a bat, flapping right to left."""
    if variant != "c":
        return
    x = 74 - int(t * 2.1)
    y = 4 + (1 if (t // 3) % 2 else 0)
    up = (t // 2) % 2 == 0
    wings = [(-2, -1), (-1, 0), (1, 0), (2, -1)] if up else [(-2, 1), (-1, 0), (1, 0), (2, 1)]
    f.dot(x, y, "p").dot(x, y + 1, "P")
    for (wx, wy) in wings:
        f.dot(x + wx, y + wy, "P")
    f.dot(x, y, "R")


def hall(name, variant="a"):
    style = HALLS[name]
    brick, mortar, floor = rgb(style["brick"]), rgb(style["mortar"]), rgb(style["floor"])

    def draw():
        frames = []
        count = 40
        door_x = 63
        for t in range(count):
            f = Frame(72, 12)
            # The wall: two rows of bricks at the top, a floor line at the bottom.
            for x in range(72):
                for y in (0, 1):
                    f.dot(x, y, mortar if (x + (y * 4)) % 8 == 0 else brick)
                f.dot(x, 11, floor if x % 3 else shade(floor, 0.6))
            # Torches with a flicker.
            for tx in (14, 40):
                f.dot(tx, 5, "o").dot(tx, 6, "o")
                hi, lo = style["flame"]
                flick = (t // 2 + tx) % 3
                f.dot(tx, 4, lo).dot(tx, 3, hi if flick else lo)
                if flick == 2:
                    f.dot(tx, 2, hi)
            # The door on the right: an arch of dark wood, open (dark inside).
            for y in range(3, 11):
                f.dot(door_x, y, "o").dot(door_x + 7, y, "o")
            for x in range(door_x + 1, door_x + 7):
                f.dot(x, 2, "o")
            scenery(f, variant, t, style)
            # The hero: from x=-6 to the door, legs moving every 3 frames; gone inside for the last frames.
            share = min(1.0, t / (count - 6))
            hx = int(-6 + share * (door_x + 1 + 6))
            if t < count - 4:
                rows = HERO_WALK[(t // 3) % 2]
                for y, row in enumerate(rows):
                    for x, letter in enumerate(row):
                        if letter != "." and hx + x < door_x + 1 + (0 if t < count - 8 else 7):
                            f.dot(hx + x, 2 + y, letter)
            # The door's frame stays in front of the hero going in.
            for y in range(3, 11):
                f.dot(door_x + 7, y, "o")
            critter(f, variant, t)
            frames.append(f)
        return frames, []
    return draw


# ---------------------------------------------------------------- the title at start-up
#
# A small dragon flies across the dark breathing fire, and the app's name lights up in gold behind its flame, letter
# by letter; then the letters twinkle. Drawn letters (5x5), not the bar's font: text and a full-display animation in
# one frame are unreliable, so the words are part of the picture. 72 x 16, 60 frames (2.4 s), held on the last.

TITLE_FONT = {
    "O": [".###.", "#...#", "#...#", "#...#", ".###."],
    "N": ["#...#", "##..#", "#.#.#", "#..##", "#...#"],
    "E": ["#####", "#....", "####.", "#....", "#####"],
    "-": [".....", ".....", "###..", ".....", "....."],
    "L": ["#....", "#....", "#....", "#....", "#####"],
    "I": ["###", ".#.", ".#.", ".#.", "###"],
    "D": ["####.", "#...#", "#...#", "#...#", "####."],
    "U": ["#...#", "#...#", "#...#", "#...#", ".###."],
    "G": [".####", "#....", "#..##", "#...#", ".###."],
}


def title_word(word):
    """The pixels of a word in the title letters: (x, y) pairs, and its width."""
    dots, x = [], 0
    for letter in word:
        rows = TITLE_FONT[letter]
        for y, row in enumerate(rows):
            for i, c in enumerate(row):
                if c == "#":
                    dots.append((x + i, y))
        x += len(rows[0]) + 1
    return dots, x - 1


def logo():
    frames = []
    words = [("ONE-LINE", 1), ("DUNGEON", 9)]
    letters = []
    for word, top in words:
        dots, width = title_word(word)
        left = (72 - width) // 2
        letters += [(left + x, top + y) for (x, y) in dots]
    dragon = PORTRAITS["dragon"]
    small = Frame(16, 16)
    small.rows(dragon.rows, 0, 16 - len(dragon.rows) - dragon.lift)
    # Facing the way it flies, so the fire comes out of its mouth.
    sprite = small.image().resize((10, 10), Image.NEAREST).transpose(Image.FLIP_LEFT_RIGHT)
    for t in range(60):
        f = Frame(72, 16)
        head = -12 + t * 2.4  # the dragon's nose, left to right in 1.4 s
        for (x, y) in letters:
            lit = head - 6 > x
            if lit:
                since = (head - 6 - x) / 2.4
                paint = "L" if since < 3 else ("Y" if (x + y + t // 3) % 9 else "L")
                f.dot(x, y, paint)
            elif t > 0:
                f.dot(x, y, shade(PAINT["s"], 0.35))
        # The fire: a cone of flame ahead of the dragon's nose.
        if t < 40:
            for i in range(10):
                fx = int(head + i)
                spread = i // 3
                for fy in range(7 - spread, 9 + spread):
                    if (fx + fy + t) % 3:
                        f.dot(fx, fy, "Y" if i < 4 else ("y" if i < 7 else "r"))
        if t >= 40:
            for (sx, sy, start) in ((6, 2, 40), (64, 11, 44), (20, 14, 48), (52, 1, 52)):
                sparkle(f, sx, sy, twinkle(t, start, hold=2), "L")
        im = f.image()
        if head - 10 < 72:
            im.alpha_composite(sprite, (int(head) - 10, 3))
        frames.append(Picture(im))
    return frames, []


# ---------------------------------------------------------------- first person: into a foe's room
#
# A walk into a foe's room ends in first person: the view rushes through the door the hero just went in (zooming the
# hall's last frame), the corridor ahead shades in, and the foe comes out of the dark at its far end, growing until it
# stands in front of you. 72 x 12, like the hall (the map stays in the rows below), 36 frames (1.44 s).

TW, TH, TCX, TCY = 72, 12, 35.5, 5.5


class Picture:
    """A finished frame as a PIL picture, for the frames that are blends of two pictures (save_anim reads .image())."""

    def __init__(self, im):
        self.im = im
        self.width, self.height = im.size

    def image(self):
        return self.im


def corridor(t, speed, style):
    """The corridor ahead in first person: each pixel's depth from how far it lies from the vanishing point."""
    f = Frame(TW, TH)
    brick, mortar, floor = rgb(style["brick"]), rgb(style["mortar"]), rgb(style["floor"])
    hi, lo = style["flame"]
    for y in range(TH):
        for x in range(TW):
            dx, dy = abs(x + 0.5 - TCX) / 36, abs(y + 0.5 - TCY) / 6
            d = max(dx, dy)
            if d < 0.14:
                continue  # the dark far end
            z = 1 / d
            u = z + t * speed
            band = u % 4
            light = max(0.18, min(1.0, 1.25 / z))
            if dx >= dy:
                v = (y + 0.5 - TCY) / 6 / d
                if band < 0.45:
                    paint = shade(PAINT["S"], light)
                    if x < TCX and -0.55 < v < -0.15 and int(u // 4) % 2 == 0 and z < 5:
                        paint = PAINT[hi] if (t // 2 + int(u)) % 3 else PAINT[lo]
                else:
                    joint = (band * 3 + (int((v + 1) * 4) % 2) * 0.5) % 1 < 0.12 or abs(((v + 1) * 4) % 1) < 0.15
                    paint = shade(mortar if joint else brick, light)
            elif y > TCY:
                paint = shade(floor if (band % 1.0) > 0.12 else mortar, light * 0.9)
            else:
                paint = shade(mortar, light * 0.7)
            f.dot(x, y, paint)
    return f


def standing(f, rows, height):
    """A portrait scaled to `height` pixels, standing on the corridor's floor at its middle."""
    if height <= 0:
        return
    s = height / 16
    w, h = max(1, round(16 * s)), max(1, round(len(rows) * s))
    base = round(TCY + 0.5 + height / 2) if height < 12 else 12
    top, left = base - h, round(TCX - w / 2 + 0.5)
    for yy in range(h):
        for xx in range(w):
            letter = rows[min(len(rows) - 1, int(yy / s))][min(15, int(xx / s))]
            if letter != ".":
                f.dot(left + xx, top + yy, letter)


def opaque(frame):
    im = Image.new("RGBA", (frame.width, frame.height), (0, 0, 0, 255))
    im.alpha_composite(frame.image())
    return im


def dive(hall_name, look, foe):
    """Into a foe's room, quickly: the view rushes through the door (6 frames), the foe comes out of the dark to the
    middle (8), stops for a moment (5), then slides left into its place for the battle while the corridor goes dark
    (8), ending on its portrait exactly where the room screen draws it. 72 x 16, 27 frames (1.08 s)."""
    def draw():
        style = HALLS[hall_name]
        portrait_rows, lift = PORTRAITS[foe].rows, PORTRAITS[foe].lift
        last = opaque(hall(hall_name, look)()[0][-1])
        frames = []

        def full(im12):
            im = Image.new("RGBA", (72, 16), (0, 0, 0, 255))
            im.paste(im12, (0, 0))
            return im

        for i in range(6):
            k = 1 + (i / 5) ** 2 * 7
            big = last.resize((int(TW * k), int(TH * k)), Image.NEAREST)
            left, top = int(66.5 * k - 66.5), int(6.5 * k - 6.5)
            zoomed = big.crop((left, top, left + TW, top + TH))
            frames.append(Picture(full(Image.blend(zoomed, opaque(corridor(i, 0.5, style)), min(1.0, (i / 5) ** 1.3)))))
        for i in range(8):
            f = corridor(6 + i, 0.5 if i < 3 else 0, style)
            standing(f, portrait_rows, int(3 + (i / 7) ** 1.3 * 9))
            frames.append(Picture(full(opaque(f))))
        hold = frames[-1]
        frames += [hold] * 5
        # The slide: the corridor dims to black while the foe moves to the left edge, growing to its portrait size.
        end = Frame(16, 16)
        end.rows(portrait_rows, 0, 16 - len(portrait_rows) - lift)
        end_im = end.image()
        for i in range(1, 9):
            k = i / 8
            back = Image.blend(opaque(corridor(13, 0, style)), Image.new("RGBA", (TW, TH), (0, 0, 0, 255)), k)
            im = full(back)
            size = int(12 + 4 * k)
            sprite = end_im.resize((size, size), Image.NEAREST)
            x = int(30 * (1 - k))
            y = int((12 - size) * (1 - k)) if k < 1 else 0
            im.alpha_composite(sprite, (x, max(0, y)))
            frames.append(Picture(im))
        return frames, []
    return draw


# ---------------------------------------------------------------- down the stairs to the next floor
#
# In first person, down a stone stair into the dark: steps rise toward you, the walls slide up past a torch, the view
# dips with each step, the light fades from this floor's colours toward the next floor's, and it goes black before the
# new floor's card. 72 x 16, 40 frames (1.6 s).

def descent(upper, lower):
    """Plodding down a straight stairwell in first person, looking down the steps: one step at a time (forward, the foot
    lands with a dip, a pause), torches flickering on both walls, cobwebs in the corners, darker with every step, the
    stone turning from this floor's colours to the next. One-point perspective, straight edges. 72 x 16, 40 frames."""
    def draw():
        A, B = HALLS[upper], HALLS[lower]
        vx, vy, K, W = 35.5, -4.0, 22.0, 34.0
        frames = []
        for t in range(40):
            n, k = divmod(t, 10)
            cam = n + 0.5 - 0.5 * math.cos(math.pi * min(1.0, k / 5))
            dip = 1 if k in (5, 6) else 0
            share = t / 39
            mix = lambda key: tuple(int(rgb(A[key])[i] * (1 - share) + rgb(B[key])[i] * share) for i in range(3)) + (255,)
            brick, mortar, floor = mix("brick"), mix("mortar"), mix("floor")
            hi, lo = (A if share < 0.5 else B)["flame"]
            dark = 1 - 0.6 * share
            light = lambda D: max(0.0, min(1.0, 1.4 / D) * dark)
            f = Frame(72, 16)
            # The walls, from each pixel's distance to the centre line.
            for y in range(16):
                for x in range(72):
                    dx = abs(x + 0.5 - vx)
                    if dx < 1:
                        continue
                    D = W / dx
                    u = D + cam
                    yw = (y + 0.5 - vy - dip) * D / K
                    joint = (u * 2) % 1 < 0.1 or abs((yw * 3) % 1) < 0.1
                    f.dot(x, y, shade(mortar if joint else brick, light(D) * 0.55))
            # The steps, far to near, each a third lower than the last; the lit front edge of each tread.
            for i in range(14, -1, -1):
                d0, d1 = max(i - cam, 0.3), i + 1 - cam
                if d1 <= 0.3:
                    continue
                Y = 1 + 0.34 * (i - cam)
                top = vy + Y * K / d1 + dip
                bottom = vy + Y * K / d0 + dip
                for y in range(max(0, int(top)), min(16, int(math.ceil(bottom)))):
                    D = max(d0, min(d1, Y * K / max(0.05, y + 0.5 - vy - dip)))
                    half = W / D
                    edge = y >= int(math.ceil(bottom)) - 1 and d0 > 0.3
                    paint = shade(PAINT["w"] if edge else floor, min(1.0, light(D) * (1.1 if edge else 0.85)))
                    for x in range(max(0, int(vx - half)), min(72, int(vx + half) + 1)):
                        f.dot(x, y, paint)
            # Torches on the walls, one each side every other step, flickering, with a warm glow close by.
            for i in range(0, 14):
                D = i + 0.5 - cam
                if D < 0.9 or D > 9:
                    continue
                side = -1 if i % 2 == 0 else 1
                x = int(vx + side * W * 0.97 / D)
                y = int(vy + (1 + 0.34 * i - 0.9) * K / D + dip - 2)
                glow = max(0.35, light(D))
                f.dot(x, y + 1, shade(PAINT["o"], glow)).dot(x, y + 2, shade(PAINT["o"], glow))
                flick = (t // 2 + i) % 3
                f.dot(x, y, shade(PAINT[hi], glow)).dot(x, y - 1, shade(PAINT[lo if flick else hi], glow))
                if D < 3:
                    for (ox, oy) in ((-1, 0), (1, 0), (-1, 1), (1, 1), (0, -2)):
                        f.dot(x + ox, y + oy, shade(PAINT["y"], 0.3 * glow))
            # Cobwebs in the corners of the walls, a few steps apart.
            for i in (1, 4, 7, 10):
                D = i + 0.2 - cam
                if D < 1.0 or D > 9:
                    continue
                for side in (-1, 1):
                    cx = int(vx + side * W * 0.98 / D)
                    cy = int(vy + (1 + 0.34 * i - 1.6) * K / D + dip)
                    size = max(2, int(6 / D))
                    tone = max(0.3, light(D))
                    for j in range(size):
                        f.dot(cx - side * j, cy, shade(PAINT["w"], tone))
                        f.dot(cx, cy + j, shade(PAINT["w"], tone))
                        f.dot(cx - side * j, cy + size - 1 - j, shade(PAINT["S"], tone))
            frames.append(f)
        return frames, []
    return draw


# ---------------------------------------------------------------- the chest between floors
#
# At the top of floors 2 and 3 a chest shakes, opens with rays of light and sinks away while the three items on offer
# rise out of it into a row (56 frames, 2.24 s). The chest is one animation; each item, in each of the three places,
# is one more, all started in one draw request so they play in step.

LOOT_CHEST = pic("""
...oooooooooo...
..oOOOOOOOOOOo..
.oOOOOOOOOOOOOo.
.oOOOOOOOOOOOOo.
.YYYYYYKKYYYYYY.
.oOOOOOYYOOOOOo.
.oOOOOOOOOOOOOo.
.oOOOOOOOOOOOOo.
.oooooooooooooo.
""")
LOOT_X = 28
SLOTS = (4, 28, 52)


def loot():
    frames = []
    for t in range(56):
        f = Frame(72, 16)
        shake = (1 if t % 2 else -1) if 4 <= t < 14 else 0
        opened = t >= 14
        cy = 7 + max(0, t - 38)
        if opened and t < 40:
            tone = 1.0 if t < 26 else max(0.0, 1 - (t - 26) / 14)
            reach = min(7, t - 14)
            for i, col in enumerate((4, 7, 10, 13)):
                for y in range(cy - 1 - reach, cy - 1):
                    f.dot(LOOT_X + col, y, shade(PAINT["L"] if (y + i) % 2 else PAINT["Y"], tone * 0.9))
        for y, row in enumerate(LOOT_CHEST):
            if opened and y < 4:
                continue
            for x, letter in enumerate(row):
                if letter != ".":
                    f.dot(LOOT_X + x + shake, cy + y, letter)
        if opened:
            for x in range(2, 14):
                f.dot(LOOT_X + x, cy + 3, "o")
            for x in range(3, 13):
                f.dot(LOOT_X + x + 1, cy + 2, "O")
        frames.append(f)
    return frames, []


def rise(item, slot):
    """One item rising out of the chest to its place in the row, then twinkling."""
    def draw():
        rows = PORTRAITS[item].rows
        frames = []
        for t in range(56):
            f = Frame(72, 16)
            if t >= 18:
                k = min(1.0, (t - 18) / 20)
                cy = 7 + max(0, t - 38)
                x0 = LOOT_X + (SLOTS[slot] - LOOT_X) * k
                # Nearly full size as they rise, their real size once out, standing on the bottom row.
                s = 0.6 + 0.4 * k
                w, h = int(16 * s), int(len(rows) * s)
                top = round(cy + (16 - h - cy) * k)
                for yy in range(h):
                    for xx in range(w):
                        letter = rows[min(len(rows) - 1, int(yy / s))][min(15, int(xx / s))]
                        if letter != ".":
                            f.dot(int(x0 + (16 - w) / 2 + xx), top + yy, letter)
            if t >= 40:
                sparkle(f, SLOTS[slot] + 14, 2, twinkle(t, 40 + slot * 4, hold=2), "L")
            frames.append(f)
        return frames, []
    return draw


# ---------------------------------------------------------------- packing

SMALL = dict(PORTRAITS)
# The ranger's portrait is drawn into the start screen's title picture, not shown by itself.
del SMALL["hero"]
SMALL.update({"die": die, "face": face, "poof": poof, "boom": boom, "claws": claws, "clover": clover, "title": title, "crit": crit, "fumble": fumble})
for _mood in ("asleep", "alert", "tired"):
    SMALL[f"mood_{_mood}"] = mood(_mood)
# Every foe's reactions to the sword; the dragon is jolted until its last hit.
FOE_ARTS = ["rat", "bat", "slime", "goblin", "skeleton", "spider", "ghost", "ogre", "wolf", "mimic", "dragon"]
for _name in FOE_ARTS:
    SMALL[f"hit_{_name}"] = hit(PORTRAITS[_name])
    SMALL[f"miss_{_name}"] = miss(PORTRAITS[_name])
SMALL["jolt_dragon"] = jolt(PORTRAITS["dragon"])
WIDE = {f"{name}{v}": hall(name, v) for name in HALLS for v in VARIANTS}
WIDE["sparkles"] = sparkles
# First person into every foe's room, from each look of its floor's hall; the dragon waits on floor 3.
FLOOR_FOES = [["rat", "bat", "slime"], ["goblin", "skeleton", "spider"], ["ghost", "ogre", "wolf", "dragon"]]
for _floor, _foes in enumerate(FLOOR_FOES):
    for _look in VARIANTS:
        for _foe in _foes:
            WIDE[f"dive{_floor + 1}{_look}_{_foe}"] = dive(f"hall{_floor + 1}", _look, _foe)
WIDE["loot"] = loot
WIDE["logo"] = logo
WIDE["descend2"] = descent("hall1", "hall2")
WIDE["descend3"] = descent("hall2", "hall3")
for _item in ("sword", "boots", "shield", "potions", "bombs", "heart"):
    for _slot in range(3):
        WIDE[f"rise_{_item}_{_slot}"] = rise(_item, _slot)
ENCOUNTERS = ["mouse", "ghost", "fireflies", "coins", "eyes", "skull"]
for _kind in ENCOUNTERS:
    WIDE[f"meet_{_kind}"] = encounter(_kind)


def encoder():
    """The firmware's converter. Its command line part wants colorlog, which the converter itself does not use."""
    sys.modules.setdefault("colorlog", types.ModuleType("colorlog"))
    sys.path.insert(0, str(ENCODER))
    try:
        from seq2anim import BSBAnimConverter
    except ImportError as e:
        raise SystemExit(f"The firmware's encoder was not found in {ENCODER} ({e}). Set BUSY_FIRMWARE_SCRIPTS.")
    return BSBAnimConverter()


def save_anim(convert, name, frames, sections):
    OUT.mkdir(parents=True, exist_ok=True)
    path = OUT / f"{name}.anim"
    with tempfile.TemporaryDirectory(prefix="dungeon-art-") as tmp:
        folder = Path(tmp)
        for i, frame in enumerate(frames):
            frame.image().save(folder / f"frame_{i}.png")
        meta = {"fps": FPS, "color_mode": "argb8888", "sections": [{"name": n, "start": a, "end": b} for n, a, b in sections]}
        (folder / "meta.json").write_text(json.dumps(meta))
        convert.convert_dir(folder, path)
    print(f"  {path.relative_to(APP)}: {len(frames)} frames, {path.stat().st_size} bytes")


def save_overview(folder, drawn, scale=6, shown=4):
    """Every small animation on one sheet: a row each, `shown` frames spread over it."""
    cell = 17
    names = list(drawn)
    sheet = Image.new("RGBA", (shown * cell * scale, len(names) * cell * scale), (0, 0, 0, 255))
    for row, name in enumerate(names):
        frames = drawn[name]
        for i in range(shown):
            frame = frames[min(len(frames) - 1, i * len(frames) // shown + (len(frames) // shown // 2 if len(frames) > shown else 0))]
            im = frame.image().resize((frame.width * scale, frame.height * scale), Image.NEAREST)
            sheet.alpha_composite(im, (i * cell * scale, row * cell * scale))
    folder.mkdir(parents=True, exist_ok=True)
    sheet.save(folder / "overview.png")


def save_strip(folder, name, frames, scale=4, step=6):
    shown = frames[::step]
    width, height = shown[0].width, shown[0].height
    sheet = Image.new("RGBA", (width * scale, len(shown) * (height + 1) * scale), (40, 40, 40, 255))
    for i, frame in enumerate(shown):
        im = Image.new("RGBA", (width, height), (0, 0, 0, 255))
        im.alpha_composite(frame.image())
        sheet.paste(im.resize((width * scale, height * scale), Image.NEAREST), (0, i * (height + 1) * scale))
    folder.mkdir(parents=True, exist_ok=True)
    sheet.save(folder / f"{name}.png")


def main():
    args = sys.argv[1:]
    sheets = Path(args[args.index("--sheets") + 1]) if "--sheets" in args else None
    convert = encoder()
    drawn = {}
    for name, draw in SMALL.items():
        frames, sections = draw()
        drawn[name] = frames
        save_anim(convert, name, frames, sections)
    if sheets:
        save_overview(sheets, drawn)
    for name, draw in WIDE.items():
        frames, sections = draw()
        save_anim(convert, name, frames, sections)
        if sheets:
            save_strip(sheets, name, frames)


if __name__ == "__main__":
    main()

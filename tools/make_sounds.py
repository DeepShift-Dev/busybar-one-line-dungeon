#!/usr/bin/env python3
"""
Makes One Line Dungeon's sounds: every .snd under src/sounds.

    python3 tools/make_sounds.py

A .snd file is plain sound samples with no header: 16-bit signed, little-endian, one channel, 44100 a second (what
the BUSY Bar firmware's own converter writes). Everything is computed from square and triangle waves, sines and
seeded noise; no samples, no tunes borrowed from anywhere. Every sound gets a short fade in and out (no clicks)
and is scaled so its loudest point is about 0.6 of full scale (quiet ones a little lower on purpose).

The sounds:
  step    four soft footsteps down a stone hall (muffled noise taps)
  roll    a die tumbling: clacks that get sparser, one last clack
  hit     a bright sword shing
  hurt    a soft thud and a short falling "ouch" blip
  sneak   a quiet airy swish, tiptoe-like
  coin    two rising notes, a coin ding
  heal    a gentle rising sparkle of four notes
  boom    a bomb: low thump under a fading rush of noise
  chest   a wooden creak that rises, then a small ding
  stairs  five little descending steps
  win     a short fanfare ending on a held major chord
  lose    a gentle falling "aww" of four notes
  pick    a tiny blip for one wheel click in a menu
  nope    a short low buzz: can't do that
  door    a heavy gate clunk for a new floor or the dragon
  edge    a soft low note: the wheel turned past the end of a list

A level above 1.0 lifts a sound's peak above PEAK (never past -1 dBFS): hit and boom are short and spiky, so they
need the higher peak to sound as loud as the other cues.
"""

import math
import random
import struct
from pathlib import Path

RATE = 44100
TAU = 2 * math.pi
OUT = Path(__file__).resolve().parent.parent / "src/sounds"
NOISE = random.Random(2026)
PEAK = 0.6


def n(seconds):
    return int(RATE * seconds)


def noise(seconds, lowpass=1.0):
    """White noise through a one-pole low-pass: lowpass 1.0 lets everything through, small is muffled."""
    out, last = [], 0.0
    for _ in range(n(seconds)):
        last += (NOISE.uniform(-1, 1) - last) * lowpass
        out.append(last)
    return out


def airy(seconds, lowpass=0.6):
    """Noise with the low end taken out: a hiss."""
    low, out, last = noise(seconds, 1.0), [], 0.0
    for x in low:
        last += (x - last) * lowpass * 0.15
        out.append(x - last)
    return out


def shape(samples, decay=None, attack=0.002, bell=False):
    """Applies an envelope: a quick attack and an exponential decay, or a bell curve."""
    count = len(samples)
    out = []
    for i, x in enumerate(samples):
        t = i / RATE
        if bell:
            env = math.sin(math.pi * i / count) ** 2
        else:
            env = min(1.0, t / attack) * (math.exp(-t * decay) if decay else 1.0)
        out.append(x * env)
    return out


def osc(kind, hz, seconds, duty=0.5, hz_end=None):
    """A square, triangle or sine wave; hz_end glides the pitch (phase kept continuous)."""
    count = n(seconds)
    out, phase = [], 0.0
    for i in range(count):
        f = hz if hz_end is None else hz + (hz_end - hz) * i / count
        phase = (phase + f / RATE) % 1.0
        if kind == "square":
            out.append(1.0 if phase < duty else -1.0)
        elif kind == "tri":
            out.append(4 * abs(phase - 0.5) - 1)
        else:
            out.append(math.sin(TAU * phase))
    return out


def note(kind, hz, seconds, volume, decay=6.0, hz_end=None, duty=0.5, attack=0.003):
    return [volume * x for x in shape(osc(kind, hz, seconds, duty, hz_end), decay, attack)]


def scale(samples, gain):
    return [x * gain for x in samples]


def at(parts, length=None):
    """Lays sounds on a timeline: parts are (start in seconds, samples). length (seconds) pads or trims the result."""
    total = max(n(start) + len(s) for start, s in parts)
    out = [0.0] * total
    for start, s in parts:
        off = n(start)
        for i, x in enumerate(s):
            out[off + i] += x
    if length is not None:
        out = (out + [0.0] * n(length))[:n(length)]
    return out


def thump(hz, hz_end, seconds, volume, decay=14.0):
    return note("sine", hz, seconds, volume, decay, hz_end)


def tap(volume, lowpass=0.12, seconds=0.12, decay=30.0):
    """A muffled noise tap with a little low body: a foot on stone."""
    return at([(0, scale(shape(noise(seconds, lowpass), decay, 0.004), volume * 3.0)),
               (0, thump(110, 70, 0.08, volume * 0.7, 30.0))])


def clack(volume, hz):
    """A wooden/plastic clack: a bright click plus a short hollow note."""
    return at([(0, scale(shape(noise(0.02, 0.5), 220.0, 0.0005), volume)),
               (0, note("sine", hz, 0.05, volume * 0.8, 70.0, attack=0.0008)),
               (0, note("sine", hz * 1.6, 0.04, volume * 0.35, 90.0, attack=0.0008))])


def ding(hz, seconds, volume, decay=7.0):
    return at([(0, note("sine", hz, seconds, volume, decay)),
               (0, note("sine", hz * 2, seconds, volume * 0.25, decay * 1.5)),
               (0, note("tri", hz, seconds, volume * 0.2, decay))])


def chime(kind, hz, seconds, volume, decay=5.0):
    return at([(0, note(kind, hz, seconds, volume * 0.6, decay, duty=0.25 if kind == "square" else 0.5)),
               (0, note("tri", hz, seconds, volume * 0.5, decay))])


def sounds():
    s = {}

    # step: four taps evenly spaced across 1.5 s
    s["step"] = (at([(0.375 * i + 0.02, tap(0.8 - 0.05 * (i % 2))) for i in range(4)], 1.5), 0.8)

    # roll: clacks that get sparser, the last one near 0.7 s
    times = [0.0, 0.07, 0.145, 0.23, 0.325, 0.435, 0.55, 0.70]
    hzs = [1900, 1500, 1750, 1350, 1600, 1250, 1450, 1100]
    vols = [0.9, 0.7, 0.8, 0.6, 0.7, 0.55, 0.6, 0.9]
    s["roll"] = (at([(t, clack(v, h)) for t, v, h in zip(times, vols, hzs)], 0.8), 1.0)

    # hit: bright shing, a high ring with inharmonic partners and a spark of noise
    ring = at([(0, note("sine", 2200, 0.35, 0.5, 9.0)), (0, note("sine", 3310, 0.3, 0.35, 12.0)),
               (0, note("sine", 4770, 0.25, 0.25, 16.0)), (0, note("tri", 1250, 0.2, 0.25, 14.0)),
               (0, scale(shape(airy(0.08), 45.0, 0.001), 0.7))], 0.35)
    s["hit"] = (ring, 1.48)

    # hurt: soft thud, then a short falling blip
    s["hurt"] = (at([(0, thump(140, 55, 0.2, 0.9, 12.0)),
                     (0, scale(shape(noise(0.06, 0.1), 50.0, 0.003), 0.7)),
                     (0.06, note("square", 620, 0.3, 0.28, 7.0, hz_end=240, duty=0.3, attack=0.006))], 0.45), 0.85)

    # sneak: one airy swish with a soft bell shape
    s["sneak"] = (scale(shape(airy(0.45, 0.9), bell=True), 1.0), 0.45)

    # coin: B5 then E6
    s["coin"] = (at([(0, chime("square", 987.8, 0.1, 0.6, 6.0)),
                     (0.08, chime("square", 1318.5, 0.22, 0.7, 11.0))], 0.3), 1.0)

    # heal: C6 E6 G6 C7 sparkle, each with a soft tail
    hs = [1046.5, 1318.5, 1568.0, 2093.0]
    s["heal"] = (at([(0.085 * i, at([(0, ding(h, 0.3, 0.55, 6.0)), (0.02, ding(h * 2, 0.15, 0.12, 12.0))]))
                     for i, h in enumerate(hs)], 0.55), 1.0)

    # boom: low thump under a rush of noise that gets duller as it fades
    rush, last, out = noise(0.6, 1.0), 0.0, []
    for i, x in enumerate(rush):
        t = i / RATE
        last += (x - last) * max(0.03, 0.5 * math.exp(-t * 7.0))
        out.append(last * min(1.0, t / 0.003) * math.exp(-t * 6.0))
    s["boom"] = (at([(0, scale(out, 3.0)), (0, thump(110, 38, 0.5, 1.0, 6.0))], 0.6), 1.48)

    # chest: creak (rising wobbly pitch, rough) then a small ding
    creak, phase = [], 0.0
    for i in range(n(0.3)):
        t = i / RATE
        f = 180 + 260 * (t / 0.3) ** 1.3 + 25 * math.sin(TAU * 38 * t)
        phase = (phase + f / RATE) % 1.0
        wob = 0.65 + 0.35 * math.sin(TAU * 21 * t)
        creak.append((2 * phase - 1) * wob * 0.5 + NOISE.uniform(-1, 1) * 0.12)
    creak = scale(shape(creak, bell=True), 0.7)
    s["chest"] = (at([(0, creak), (0.3, ding(1568, 0.2, 0.7, 12.0))], 0.5), 1.0)

    # stairs: five little steps, pitch falling
    steps = [700, 610, 530, 460, 400]
    s["stairs"] = (at([(0.19 * i, at([(0, note("tri", h, 0.14, 0.8, 18.0)),
                                      (0, scale(shape(noise(0.02, 0.4), 150.0, 0.0008), 0.4))]))
                       for i, h in enumerate(steps)] +
                      [(0.19 * 4 + 0.02, note("tri", 400, 0.35, 0.3, 8.0))], 1.0), 1.0)

    # win: a rising little phrase, then a held C major chord
    phrase = [(0.00, 392.0, 0.13), (0.14, 523.3, 0.13), (0.28, 659.3, 0.13), (0.42, 784.0, 0.13), (0.56, 659.3, 0.10)]
    parts = [(t, chime("square", h, d + 0.04, 0.5, 9.0)) for t, h, d in phrase]
    for h, v in [(523.3, 0.5), (659.3, 0.45), (784.0, 0.45), (1046.5, 0.4)]:
        parts.append((0.70, at([(0, note("tri", h, 0.9, v, 2.2, attack=0.01)),
                                (0, note("square", h, 0.9, v * 0.18, 2.6, duty=0.25, attack=0.01))])))
    s["win"] = (at(parts, 1.6), 1.0)

    # lose: four falling notes, soft triangle with a slow sag (E5 D5 C5 A4)
    lose = []
    for i, (h, d) in enumerate([(659.3, 0.3), (587.3, 0.3), (523.3, 0.3), (440.0, 0.5)]):
        lose.append((0.3 * i, note("tri", h, d, 0.8, 3.0, hz_end=h * 0.96, attack=0.01)))
    s["lose"] = (at(lose, 1.4), 0.9)

    # pick: a tiny blip
    s["pick"] = (note("square", 1250, 0.04, 0.6, 30.0, duty=0.25, attack=0.001), 0.6)

    # edge: one soft, low, round note (A3), quieter than the click: the list goes no further
    s["edge"] = (at([(0, note("tri", 220, 0.09, 0.8, 22.0, attack=0.004)),
                     (0, note("sine", 110, 0.09, 0.4, 26.0, attack=0.004))], 0.09), 0.6)

    # nope: a short low buzz that sags
    buzz = at([(0, note("square", 150, 0.25, 0.6, 5.0, hz_end=100, duty=0.4, attack=0.004)),
               (0, note("tri", 75, 0.25, 0.5, 5.0, attack=0.004))], 0.25)
    s["nope"] = (buzz, 0.7)

    # door: a heavy clunk, a low thump, a rumble of muffled noise and a dull metal note
    s["door"] = (at([(0, thump(95, 38, 0.5, 1.0, 7.0)),
                     (0, scale(shape(noise(0.4, 0.07), 9.0, 0.003), 2.2)),
                     (0.02, note("sine", 210, 0.3, 0.25, 10.0)),
                     (0.02, note("sine", 335, 0.2, 0.12, 14.0))], 0.6), 1.0)
    return s


def master(samples, level):
    """Fade in and out, scale to a peak of PEAK * level, clamp."""
    count = len(samples)
    fade_in, fade_out = min(n(0.003), count // 4), min(n(0.012), count // 4)
    out = list(samples)
    for i in range(fade_in):
        out[i] *= i / fade_in
    for i in range(fade_out):
        out[count - 1 - i] *= i / fade_out
    top = max(abs(x) for x in out) or 1.0
    gain = PEAK * level / top
    return [max(-1.0, min(1.0, x * gain)) for x in out]


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    for name, (samples, level) in sounds().items():
        samples = master(samples, level)
        data = b"".join(struct.pack("<h", int(x * 32767)) for x in samples)
        (OUT / f"{name}.snd").write_bytes(data)
        print(f"{name}.snd: {round(len(samples) * 1000 / RATE)} ms")


if __name__ == "__main__":
    main()

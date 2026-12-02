# One-Line Dungeon

A tiny dungeon crawl for the BUSY Bar, played along its 72x16 front display. Your hero walks down twelve rooms,
three floors deep, and meets one thing in each: a foe, a trap, a chest, a fountain, a campfire, a trader or a locked
door. Turn
the wheel to pick what to do, press Start, and an animated twenty-sided die settles it: "14! HIT! +3 GOLD". The dragon
waits in the last room. A run takes two or three minutes, and every dungeon is shuffled anew, except today's dungeon, which is the same for everyone all day.

## Screenshots

In the catalog's order, each 72 x 16 from the emulator:

1. The title at start-up: the name lit in gold by the dragon's fire. ![The title](screenshots/front-13.png)
2. A walk down the hall, with a little ghost peeking out. ![A walk](screenshots/front-1.png)
3. Into a foe's room in first person: a ghost comes out of the dark. ![The approach](screenshots/front-10.png)
4. The fight: a sleeping ghost, FIGHT 13+. ![A fight](screenshots/front-7.png)
5. The roll: a natural 20, a critical. ![The roll](screenshots/front-3.png)
6. Another hall, with a bat. ![Another hall](screenshots/front-4.png)
7. Down the stairs to the next floor. ![The stairs](screenshots/front-12.png)
8. The chest between floors, three items rising out. ![The chest](screenshots/front-9.png)
9. Picking an item: +1 BOMB. ![An item](screenshots/front-5.png)
10. The start screen. ![The start screen](screenshots/front-14.png)

## How it plays

- **Moods**: about half the foes are in a mood, drawn over their portrait. Asleep (Zz): +3 to sneak, +1 to fight. On
  guard (a red !): 3 harder to sneak past. Worn out (sweat drops): +2 to fight. So sometimes the sword is the better
  pick, sometimes sneaking.
- **Every foe has two numbers**: one to fight it, one to sneak past it. A bat is hard to hit but easy to slip
  past; a spider's webs make sneaking hard; swords pass through the ghost.
- **A lantern lights the next room** on the map, so you can plan: drink the potion now, flee and drop half your
  gold, or buy a bomb for the dragon.
- **The die**: a fair twenty-sided die (every face equally likely, from a generator seeded from the clock); roll the
  number shown or more. A natural 20 is a critical: it always works, its rim flashes gold, and it brings a heart back
  (or 2 gold with every heart there; a fight won on a 20 also brings double gold). A natural 1 is a fumble: it always
  misses, cracks show on the die, and the hero drops 1 gold.
- **Hearts**: five. A miss against a foe costs one (two for the ogre and the wolf), and you choose again.
- **The dragon** takes three hits and cannot be sneaked past.
- **The foes react**: after the number, a hit foe is slashed, flashes and is knocked back before it goes up in smoke
  (the dragon reels and stands until its last hit); a foe that dodges the swing, or spots the hero, ducks and lunges.
- **Mimics**: a chest on floor 1 or 2 may be a mimic. It looks like any chest until it is opened; then the room is a
  fight, and a beaten mimic leaves a key.
- **Keys and locked doors**: a key (from a chest or a mimic) opens a locked door with no roll, for the gold behind
  it; without one, force it (a miss costs a heart) or walk on.
- **Items between floors**: at the top of floors 2 and 3, three items are offered at random (the same three for the
  same dungeon); turn the wheel to pick one. Sword: +1 to fight rolls. Boots: +1 to sneak and jump rolls. Shield: the
  next hit costs no heart. Potions: 2 more. Bomb: 1 more. Full hearts: heal all.
- **Lucky streak**: three good rolls in a row bring a heart back, or 3 gold when every heart is there. Three small
  marks at the right of the room screen light up as the streak grows.
- **Today's dungeon**: the same twelve rooms for everyone on the same day, so a family can compare their gold. The rooms
  come from the date in the bar's time zone; the die still rolls freely, and Easier rolls lowers the numbers but keeps
  the rooms. Today's best gold is shown on the back display and starts again at midnight. NEW RUN still shuffles a
  dungeon of its own.

## Controls

| Control | In a room | While the die rolls or the hero walks | Menu | The end |
|---|---|---|---|---|
| Wheel turn | pick a choice (or an item) | skip ahead | continue, new run or today's dungeon | the menu |
| Start/Pause or OK | do it (or take the item) | skip ahead | go | the menu |
| Back | save the run, go to the menu | save the run, go to the menu | leave the app | the menu |

A button held a moment too long counts like a click, so a slow press is never lost. A turn that skips ahead counts
once: the rest of the same turn does not skip the next screen. The end of a run ignores controls for its first 0.9 s
(so a press meant for the last roll does not skip it) and goes back to the menu by itself after 2 minutes.

The run is saved at every room and after every choice, so CONTINUE picks it up even after the bar has closed the app.
Starting a new run or today's dungeon while one waits asks first: "ERASE OLD RUN?" / "Start: yes  Back: no". Only
Start/Pause erases it and only Back keeps it; OK or a turn just blinks the question.

The first time the app opens, five tips show over the menu. Four teach one control each, with a picture of that
button beside the words (the wheel, Start/Pause, OK, Back); one explains the fight numbers. Each press moves on one tip and does
nothing else, Back puts them away and stays on the menu, and they come back next time if the app was closed before
the last one. The Show tips setting can show them at every launch.

The app opens with its title: a small dragon flies across the dark breathing fire, and the name lights up in gold
behind its flame, then twinkles (2.6 s; any control skips it). Then the start screen, every time (after the tips the first time) and again after a run ends: the
hooded ranger, who breathes and raises his sword to the light beside a torch with rising embers; what Start/Pause
does on the entry the wheel is on ("Start: new run", "Start: continue", "Start: daily run"); and the line that goes
with it ("RECORD: 18", "ROOM 4 OF 12", and for today's dungeon "SAME FOR ALL", or "DAILY BEST: 12" once played). Start/Pause works at once; Back leaves the app. The back display shows the records and the help lines.

On the front display, the names of the controls (Start, OK, Back, Turn) are drawn in blue wherever words say which
control to use: the tips, the erase question, and the start screen.

Turning the wheel past either end of the menu or a room's choices nudges the lit dash one pixel that way and back,
with a soft low note, so the turn shows even with sounds off.

Between rooms the hero walks down the floor's hall, which has four looks (swaying banners, cobwebs with a spider on its
thread, a bat flapping past, water dripping onto old bones); each walk shows a different one from the walk before. About two walks in three also have a little scene that
needs no input: a mouse bolting as the hero comes near, a ghost peeking out of the wall, fireflies, a coin glinting as
the hero passes, eyes blinking in the dark, or a skull rolling out of the shadows. The walk takes no longer.

A walk into a foe's room ends in first person: the view rushes through the door the hero went in, down a 3D corridor
in the floor's colours; the foe (or the dragon) comes out of the dark to the middle, stops for a moment, and slides to
the left into its place for the battle (1.1 s; any control but Back skips it). Going down to a new floor is a first-person
walk down a straight stone stair, one plodding step at a time, past torches and cobwebs on the walls, darker with each
step, the stone turning from the old floor's colours to the new one's before the floor's card shows. At the top of floors 2 and 3 a chest shakes and opens with rays of light, and the three
items on offer rise out of it into a row before you pick one.

The back display is the hero's sheet: hearts, potions, bombs, keys, shield and gold; the items picked; the map with the next room named; what the
chosen choice does; the last roll; and the controls, in two help lines (`START: DO IT   OK: DO IT   TURN: PICK` /
`BACK: MENU`).

## Settings

- **Easier rolls**: every number to roll is 3 lower, for younger heroes.
- **Sounds**: on or off.
- **Show tips**: Once (the default) shows the tips the first time the app opens; Always shows them every time.

## How it is built

`src/main.ts` is the table of contents: it wires the parts together and says what each control does on each screen,
and when a screen moves on by itself. Each concern is its own small module:

| Module | Its one job |
|---|---|
| `src/daily.ts` | Today's dungeon: the seed from the date, and today's best gold (kept per day). Pure, tested by `tools/test_daily.ts`. |
| `src/game.ts` | The rules, with nothing about the BUSY Bar in them: the dungeon, the foes and their numbers, what each choice does and the words for what happened. Pure functions on a `Run`, tested by `tools/test_rules.ts`. |
| `src/state.ts` | The screen the app is on, one type per mode (menu, room, rolling, result, walk, end...), so each carries exactly its own data. |
| `src/scene.ts` | What each screen shows, front and back, worked out from the state alone. |
| `src/views.ts` | The display elements themselves: portraits, hearts, the die, the one-line map, the hero's sheet on the back. |
| `src/progress.ts` | The record and the run in play, and when they are written to flash (start, every room, after each choice at most every 2 s, Back, the end). |
| `src/hints.ts` | The tips over the menu: one press, one tip; Back puts them away; seen only once they have all shown. |
| `src/buttons.ts` | Pictures of the bar's own buttons for the tips (the wheel, Start/Pause, Back), each one small pixel picture. |
| `src/store.ts` | Reading and writing the saved data, validated when read. |
| `src/input.ts` | What a control means: a turn, Start/Pause or OK, Back; a held press counts like a click. |
| `src/config.ts` | The settings, read again every few seconds so a change in the bar's web page shows at once. |
| `src/screen.ts` | One draw request in flight, only changed elements sent, removed ones cleared; a refused frame is sent again a little later. |
| `src/sound.ts`, `src/timer.ts` | Sounds that never pile up; timers that are never cleared after they fired. |
| `shared/device.ts` | The five calls the app makes to the bar (draw, clear, play a sound, stop it, read the settings), with plain `fetch`. |

Everything that moves is a `.anim` file the firmware plays at 25 frames a second: the hero walking, the die
tumbling, the smoke, the claw marks, the sparkles. The app only changes a handful of small elements per step,
because a full redraw from JavaScript manages only a few frames a second.

**Memory.** The app talks to the bar through its own small client in `shared/device.ts` instead of the device
library's full client, which loads all of the bar's API calls and keeps them in memory for the whole run. The library
is still used for its types. Measured in the emulator over a long run with settings changed mid-run and a dragon
win, the heap peak fell from about 131 KiB to 82 KiB. The rooms, items and animations added since brought it to about
108 KiB on firmware 1.5.1 and 1.4.1, so the app asks for 160 KiB to keep a safe margin.

## Art, sound and tests

All art, sound and content were made for this app by the scripts in `tools/`:

| Tool | What it makes or checks |
|---|---|
| `tools/make_art.py` | Every animation, drawn pixel by pixel: ten foes, six room things, the hero, the die, three halls. Packs them with the BUSY Bar firmware's encoder (`scripts/seq2anim.py` of the busybar-firmware repository; point `BUSY_FIRMWARE_SCRIPTS` at it). `--sheets <folder>` writes enlarged previews. |
| `tools/make_sounds.py` | Every sound, computed from sine, square and noise waves (raw 16-bit PCM at 44.1 kHz), at the house loudness levels. |
| `tools/make_icon.py` | The 8x8 and 11x11 icons: the die, drawn to BUSY's icon rules. |
| `tools/test_screen.ts` | Checks the screen helper against a stand-in bar, including refused requests while a BUSY timer holds the displays. |
| `tools/test_controls.ts` | Checks held presses and the tips (one press, one tip; a turn counts once in 0.6 s; Back ends them; closing mid-tips does not mark them seen). |
| `tools/test_tips.ts` | Checks every tip fits beside its button picture (56 px, measured with the bar's own font widths) and shows the button it names. |
| `tools/test_daily.ts` | Checks today's dungeon: the same date gives the same rooms, every next day different ones, and today's best starts fresh each day. |
| `tools/test_rules.ts` | Checks the rules with fixed rolls (natural 1 and 20, fleeing, the dragon, chests, the trader, 2000 dungeons). |
| `tools/simulate.ts` | Plays 20,000 runs per kind of player: how often each wins, how long a run lasts, how fair every dungeon is. |
| `tools/text_width.py` | How wide a text is on the bar, to keep every line within its room. |

    python3 tools/make_art.py        # with Pillow; or .tools/venv/bin/python
    python3 tools/make_sounds.py
    npm test                         # the screen, daily, controls and rules checks and a short simulation (Node 24 runs TypeScript as is)
    node tools/simulate.ts           # the full simulation

What the simulator finds: a careful player wins about 63% of runs, one who always fights 42%, random picks 40%,
so the choices matter. With easier rolls: 90%, 77%, 77%.

Letter widths are measured from the BUSY Bar's built-in fonts (SIL Open Font License 1.1, based on Ark Pixel Font, © 2021 TakWolf, © 2024-2026 Flipper FZCO).

Emulator-tested on firmware 1.5.1 and 1.4.1 (not on a physical BUSY Bar).

## Building

Made with BUSY Bar Emulator; see [AGENTS.md](AGENTS.md).

    busy-emulator typecheck
    busy-emulator dev --once

## Support

Questions, bugs and ideas are welcome: open an issue in this repository on GitHub
(https://github.com/DeepShift-Dev/busybar-one-line-dungeon/issues).

## Licence

MIT.

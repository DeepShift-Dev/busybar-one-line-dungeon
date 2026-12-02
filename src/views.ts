// What the app puts on the displays.
//
// The front display (72x16) in a room:
//
//    [portrait] | GOBLIN!          the thing in the room, 16x16, an animation the BUSY Bar plays;
//    [16 x 16 ] | - - - -          a column of five hearts; the room's name; one dash per choice, the chosen lit;
//    [        ] | FIGHT 11+        the chosen choice and the number to roll.
//
// On a roll the portrait becomes the tumbling die, then the die at rest with the number on it; the two lines say
// what happened ("14! HIT!", "+3 GOLD"). Between rooms the hero walks down the hall (a 72x12 animation), with the
// run's twelve rooms as a line of blocks under it: the one-line map.
//
// A choice, a roll or a step changes a handful of small elements; all motion is animation files.
//
// The back display (160x80, gray, the right 12 px the BUSY Bar's own) is the hero's sheet: hearts and items, the
// map with the room ahead named, what the chosen choice does, the last roll, and the controls.
import type { Choice, ChoiceId, Hero, Perk, Room, Tone } from "./game.ts";
import { DRAGON_HITS, GIFTS, MAX_HEARTS, ROOMS, ROOMS_PER_FLOOR, STREAK } from "./game.ts";
import type { Button } from "./buttons.ts";
import { buttonLine, buttonPicture, namesControl } from "./buttons.ts";
import type { Element } from "./screen.ts";
import type { Best } from "./store.ts";

export const WHITE = "#FFFFFFFF";
const SOFT = "#FFFFFFB0";
const DIM = "#FFFFFF70";
const FAINT = "#FFFFFF30";
export const GREEN = "#50E070FF";
export const AMBER = "#FFB020FF";
export const RED = "#FF5050FF";
export const GOLD = "#FFD840FF";
const SKY = "#70C8FFFF";
const PINK = "#FF90C0FF";
const HEART_ON = "#FF3838FF";
const HEART_OFF = "#FFFFFF1C";

/** The status lights' blink for what happened. */
export const LED: Record<Tone, string> = { good: "#00FF40FF", bad: "#FF0000FF", gold: "#FFC000FF", calm: "#4080FFFF" };

type Font = "small" | "bold";
type Align = "top_left" | "top_mid" | "top_right" | "bottom_left" | "bottom_right";

function text(id: string, value: string, font: Font, color: string, x: number, y: number, align: Align = "top_left"): Element {
  return { id, type: "text", text: value, font, color, x, y, align };
}

/** A text that may be longer than its room: the BUSY Bar scrolls it by itself when it is. */
function line(id: string, value: string, color: string, x: number, y: number, room: number, align: Align = "top_left"): Element {
  return {
    id,
    type: "text",
    text: value,
    font: "small",
    color,
    x,
    y,
    align,
    width: room,
    scroll_rate: 900,
    scroll_start_delay: 900,
    scroll_repeat_delay: 1500,
  };
}

function box(id: string, x: number, y: number, width: number, height: number, color: string): Element {
  return { id, type: "rectangle", x, y, width, height, fill: "solid", fill_colors: [color], border_width: 0, align: "top_left" };
}

function anim(id: string, name: string, x: number, y: number, loop: boolean, z = 0): Element {
  return { id, type: "animation", path: `animations/${name}.anim`, loop, section: "default", x, y, align: "top_left", z_index: z };
}

/** Animations that play once and hold their last frame; every other picture loops. A foe's reaction plays once too. */
const PLAYED_ONCE: ReadonlySet<string> = new Set(["die", "face", "poof", "boom"]);
const REACTION = /^(hit|jolt|miss)_/;

function picture(art: string): Element {
  return anim("pic", art, 0, 0, !PLAYED_ONCE.has(art) && !REACTION.test(art));
}

// Small capitals stand in rows 1 to 5 at this y, and in rows 10 to 14 from the bottom.
const TOP_Y = -1;
const BOTTOM_Y = 17;
/** Where the words start: after the portrait and the hearts, or after the portrait alone. */
const WORDS_X = 21;
const WIDE_X = 19;

/**
 * A line that may name a control: the control's name in button blue and the rest in `color` (BUTTON_WORDS rule), as
 * parts side by side; a line naming none is one scrolling text. Lines naming a control are short enough not to scroll.
 */
function words(id: string, value: string, color: string, x: number, y: number, room: number, align: "top_left" | "bottom_left" = "top_left"): Element[] {
  return namesControl(value) ? buttonLine(id, value, color, x, y, align) : [line(id, value, color, x, y, room, align)];
}

// ---------------------------------------------------------------- cards: two lines of words

export function cardFront(top: string, bottom: string, color: string = WHITE): Element[] {
  return [...words("c0", top, color, 1, TOP_Y, 70), ...words("c1", bottom, SOFT, 1, BOTTOM_Y, 70, "bottom_left")];
}

/** Where a tip's words start, beside the button picture in the 12x16 corner; they have 56 px up to the margin. */
export const TIP_X = 15;
export const TIP_ROOM = 56;

/** A tip about one button: its picture at the left, the control in white above, what it does in soft grey below. */
export function tipFront(button: Button, control: string, effect: string): Element[] {
  return [
    buttonPicture(button),
    ...words("c0", control, WHITE, TIP_X, TOP_Y, TIP_ROOM),
    ...words("c1", effect, SOFT, TIP_X, BOTTOM_Y, TIP_ROOM, "bottom_left"),
  ];
}

export interface PictureOptions {
  readonly bottomColor?: string;
  /** Dashes for a list: how many entries, which one the wheel is on, and a nudge past the end (-1, 0 or 1). */
  readonly dots?: Dots;
  /** An animation as wide as the display, played over everything (the win's sparkles). */
  readonly overlay?: string;
}

export interface Dots {
  readonly count: number;
  readonly at: number;
  readonly nudge: number;
}

/** A picture with two lines beside it: the menu, a new floor, the end of a run. */
export function pictureFront(art: string, top: string, bottom: string, topColor: string, options: PictureOptions = {}): Element[] {
  const frame: Element[] = [
    picture(art),
    ...words("t0", top, topColor, WIDE_X, TOP_Y, 72 - WIDE_X),
    ...words("t1", bottom, options.bottomColor ?? SOFT, WIDE_X, BOTTOM_Y, 72 - WIDE_X, "bottom_left"),
  ];
  if (options.dots) frame.push(...dotRow(options.dots, WIDE_X));
  if (options.overlay) frame.push(anim("fx", options.overlay, 0, 0, true, 2));
  return frame;
}

/**
 * One dash per choice at row 7, the chosen one lit: tells there is more to turn to. A turn past either end nudges the
 * lit dash one pixel that way for a moment (the app puts it back), so the turn shows even with sounds off. A list of
 * one shows its single dash, so that nudge has something to move.
 */
function dotRow(dots: Dots, x: number): Element[] {
  const row: Element[] = [];
  for (let i = 0; i < dots.count; i += 1) {
    const lit = i === dots.at;
    row.push(box(`d${i}`, x + i * 5 + (lit ? dots.nudge : 0), 7, 3, 1, lit ? WHITE : FAINT));
  }
  return row;
}

// ---------------------------------------------------------------- a room

// Each heart is one element id drawn in one of two colors, so losing a heart changes a single small element.
const HEARTS: Element[][] = [0, 1, 2, 3, 4].map((i) => [box(`h${i}`, 17, 1 + i * 3, 2, 2, HEART_OFF), box(`h${i}`, 17, 1 + i * 3, 2, 2, HEART_ON)]);

/** The hearts, top to bottom; the lost ones dim. */
function heartColumn(hearts: number): Element[] {
  const column: Element[] = [];
  for (let i = 0; i < MAX_HEARTS; i += 1) column.push(HEARTS[i][i < hearts ? 1 : 0]);
  return column;
}

const CHOICE_COLORS: Partial<Record<ChoiceId, string>> = {
  fight: RED, sneak: SKY, bomb: AMBER, potion: PINK, flee: SOFT, jump: SKY, disarm: AMBER,
  open: GOLD, drink: SKY, rest: AMBER, buyPotion: PINK, buyBomb: AMBER, key: GOLD, force: RED, leave: SOFT,
};

/**
 * The lucky streak at the right end of the dash row: three small marks, one lit for each good roll in a row, shown
 * once the first good roll is in (a run without a streak going stays calm).
 */
function streakMarks(streak: number): Element[] {
  const marks: Element[] = [];
  if (streak <= 0) return marks;
  for (let i = 0; i < STREAK; i += 1) marks.push(box(`s${i}`, 62 + i * 3, 7, 2, 1, i < streak ? GREEN : FAINT));
  return marks;
}

/** The dragon's hits still to land, as three pips at the top right: lit while still to land. */
function dragonPips(left: number | null): Element[] {
  const pips: Element[] = [];
  if (left === null) return pips;
  for (let i = 0; i < DRAGON_HITS; i += 1) pips.push(box(`p${i}`, 60 + i * 4, 2, 3, 3, i < left ? AMBER : FAINT));
  return pips;
}

/**
 * The room with its choices, the wheel on one of them. `dragonLeft`: the dragon's hits to go, null elsewhere.
 * `streak`: good rolls in a row toward the lucky bonus.
 */
export function roomFront(art: string, name: string, hearts: number, list: readonly Choice[], at: number, nudge: number, dragonLeft: number | null, streak: number, mood: string | null = null): Element[] {
  const choice = list[at];
  const color = choice.able ? CHOICE_COLORS[choice.id] ?? WHITE : FAINT;
  return [
    picture(art),
    // A foe's mood, drawn over the top of its portrait: Zz asleep, a red ! on guard, sweat drops worn out.
    ...(mood === null ? [] : [anim("mood", `mood_${mood}`, 0, 0, true, 1)]),
    ...heartColumn(hearts),
    line("t0", name, WHITE, WORDS_X, TOP_Y, 72 - WORDS_X),
    ...dragonPips(dragonLeft),
    ...dotRow({ count: list.length, at, nudge }, WORDS_X),
    ...streakMarks(streak),
    line("t1", choice.label, color, WORDS_X, BOTTOM_Y, 72 - WORDS_X, "bottom_left"),
  ];
}

/** The die tumbling, and the number to roll. */
export function rollingFront(name: string, hearts: number, needed: number): Element[] {
  return [
    picture("die"),
    ...heartColumn(hearts),
    line("t0", name, WHITE, WORDS_X, TOP_Y, 72 - WORDS_X),
    line("t1", needed > 0 ? `NEED ${needed}+` : "ROLLING...", AMBER, WORDS_X, BOTTOM_Y, 72 - WORDS_X, "bottom_left"),
  ];
}

const TONE_COLORS: Record<Tone, string> = { good: GREEN, bad: RED, gold: GOLD, calm: SOFT };
/** The number on the die: lighter tints of the same colors, which read on the die's dark violet face. */
const NUMBER_COLORS: Record<Tone, string> = { good: "#90FFA8FF", bad: "#FFB0B0FF", gold: "#FFF080FF", calm: WHITE };

export interface ResultView {
  /** What the portrait shows: "face" (the die at rest, the roll written on it), the room's portrait, or "poof" / "boom". */
  readonly art: string;
  /** The die; 0 when nothing was rolled. */
  readonly roll: number;
  readonly top: string;
  readonly bottom: string;
  readonly tone: Tone;
  readonly hearts: number;
  /** Claw marks over the portrait: the hero was hurt. */
  readonly hurt: boolean;
  readonly dragonLeft: number | null;
  /** A natural 20 or 1: its own burst or cracks over the die. */
  readonly natural: "crit" | "fumble" | null;
}

/** What happened: the number on the die and the first line in the same color, so the result reads at a glance. */
export function resultFront(view: ResultView): Element[] {
  const color = TONE_COLORS[view.tone];
  const frame: Element[] = [picture(view.art)];
  // The number stays on top of the claw marks.
  if (view.art === "face" && view.roll > 0) frame.push({ ...text("num", String(view.roll), "small", NUMBER_COLORS[view.tone], 8, 4, "top_mid"), z_index: 2 });
  if (view.hurt) frame.push(anim("fx", "claws", 0, 0, false, 1));
  if (view.natural !== null && view.art === "face") frame.push(anim("nat", view.natural, 0, 0, false, 1));
  frame.push(
    ...heartColumn(view.hearts),
    line("t0", view.top, color, WORDS_X, TOP_Y, 72 - WORDS_X),
    // Once the dragon is beaten, or on a natural 20 or 1 ("20! CRITICAL!" runs to x 65), the pips would crowd the words.
    ...dragonPips(view.dragonLeft === 0 || view.natural !== null ? null : view.dragonLeft),
    line("t1", view.bottom, SOFT, WORDS_X, BOTTOM_Y, 72 - WORDS_X, "bottom_left"),
  );
  return frame;
}

// ---------------------------------------------------------------- the walk and the one-line map

const KIND_COLORS: Record<Room["kind"], string> = {
  foe: "#FF5050FF", dragon: "#FF2020FF", trap: "#FFA030FF", chest: "#FFD840FF", fountain: "#50B0FFFF", camp: "#FF8030FF", trader: "#B080FFFF",
  door: "#C07838FF",
};

/** The one-line map: rooms not yet lit, and rooms behind the hero. */
const MAP_DARK = "#FFFFFF18";
const MAP_BEHIND = "#FFFFFF48";

/** x of each room's block on the front display: 4 px wide, 1 px apart, 5 px between floors. */
function blockX(room: number): number {
  return 2 + room * 5 + Math.floor(room / ROOMS_PER_FLOOR) * 4;
}

/** Which of the four looks of the hall a walk shows: different from the walk before, and different dungeon to dungeon. */
export function hallLook(rooms: readonly Room[], at: number): string {
  const spin = rooms.reduce((sum, room, i) => sum + room.ref * (i + 1) + room.kind.length, 0);
  return "abcd"[(at + spin) % 4];
}

/** The little scenes that may play on a walk. */
const ENCOUNTERS = ["mouse", "ghost", "fireflies", "coins", "eyes", "skull"] as const;

/**
 * About two walks in three have a little scene (a mouse, a ghost, fireflies, a glinting coin, eyes in the dark, a
 * rolling skull); the scene changes from walk to walk.
 */
export function encounterOf(rooms: readonly Room[], at: number): string | null {
  const spin = rooms.reduce((sum, room, i) => (sum * 7 + room.ref * 3 + room.kind.length + i) % 9973, 0);
  const pick = (spin + at * 5) % 9;
  return pick < ENCOUNTERS.length ? ENCOUNTERS[pick] : null;
}

/**
 * The hero walks to room `at`; the map shows the rooms behind (dim), the one walked to (white), and the one after
 * it (its kind's color: the lantern lights one room ahead). The rest are dark.
 */
export function walkFront(floor: number, rooms: readonly Room[], at: number): Element[] {
  const frame: Element[] = [anim("hall", `hall${floor + 1}${hallLook(rooms, at)}`, 0, 0, false)];
  // Now and then a little scene plays over the hall, started in the same request so it keeps step with the hero.
  const meet = encounterOf(rooms, at);
  if (meet !== null) frame.push(anim("meet", `meet_${meet}`, 0, 0, false, 1));
  frame.push(...mapRow(rooms, at));
  return frame;
}

/**
 * The end of a walk into a foe's room, in first person: the view rushes through the door the hero went in (from the
 * same look of the hall), the foe (`foe`: its art) comes out of the dark to the middle, stops, and slides left into
 * its place for the battle.
 */
export function diveFront(floor: number, rooms: readonly Room[], at: number, foe: string): Element[] {
  // The whole display: the foe ends on the left, in its portrait's place, so the map steps aside for it.
  return [anim("hall", `dive${floor + 1}${hallLook(rooms, at)}_${foe}`, 0, 0, false)];
}

/** The title at start-up, the whole display: the app's name lit by a dragon's fire (its letters are part of the art). */
export function logoFront(): Element[] {
  return [anim("pic", "logo", 0, 0, false)];
}

/** Down the stairs to floor `floor` (from 0) in first person, the whole display. */
export function descentFront(floor: number): Element[] {
  return [anim("hall", `descend${floor + 1}`, 0, 0, false)];
}

/** A chest opens between floors and the three items on offer (their art) rise out of it into a row. */
export function chestFront(items: readonly string[]): Element[] {
  return [anim("loot", "loot", 0, 0, false), ...items.map((item, slot) => anim(`rise${slot}`, `rise_${item}_${slot}`, 0, 0, false, 1))];
}

/** The one-line map under the hall: rooms behind (dim), the one walked to (white), the next (its kind's color). */
function mapRow(rooms: readonly Room[], at: number): Element[] {
  const frame: Element[] = [];
  for (let i = 0; i < ROOMS; i += 1) {
    let color = MAP_DARK;
    if (i < at) color = MAP_BEHIND;
    else if (i === at) color = WHITE;
    else if (i === at + 1) color = KIND_COLORS[rooms[i].kind];
    frame.push(box(`m${i}`, blockX(i), 13, 4, 2, color));
  }
  return frame;
}

// ---------------------------------------------------------------- the back display

const BACK_RIGHT = 148;

function backText(id: string, value: string, font: Font, color: string, x: number, y: number, align: Align = "top_left"): Element {
  return { id, type: "text", display: "back", text: value, font, color, x, y, align };
}

function backLine(id: string, value: string, font: Font, color: string, x: number, y: number): Element {
  return {
    id, type: "text", display: "back", text: value, font, color, x, y, align: "top_left",
    width: BACK_RIGHT - x, scroll_rate: 900, scroll_start_delay: 1200, scroll_repeat_delay: 2000,
  };
}

function backBox(id: string, x: number, y: number, width: number, height: number, color: string): Element {
  return { id, type: "rectangle", display: "back", x, y, width, height, fill: "solid", fill_colors: [color], border_width: 0, align: "top_left" };
}

const KIND_WORDS: Record<Room["kind"], string> = {
  foe: "a foe", dragon: "the dragon!", trap: "a trap", chest: "a chest", fountain: "a fountain", camp: "a campfire", trader: "a trader",
  door: "a locked door",
};

/** The items picked, for the back display: "Items: sword, shield", or "" before any. */
function giftWords(perks: readonly Perk[]): string {
  if (perks.length === 0) return "";
  return `Items: ${perks.map((perk) => (GIFTS.find((g) => g.id === perk)?.name ?? "").toLowerCase()).join(", ")}`;
}

export interface SheetView {
  readonly rooms: readonly Room[];
  readonly at: number;
  readonly hero: Hero;
  readonly easy: boolean;
  readonly perks: readonly Perk[];
  /** Today's dungeon: said in the title. */
  readonly daily: boolean;
  /** Under the map: what the chosen choice does, or what is going on. */
  readonly tip: string;
  readonly log: readonly string[];
  readonly help: Help;
}

/**
 * The help at the foot of the back display, in the shared format of every app: presses and turns on the first line
 * (Start/Pause first), Back on the second. Small capitals in rows 67 to 71 and 74 to 78. Widths checked at build time
 * (tools/text_width.py): the widest line is 138 of the 144 px left of the status bar.
 */
export type Help = readonly [string, string];
const HELP_Y: readonly [number, number] = [65, 72];

export const MENU_HELP: Help = ["START: GO   OK: GO   TURN: PICK", "BACK: LEAVE"];
export const TIPS_HELP: Help = ["START: NEXT   OK: NEXT   TURN: NEXT", "BACK: END TIPS"];
export const CONFIRM_HELP: Help = ["START: YES", "BACK: NO"];
export const ROOM_HELP: Help = ["START: DO IT   OK: DO IT   TURN: PICK", "BACK: MENU"];
export const WAIT_HELP: Help = ["START: SKIP   OK: SKIP   TURN: SKIP", "BACK: MENU"];
export const END_HELP: Help = ["START: MENU   OK: MENU   TURN: MENU", "BACK: MENU"];
export const GIFT_HELP: Help = ["START: TAKE   OK: TAKE   TURN: PICK", "BACK: MENU"];

function helpLines(help: Help): Element[] {
  return [backText("b_help", help[0], "small", DIM, 4, HELP_Y[0]), backText("b_help2", help[1], "small", DIM, 4, HELP_Y[1])];
}

/** Hearts, potions and bombs, then keys and the shield's hits when there are any: the spacing narrows to fit. */
function statLine(hero: Hero): string {
  const parts = [`Hearts ${hero.hearts} of ${MAX_HEARTS}`, `Potions ${hero.potions}`, `Bombs ${hero.bombs}`];
  if (hero.keys > 0) parts.push(`Keys ${hero.keys}`);
  if (hero.shield > 0) parts.push(`Shield ${hero.shield}`);
  return parts.join(parts.length > 3 ? "  " : "   ");
}

export function sheetBack(view: SheetView): Element[] {
  const hero = view.hero;
  const floor = Math.floor(view.at / ROOMS_PER_FLOOR);
  const frame: Element[] = [
    backText("b_title", `${view.daily ? "Today's dungeon" : `Floor ${floor + 1}`}, room ${view.at + 1} of ${ROOMS}`, "small", WHITE, 4, 2),
    backText("b_right", `${hero.gold} gold`, "small", GOLD, BACK_RIGHT, 2, "top_right"),
    backBox("b_rule", 4, 12, BACK_RIGHT - 4, 1, FAINT),
    backLine("b_stat", statLine(hero), "small", SOFT, 4, 14),
  ];
  // The map: 9x6 blocks, 11 apart, 6 more between floors; the room the hero is in is white with a mark over it.
  for (let i = 0; i < ROOMS; i += 1) {
    const x = 4 + i * 11 + Math.floor(i / ROOMS_PER_FLOOR) * 6;
    let color = FAINT;
    if (i < view.at) color = "#FFFFFF60";
    else if (i === view.at) color = WHITE;
    else if (i === view.at + 1) color = "#FFFFFFA0";
    frame.push(backBox(`b_m${i}`, x, 26, 9, 6, color));
    if (i === view.at) frame.push(backBox("b_you", x + 3, 23, 3, 2, WHITE));
  }
  const ahead = view.at + 1 < ROOMS ? `Next room: ${KIND_WORDS[view.rooms[view.at + 1].kind]}` : "The last room.";
  const gifts = giftWords(view.perks);
  frame.push(backLine("b_next", ahead + (gifts !== "" ? `   ${gifts}.` : "") + (view.easy ? "   Easier rolls." : ""), "small", SOFT, 4, 33));
  frame.push(backLine("b_tip", view.tip, "small", WHITE, 4, 43));
  // The last roll, and the controls. BUSY's guidelines keep the tiny font off the back display: it reads poorly there.
  const last = view.log[view.log.length - 1];
  if (last !== undefined) frame.push(backLine("b_l0", last, "small", SOFT, 4, 53));
  frame.push(...helpLines(view.help));
  return frame;
}

/** The menu's sheet with TODAY'S DUNGEON chosen: what it is, and today's best gold (0: none yet today). `waiting`: the
 * line about a run waiting to CONTINUE, or "". */
export function todayBack(best: number, waiting: string, help: Help): Element[] {
  return [
    backText("b_title", "Today's dungeon", "small", WHITE, 4, 3),
    backBox("b_rule", 4, 14, BACK_RIGHT - 4, 1, FAINT),
    backText("b_r0", "The same rooms for everyone today.", "small", SOFT, 4, 18),
    backText("b_r1", best > 0 ? `Today's best: ${best} gold` : "No run yet today.", "small", best > 0 ? GOLD : SOFT, 4, 29),
    backText("b_r2", "A new dungeon at midnight.", "small", SOFT, 4, 40),
    backText("b_r3", waiting, "small", WHITE, 4, 53),
    ...helpLines(help),
  ];
}

/** The menu's sheet: the record, and the line about a run waiting to CONTINUE ("" when none). */
export function menuBack(record: Best, waiting: string, help: Help): Element[] {
  return [
    backText("b_title", "One-Line Dungeon", "small", WHITE, 4, 3),
    backBox("b_rule", 4, 14, BACK_RIGHT - 4, 1, FAINT),
    backText("b_r0", record.runs === 0 ? "Twelve rooms. One dragon." : `Record: ${record.best} gold`, "small", SOFT, 4, 18),
    backText("b_r1", record.runs === 0 ? "Pick, roll, and go deeper." : `Dragons beaten: ${record.wins} in ${record.runs} ${record.runs === 1 ? "run" : "runs"}`, "small", SOFT, 4, 29),
    backText("b_r2", record.runs === 0 ? "" : `Deepest room: ${record.deepest} of ${ROOMS}`, "small", SOFT, 4, 40),
    backText("b_r3", waiting, "small", WHITE, 4, 53),
    ...helpLines(help),
  ];
}

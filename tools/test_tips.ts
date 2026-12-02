// Every tip fits its room, measured with the BUSY Bar's own font widths (busy-lib's font maps): a tip about a button
// has 56 px beside the button's picture (x 15 to x 70, leaving the 1 px right margin); a plain tip has 70 px.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { BUTTON_BLUE, advance, buttonLine, controlParts } from "../src/buttons.ts";
import { CARDS } from "../src/hints.ts";

/** Advance of each printable letter in a font, from busy-lib's font map. */
function widths(font: string): Map<string, number> {
  const path = new URL(`../node_modules/@busy-app/busy-lib/dist/Utils/font/maps/${font}.json`, import.meta.url);
  const raw = JSON.parse(readFileSync(path, "utf8")).fonts[font] as { runs: number[]; firstCode: number; fallback: number[] };
  const ranges: [number, number, number][] = [];
  let prev = raw.firstCode;
  for (let i = 0; i < raw.runs.length; i += 5) {
    const first = prev + raw.runs[i];
    const last = first + raw.runs[i + 1];
    ranges.push([first, last, raw.runs[i + 2]]);
    prev = last;
  }
  const table = new Map<string, number>();
  for (let code = 32; code < 127; code += 1) {
    const hit = ranges.find(([a, b]) => a <= code && code <= b);
    table.set(String.fromCharCode(code), hit ? hit[2] : raw.fallback[0]);
  }
  return table;
}

const SMALL = widths("small");
const width = (text: string): number => (text === "" ? 0 : [...text].reduce((sum, letter) => sum + (SMALL.get(letter) ?? 0), 0) - 1);

test("every tip fits beside its button picture, or across the card when it has none", () => {
  for (const card of CARDS) {
    const room = card.button === null ? 70 : 56;
    for (const words of [card.control, card.effect]) assert.ok(width(words) <= room, `"${words}" is ${width(words)} px of ${room}`);
  }
});

test("every tip that names a control shows that control's picture", () => {
  const named: Record<string, string> = { Turn: "turn", "Press Start": "start", "Press OK": "ok", Back: "back" };
  for (const card of CARDS) if (card.control in named) assert.equal(card.button, named[card.control], card.control);
});

test("the buttons' width table matches the bar's font map", () => {
  for (let code = 32; code < 127; code += 1) {
    const letter = String.fromCharCode(code);
    assert.equal(advance(letter), SMALL.get(letter), `"${letter}"`);
  }
});

/** Every front line that names a control: the tips, the erase question, and the start screen's three entries. */
const scene = readFileSync(new URL("../src/scene.ts", import.meta.url), "utf8");
const FRONT_LINES: [string, string, number][] = [
  ...CARDS.flatMap((card): [string, string, number][] => [
    [card.control, "#FFFFFFFF", card.button === null ? 1 : 15],
    [card.effect, "#FFFFFFB0", card.button === null ? 1 : 15],
  ]),
  ["Start: yes  Back: no", "#FFFFFFB0", 1],
  ["Start: new run", "#FFFFFFFF", 19],
  ["Start: continue", "#FFFFFFFF", 19],
  ["Start: daily run", "#FFFFFFFF", 19],
];

test("every control's name on the front is drawn in button blue, the rest in the line's colour, with no gap", () => {
  for (const value of ["Start: yes  Back: no", "Start: new run", "Start: continue", "Start: daily run"]) assert.ok(scene.includes(`"${value}"`), `scene.ts still says "${value}"`);
  let named = 0;
  for (const [value, color, x] of FRONT_LINES) {
    const parts = buttonLine("t", value, color, x, 0, "top_left") as (Record<string, unknown> & { text: string; color: string; x: number })[];
    const controls = controlParts(value).filter((p) => p.control).map((p) => p.text);
    named += controls.length;
    for (const part of parts) {
      assert.equal(part.color, controls.includes(part.text) ? BUTTON_BLUE : color, `"${part.text}" in "${value}"`);
      assert.equal(part.x, x + advance(value.slice(0, value.indexOf(part.text))), `"${part.text}" in "${value}" lines up`);
    }
    assert.equal(parts.map((p) => p.text).join("").replace(/ /g, ""), value.replace(/ /g, ""), `"${value}" whole`);
    assert.ok(width(value) <= (x === 15 ? 56 : 72 - x - 1), `"${value}" fits`);
  }
  // Turn, Start, OK, Back on the tips; Start and Back on the question; Start on each of the start screen's entries.
  assert.equal(named, 9);
});

test("no game word on the front is taken for a control's name", () => {
  // Words the front shows that are not about controls: the gifts, the foes, the rooms' choices and results.
  const game = readFileSync(new URL("../src/game.ts", import.meta.url), "utf8");
  const words = [...game.matchAll(/(?:name|says|label|top|bottom): [`"]([^`"]+)[`"]/g)].map((m) => m[1]);
  assert.ok(words.length > 30, `found ${words.length} words`);
  for (const value of words) assert.equal(controlParts(value).filter((p) => p.control).length, 0, `"${value}" would be drawn in blue`);
});

test("every help line on the back fits left of the status bar (144 px)", () => {
  const views = readFileSync(new URL("../src/views.ts", import.meta.url), "utf8");
  const lines = [...views.matchAll(/_HELP: Help = \["([^"]*)", "([^"]*)"\]/g)].flatMap((m) => [m[1], m[2]]);
  assert.ok(lines.length >= 14, `found ${lines.length} lines`);
  for (const line of lines) assert.ok(width(line) <= 144, `"${line}" is ${width(line)} px`);
});

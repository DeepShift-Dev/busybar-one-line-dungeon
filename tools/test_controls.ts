// The controls (src/input.ts) and the tips (src/hints.ts), away from the bar.
//
//   "$HOME/Applications/BUSY Bar Emulator.app/Contents/Resources/node/bin/node" --test tools/test_controls.ts
import assert from "node:assert/strict";
import { test } from "node:test";
import { CARDS, CARD_MS, TURN_GUARD_MS, createHints } from "../src/hints.ts";
import { decode, stepCursor } from "../src/input.ts";

test("a press held a moment too long counts like a click; press, repeat and release count for nothing", () => {
  for (const key of ["start", "ok"]) {
    assert.deepEqual(decode({ key, action: "short" }), { kind: "go", key });
    assert.deepEqual(decode({ key, action: "long" }), { kind: "go", key });
    for (const action of ["press", "repeat", "release"]) assert.equal(decode({ key, action }), null);
  }
  assert.deepEqual(decode({ key: "back", action: "long" }), { kind: "back" });
  assert.equal(decode({ key: "back", action: "repeat" }), null);
  assert.deepEqual(decode({ key: "encoder", delta: -1 }), { kind: "turn", delta: -1 });
});

test("the cursor stays within the list", () => {
  assert.equal(stepCursor(0, -1, 3), 0);
  assert.equal(stepCursor(2, 1, 3), 2);
  assert.equal(stepCursor(1, 1, 3), 2);
});

/** Hints with a clock the test moves by hand; timers are real but long, so they never fire during a test. */
function harness() {
  let clock = 1000;
  let done = 0;
  const hints = createHints(() => undefined, () => (done += 1), CARDS, () => clock);
  return { hints, tick: (ms: number) => (clock += ms), done: () => done };
}

test("each press moves on one card and nothing else; the last card ends them and marks them seen", () => {
  const h = harness();
  h.hints.start();
  assert.equal(h.hints.card, CARDS[0]);
  for (let i = 1; i < CARDS.length; i += 1) {
    h.hints.step(false);
    assert.equal(h.hints.card, CARDS[i]);
  }
  assert.equal(h.done(), 0);
  h.hints.step(false);
  assert.equal(h.hints.card, null);
  assert.equal(h.done(), 1);
});

test("a wheel turn counts once in 0.6 s", () => {
  const h = harness();
  h.hints.start();
  h.tick(TURN_GUARD_MS - 1);
  h.hints.step(true);
  assert.equal(h.hints.card, CARDS[0]);
  h.tick(1);
  h.hints.step(true);
  assert.equal(h.hints.card, CARDS[1]);
  h.hints.step(true);
  assert.equal(h.hints.card, CARDS[1]);
});

test("Back puts the tips away and marks them seen; closing the app mid-cards does not", () => {
  const a = harness();
  a.hints.start();
  a.hints.end();
  assert.equal(a.hints.card, null);
  assert.equal(a.done(), 1);
  const b = harness();
  b.hints.start();
  b.hints.step(false);
  b.hints.close();
  assert.equal(b.hints.card, null);
  assert.equal(b.done(), 0);
});

test("the cards time out by themselves", { timeout: CARD_MS * CARDS.length + 2000 }, async () => {
  let done = 0;
  const hints = createHints(() => undefined, () => (done += 1));
  hints.start();
  await new Promise((resolve) => setTimeout(resolve, CARD_MS + 100));
  assert.equal(hints.card, CARDS[1]);
  hints.close();
  assert.equal(done, 0);
});

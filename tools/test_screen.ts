// Checks the screen helper (src/screen.ts) against a stand-in for the bar's displays, including the refusals of
// firmware 1.5.1, which answers 409 to every draw and clear while a BUSY or custom timer runs. No BUSY Bar is needed:
//
//   "$HOME/Applications/BUSY Bar Emulator.app/Contents/Resources/node/bin/node" --test tools/test_screen.ts
import assert from "node:assert/strict";
import { mock, test } from "node:test";
import { MAX_ELEMENTS, OFF_X, RETRY_MS, createScreen, type Displays, type Element } from "../src/screen.ts";

/** Lets the screen's pending promises run. */
const settle = (): Promise<void> => new Promise((done) => setImmediate(done));

/** A stand-in for the bar: what it shows, every call made, and a switch that makes it refuse like 1.5.1. */
function fakeBar() {
  const showing = new Map<string, string>();
  const calls: string[] = [];
  /** The elements of every draw request, in order. */
  const draws: Element[][] = [];
  const bar = {
    held: false,
    calls,
    draws,
    showing,
    displays: {
      async DisplayDraw(params) {
        calls.push(`draw ${(params.elements ?? []).map((e) => e.id).join(",")}`);
        draws.push([...(params.elements ?? [])]);
        if (bar.held) throw new Error("Not drawn due to low priority");
        for (const e of params.elements ?? []) showing.set(e.id, JSON.stringify(e));
      },
      async DisplayClear(params = {}) {
        calls.push(params.element_ids ? `clear ${params.element_ids.join(",")}` : "clear all");
        if (bar.held) throw new Error("not cleared due to low priority");
        if (params.element_ids) for (const id of params.element_ids) showing.delete(id);
        else showing.clear();
      },
    } satisfies Displays,
  };
  return bar;
}

const text = (id: string, words: string): Element =>
  ({ id, type: "text", text: words, x: 0, y: 0, font: "small", color: "#FFFFFFFF", display: "front" }) as Element;

test("only changed elements are sent; gone ones are moved off in the same request, then cleared", async () => {
  const bar = fakeBar();
  const screen = createScreen("app", bar.displays, () => assert.fail("nothing to report"));
  screen.show([text("a", "one"), text("b", "two")]);
  await settle();
  screen.show([text("a", "one"), text("c", "three")]);
  await settle();
  // One request swaps the screen: the new element and the old one moved off, as it was but for x; no clear before it.
  assert.deepEqual(bar.calls, ["draw a,b", "draw b,c", "clear b"]);
  const away = bar.draws[1].find((e) => e.id === "b") as Element & { x: number; text: string; type: string };
  assert.equal(away.x, OFF_X);
  assert.equal(away.type, "text");
  assert.equal(away.text, "two");
  assert.deepEqual([...bar.showing.keys()].sort(), ["a", "c"]);
  screen.close();
});

test("a BUSY session's refusals are not reported, and the newest frame is shown when it ends", async () => {
  mock.timers.enable({ apis: ["setTimeout"] });
  try {
    const bar = fakeBar();
    const reports: unknown[] = [];
    const screen = createScreen("app", bar.displays, (err) => reports.push(err));
    screen.show([text("a", "before")]);
    await settle();

    bar.held = true;
    screen.show([text("a", "during 1")]);
    await settle();
    screen.show([text("a", "during 2")]); // waits for the retry: no request while one is due
    await settle();
    assert.equal(bar.calls.length, 2, "one refused draw, then a wait");
    mock.timers.tick(RETRY_MS);
    await settle();
    assert.equal(bar.calls.at(-1), "clear all", "the retry starts with a clear, which is refused too");

    bar.held = false;
    screen.show([text("a", "after"), text("b", "new")]);
    await settle();
    mock.timers.tick(RETRY_MS);
    await settle();
    assert.deepEqual(bar.calls.slice(-2), ["clear all", "draw a,b"]);
    assert.match(bar.showing.get("a") ?? "", /after/);
    assert.equal(reports.length, 0);

    // Back to normal: changes go at once again.
    screen.show([text("a", "after"), text("b", "newer")]);
    await settle();
    assert.equal(bar.calls.at(-1), "draw b");
    screen.close();
  } finally {
    mock.timers.reset();
  }
});

test("a refused clear after Back leaves nothing stuck", async () => {
  mock.timers.enable({ apis: ["setTimeout"] });
  try {
    const bar = fakeBar();
    const screen = createScreen("app", bar.displays, () => assert.fail("nothing to report"));
    screen.show([text("a", "gold")]);
    await settle();
    bar.held = true;
    screen.reset();
    screen.show([text("a", "gold")]);
    await settle();
    assert.equal(bar.calls.at(-1), "clear all");
    bar.held = false;
    mock.timers.tick(RETRY_MS);
    await settle();
    assert.deepEqual(bar.calls.slice(-2), ["clear all", "draw a"]);
    screen.close();
  } finally {
    mock.timers.reset();
  }
});

test("any other failure is reported once, not once a frame", async () => {
  mock.timers.enable({ apis: ["setTimeout"] });
  try {
    const bar = fakeBar();
    let broken = true;
    const reports: unknown[] = [];
    const displays: Displays = {
      DisplayDraw: (params) => (broken ? Promise.reject(new Error("Elements number limit exceeded")) : bar.displays.DisplayDraw(params)),
      DisplayClear: (params) => bar.displays.DisplayClear(params),
    };
    const screen = createScreen("app", displays, (err) => reports.push(err));
    screen.show([text("a", "x")]);
    await settle();
    for (let i = 0; i < 3; i++) {
      mock.timers.tick(RETRY_MS);
      await settle();
    }
    assert.equal(reports.length, 1);
    broken = false;
    mock.timers.tick(RETRY_MS);
    await settle();
    assert.ok(bar.showing.has("a"));
    screen.close();
  } finally {
    mock.timers.reset();
  }
});

test("a request overtaken by Back is retried at once, quietly", async () => {
  const bar = fakeBar();
  let first = true;
  let screen: ReturnType<typeof createScreen>;
  const displays: Displays = {
    async DisplayDraw(params) {
      if (first) {
        first = false;
        screen.reset(); // Back arrives while the draw is on its way, and the bar refuses it
        throw new Error("one of element_ids is non-existent");
      }
      return bar.displays.DisplayDraw(params);
    },
    DisplayClear: (params) => bar.displays.DisplayClear(params),
  };
  screen = createScreen("app", displays, () => assert.fail("nothing to report"));
  screen.show([text("a", "x")]);
  await settle();
  await settle();
  assert.deepEqual(bar.calls, ["clear all", "draw a"]);
  screen.close();
});

test("nothing is sent after close, not even a due retry", async () => {
  mock.timers.enable({ apis: ["setTimeout"] });
  try {
    const bar = fakeBar();
    bar.held = true;
    const screen = createScreen("app", bar.displays, () => {});
    screen.show([text("a", "x")]);
    await settle();
    const before = bar.calls.length;
    screen.close();
    mock.timers.tick(RETRY_MS * 3);
    await settle();
    assert.equal(bar.calls.length, before);
  } finally {
    mock.timers.reset();
  }
});

test("a big frame goes in requests of at most MAX_ELEMENTS, the elements going away in the first", async () => {
  const bar = fakeBar();
  const screen = createScreen("app", bar.displays, () => assert.fail("nothing to report"));
  screen.show([text("old", "x")]);
  await settle();
  screen.show(Array.from({ length: 45 }, (_, i) => text(`n${i}`, String(i))));
  await settle();
  const sizes = bar.draws.slice(1).map((d) => d.length);
  assert.deepEqual(sizes, [MAX_ELEMENTS, MAX_ELEMENTS, 6]);
  assert.equal(bar.draws[1][0].id, "old");
  assert.equal(bar.calls.at(-1), "clear old");
  screen.close();
});

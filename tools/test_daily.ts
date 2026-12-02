// Today's dungeon (src/daily.ts): the seed from the date, and today's best gold.
//
//   "$HOME/Applications/BUSY Bar Emulator.app/Contents/Resources/node/bin/node" --test tools/test_daily.ts
import assert from "node:assert/strict";
import { test } from "node:test";
import { afterRun, bestOn, dailyRun, dayOf, seedOf } from "../src/daily.ts";

const layout = (day: string): string => JSON.stringify(dailyRun(day, false).rooms);

test("the day is written YYYY-MM-DD in the bar's own time zone", () => {
  assert.equal(dayOf(new Date(2026, 10, 28, 23, 59)), "2026-11-28");
  assert.equal(dayOf(new Date(2026, 0, 5, 0, 0)), "2026-01-05");
});

test("the same date gives the same dungeon", () => {
  assert.equal(seedOf("2026-11-28"), seedOf("2026-11-28"));
  assert.equal(layout("2026-11-28"), layout("2026-11-28"));
  // Easier rolls change the numbers to roll, not the rooms: a family can still compare.
  assert.equal(JSON.stringify(dailyRun("2026-11-28", true).rooms), layout("2026-11-28"));
  assert.equal(dailyRun("2026-11-28", false).day, "2026-11-28");
});

test("the next day gives a different dungeon, all year", () => {
  const start = new Date(2026, 0, 1);
  let last = layout(dayOf(start));
  for (let i = 1; i <= 366; i += 1) {
    const day = dayOf(new Date(2026, 0, 1 + i));
    const next = layout(day);
    assert.notEqual(next, last, `${day} has the same rooms as the day before`);
    last = next;
  }
});

test("today's best starts from nothing on a new day", () => {
  const saved = { day: "2026-11-27", gold: 30 };
  assert.equal(bestOn(saved, "2026-11-27"), 30);
  assert.equal(bestOn(saved, "2026-11-28"), 0);
  assert.equal(bestOn(null, "2026-11-28"), 0);
});

test("a better run of today's dungeon becomes today's best; a worse one does not", () => {
  const first = afterRun(null, "2026-11-28", "2026-11-28", 12);
  assert.deepEqual(first, { keep: { day: "2026-11-28", gold: 12 }, best: true });
  const worse = afterRun(first.keep, "2026-11-28", "2026-11-28", 9);
  assert.equal(worse.best, false);
  assert.deepEqual(worse.keep, { day: "2026-11-28", gold: 12 });
  const tie = afterRun(first.keep, "2026-11-28", "2026-11-28", 12);
  assert.equal(tie.best, false);
  const better = afterRun(first.keep, "2026-11-28", "2026-11-28", 20);
  assert.deepEqual(better, { keep: { day: "2026-11-28", gold: 20 }, best: true });
});

test("yesterday's best is beaten by any gold today, and nothing at all is not a best", () => {
  const saved = { day: "2026-11-27", gold: 40 };
  assert.deepEqual(afterRun(saved, "2026-11-28", "2026-11-28", 3), { keep: { day: "2026-11-28", gold: 3 }, best: true });
  assert.equal(afterRun(null, "2026-11-28", "2026-11-28", 0).best, false);
});

test("yesterday's dungeon finished after midnight does not count for today", () => {
  const saved = { day: "2026-11-28", gold: 5 };
  assert.deepEqual(afterRun(saved, "2026-11-28", "2026-11-27", 50), { keep: saved, best: false });
});

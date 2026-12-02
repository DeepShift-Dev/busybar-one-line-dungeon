// Today's dungeon: the same twelve rooms for everyone on the same day, so a family can compare their gold. The rooms
// come from the date in the bar's time zone; the dice still roll freely. Today's best gold is kept beside the record
// and starts again from nothing on a new day. Pure: no device, no storage.
import { makeRng, newRun, type Run } from "./game.ts";

/** The day as "YYYY-MM-DD", in the bar's time zone (the app's Date uses it). */
export function dayOf(date: Date): string {
  const pad = (n: number): string => (n < 10 ? `0${n}` : String(n));
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** A seed from the day: the same day always gives the same number, and days next to each other far apart. */
export function seedOf(day: string): number {
  // FNV-1a over the letters, then one more mix so neighbouring days spread across the whole range.
  let h = 0x811c9dc5;
  for (let i = 0; i < day.length; i += 1) {
    h ^= day.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  h ^= h >>> 16;
  h = Math.imul(h, 0x45d9f3b) >>> 0;
  h ^= h >>> 16;
  return h >>> 0;
}

/** Today's dungeon, at its start. */
export function dailyRun(day: string, easy: boolean): Run {
  return newRun(makeRng(seedOf(day)), easy, day);
}

/** Today's best gold as saved: the day it belongs to and the gold. */
export interface DayBest {
  readonly day: string;
  readonly gold: number;
}

/** The best gold for `today`: what was saved for that day, or 0 when it was saved on another day (or never). */
export function bestOn(saved: DayBest | null, today: string): number {
  return saved !== null && saved.day === today ? saved.gold : 0;
}

/**
 * A run of today's dungeon ended with `gold`: the best to keep, and whether it beat today's best. A run of another
 * day's dungeon (left waiting past midnight) does not count for today.
 */
export function afterRun(saved: DayBest | null, today: string, runDay: string, gold: number): { readonly keep: DayBest | null; readonly best: boolean } {
  const before = bestOn(saved, today);
  if (runDay !== today || gold <= before) return { keep: saved !== null && saved.day === today ? saved : null, best: false };
  return { keep: { day: today, gold }, best: true };
}

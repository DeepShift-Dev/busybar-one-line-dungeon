// What the app remembers between launches: the record, the run in progress (so Back can pause it), and whether
// the first launch's tips were shown. progress.ts writes the run at the start, at every room, after each choice (at
// most every 2 s), on Back and at the end, so a run survives the bar closing the app.
import type { DayBest } from "./daily.ts";
import type { Kind, Perk, Room, Run } from "./game.ts";
import { LOG_LINES, MAX_HEARTS, ROOMS } from "./game.ts";

const RECORD = "record";
const RUN = "run";
const HINT = "hint";
const TODAY = "today";

export interface Best {
  /** The most gold any run ended with, won or lost. */
  best: number;
  wins: number;
  runs: number;
  /** The deepest room reached, from 1; 0 before any run. */
  deepest: number;
}

/**
 * The saved run's layout; a run saved in another layout is not loaded. Keys, gifts, the lucky streak and a woken
 * mimic were added later as fields of their own, read as none when missing, so an older saved run still loads.
 */
const RUN_VERSION = 1;

/** New kinds go at the end: a kind is saved as its place in this list. */
const KINDS: readonly Kind[] = ["foe", "dragon", "trap", "chest", "fountain", "camp", "trader", "door"];
/** Items saved as one letter each, in the order they were picked. */
const PERK_LETTERS: Record<string, Perk> = { s: "sword", b: "boots", h: "hearts", d: "shield", p: "potions", m: "bombs" };
const LETTER_OF: Record<Perk, string> = { sword: "s", boots: "b", hearts: "h", shield: "d", potions: "p", bombs: "m" };

function count(value: unknown, most: number): number {
  const n = Number(value);
  return Number.isFinite(n) ? Math.min(most, Math.max(0, Math.round(n))) : 0;
}

export function loadRecord(): Best {
  try {
    const text = localStorage.getItem(RECORD);
    if (text === null) return { best: 0, wins: 0, runs: 0, deepest: 0 };
    const saved = JSON.parse(text) as { b?: unknown; w?: unknown; r?: unknown; d?: unknown };
    return { best: count(saved.b, 9999), wins: count(saved.w, 99999), runs: count(saved.r, 99999), deepest: count(saved.d, ROOMS) };
  } catch {
    return { best: 0, wins: 0, runs: 0, deepest: 0 };
  }
}

export function saveRecord(record: Best): void {
  localStorage.setItem(RECORD, JSON.stringify({ b: record.best, w: record.wins, r: record.runs, d: record.deepest }));
}

/** The run as saved: rooms as "kind index:ref" numbers, the hero, and where they are. */
export function saveRun(run: Run): void {
  const saved = {
    v: RUN_VERSION,
    m: run.rooms.map((room) => KINDS.indexOf(room.kind) * 10 + room.ref),
    a: run.at,
    h: [run.hero.hearts, run.hero.potions, run.hero.bombs, run.hero.gold, run.hero.keys, run.hero.shield],
    x: run.dragonHits,
    c: run.cleared ? 1 : 0,
    e: run.easy ? 1 : 0,
    y: run.day ?? "",
    p: run.perks.map((perk) => LETTER_OF[perk]).join(""),
    k: run.streak,
    w: run.awake ? 1 : 0,
    l: run.log,
  };
  localStorage.setItem(RUN, JSON.stringify(saved));
}

/** The paused run, or null when there is none or it does not make sense. */
export function loadRun(): Run | null {
  try {
    const text = localStorage.getItem(RUN);
    if (text === null || text === "") return null;
    const saved = JSON.parse(text) as { v?: unknown; m?: unknown; a?: unknown; h?: unknown; x?: unknown; c?: unknown; e?: unknown; y?: unknown; p?: unknown; k?: unknown; w?: unknown; l?: unknown };
    if (saved.v !== RUN_VERSION || !Array.isArray(saved.m) || saved.m.length !== ROOMS || !Array.isArray(saved.h) || saved.h.length < 4) return null;
    const rooms: Room[] = [];
    for (const n of saved.m as unknown[]) {
      const value = Number(n);
      const kind = KINDS[Math.floor(value / 10)];
      const ref = value % 10;
      // Every foe and trap list has three entries.
      if (!Number.isInteger(value) || kind === undefined || ref > 2) return null;
      rooms.push({ kind, ref });
    }
    // The dragon is in the last room and only there.
    if (rooms.findIndex((room) => room.kind === "dragon") !== ROOMS - 1) return null;
    const h = saved.h as unknown[];
    const hearts = count(h[0], MAX_HEARTS);
    if (hearts === 0) return null;
    const at = count(saved.a, ROOMS - 1);
    const perks = (typeof saved.p === "string" ? saved.p : "").split("").map((letter) => PERK_LETTERS[letter]).filter((perk): perk is Perk => perk !== undefined).slice(0, 2);
    const log = Array.isArray(saved.l) ? (saved.l as unknown[]).filter((s): s is string => typeof s === "string").slice(-LOG_LINES) : [];
    return {
      rooms,
      at,
      hero: { hearts, potions: count(h[1], 99), bombs: count(h[2], 99), gold: count(h[3], 9999), keys: count(h[4], 99), shield: count(h[5], 9) },
      dragonHits: count(saved.x, 2),
      cleared: saved.c === 1,
      easy: saved.e === 1,
      day: typeof saved.y === "string" && /^\d{4}-\d{2}-\d{2}$/.test(saved.y) ? saved.y : null,
      perks,
      streak: count(saved.k, 2),
      // Only a chest can be a woken mimic.
      awake: saved.w === 1 && rooms[at].kind === "chest" && rooms[at].ref === 1,
      log,
    };
  } catch {
    return null;
  }
}

export function dropRun(): void {
  localStorage.setItem(RUN, "");
}

export function hintSeen(): boolean {
  try {
    return localStorage.getItem(HINT) !== null;
  } catch {
    return true;
  }
}

export function markHintSeen(): void {
  localStorage.setItem(HINT, "1");
}

/** Today's best gold as saved, with its day; null when none was saved. */
export function loadDayBest(): DayBest | null {
  try {
    const text = localStorage.getItem(TODAY);
    if (text === null || text === "") return null;
    const saved = JSON.parse(text) as { d?: unknown; g?: unknown };
    return typeof saved.d === "string" ? { day: saved.d, gold: count(saved.g, 9999) } : null;
  } catch {
    return null;
  }
}

export function saveDayBest(best: DayBest): void {
  localStorage.setItem(TODAY, JSON.stringify({ d: best.day, g: best.gold }));
}

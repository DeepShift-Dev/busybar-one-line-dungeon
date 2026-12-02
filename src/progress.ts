// The record and the run in play, and when they are written to the bar's flash: at the start of a run, at every room,
// after every choice (the first at once, then at most every 2 s), on Back, and when a run ends; and whether the first launch's hints were shown. A failed write is reported and the
// game goes on.
import { afterRun, bestOn, dayOf } from "./daily.ts";
import type { Run } from "./game.ts";
import { dead, won } from "./game.ts";
import type { Ending } from "./state.ts";
import { createTimer } from "./timer.ts";
import type { Best } from "./store.ts";
import { dropRun, hintSeen as hintsSeen, loadDayBest, loadRecord, loadRun, markHintSeen, saveDayBest, saveRecord, saveRun } from "./store.ts";

export interface Progress {
  readonly record: Best;
  /** The run in play or waiting to CONTINUE; null when there is none. */
  readonly run: Run | null;
  /** Today's date ("2026-11-28") in the bar's time zone, and today's best gold in today's dungeon. */
  today(): string;
  todayBest(): number;
  /** Counts a new run and keeps it. */
  begin(run: Run): void;
  /** The hero reached a room (from 0): the deepest room may grow; the run is kept. */
  reach(run: Run): void;
  /**
   * Something happened in the room (a roll, a potion, a purchase): the run is kept, so an app closed from outside loses
   * nothing. The first change is written at once, then at most every 2 s while changes go on.
   */
  keep(run: Run): void;
  /** Leaving a run for the menu or the app: an ended one goes into the record, any other is kept. */
  putAway(): void;
  /** Writes the run's end into the record and forgets the run. */
  finish(run: Run): Ending;
  /** Whether the first launch's hint cards were shown; marks them shown. */
  hintsSeen(): boolean;
  hintsDone(): void;
}

export function createProgress(report: (err: unknown) => void): Progress {
  const record = loadRecord();
  let current: Run | null = loadRun();
  let dayBest = loadDayBest();
  const today = (): string => dayOf(new Date());

  const safely = (write: () => void): void => {
    try {
      write();
    } catch (err) {
      report(err);
    }
  };
  /** At most one write of the run in this long, after the first. */
  const KEEP_MS = 2000;
  const keepTimer = createTimer();
  let keptAt = -KEEP_MS;
  const write = (run: Run): void => {
    keepTimer.cancel();
    keptAt = Date.now();
    safely(() => saveRun(run));
  };
  const deepen = (run: Run): void => {
    record.deepest = Math.max(record.deepest, run.at + 1);
  };

  const finish = (run: Run): Ending => {
    const victory = won(run);
    const gold = run.hero.gold;
    let best = gold > 0 && gold > record.best;
    record.best = Math.max(record.best, gold);
    deepen(run);
    if (victory) record.wins += 1;
    const day = today();
    // Today's dungeon is measured against today's best. One left waiting past midnight counts as a run of its own.
    const daily = run.day === day;
    if (run.day !== null && daily) {
      const after = afterRun(dayBest, day, run.day, gold);
      best = after.best;
      if (after.best && after.keep !== null) {
        const keep = after.keep;
        dayBest = keep;
        safely(() => saveDayBest(keep));
      }
    }
    safely(() => {
      saveRecord(record);
      dropRun();
    });
    keepTimer.cancel();
    current = null;
    return { won: victory, gold, best, room: run.at + 1, daily, today: bestOn(dayBest, day) };
  };

  return {
    record,
    get run() {
      return current;
    },
    today,
    todayBest() {
      return bestOn(dayBest, today());
    },
    begin(run) {
      current = run;
      record.runs += 1;
      deepen(run);
      safely(() => {
        saveRecord(record);
        saveRun(run);
      });
    },
    reach(run) {
      deepen(run);
      write(run);
    },
    keep(run) {
      // A run that has just ended is written into the record by finish() instead.
      if (dead(run) || won(run)) return;
      const wait = keptAt + KEEP_MS - Date.now();
      if (wait <= 0) write(run);
      else keepTimer.start(wait, () => {
        if (current === run && !dead(run) && !won(run)) write(run);
      });
    },
    putAway() {
      keepTimer.cancel();
      if (current === null) return;
      if (dead(current) || won(current)) finish(current);
      else write(current);
    },
    finish,
    hintsSeen,
    hintsDone() {
      safely(markHintSeen);
    },
  };
}

// The screen the app is on, and what that screen needs: one type per mode, so each mode carries exactly its own data.
import type { Choice, ChoiceId, Hero, Outcome, Run } from "./game.ts";

export interface Ending {
  readonly won: boolean;
  readonly gold: number;
  /** A new best gold: today's best for today's dungeon, the record's best for any other. */
  readonly best: boolean;
  /** The run was today's dungeon; `today`: today's best gold after it. */
  readonly daily: boolean;
  readonly today: number;
  /** The room the run ended in, from 1. */
  readonly room: number;
}

/** In a room, choosing. */
export interface InRoom {
  readonly mode: "room";
  readonly run: Run;
  readonly list: readonly Choice[];
  readonly pickAt: number;
  readonly nudge: number;
}

/** The die tumbles; the choice is carried out when it lands, so Back meanwhile changes nothing. */
export interface Rolling {
  readonly mode: "rolling";
  readonly run: Run;
  readonly choice: ChoiceId;
  readonly roll: number;
  readonly need: number;
}

export type State =
  /** The title at start-up: a dragon lights the app's name with its fire. Any control, or its end, goes on. */
  | { readonly mode: "title" }
  /** `nudge`: the wheel was turned past the end of the list, -1 or 1, shown for a moment; 0 otherwise. */
  | { readonly mode: "menu"; readonly cursor: number; readonly nudge: number }
  /**
   * NEW RUN or TODAY'S DUNGEON while a run waits: asks before erasing it. Only Start says yes, only Back no; OK or a
   * turn blinks the question (`blink`) so the press shows.
   */
  | { readonly mode: "confirm"; readonly daily: boolean; readonly blink: boolean }
  /** A new floor: first down the stairs in first person (`card` false), then the floor's card. */
  | { readonly mode: "floor"; readonly run: Run; readonly card: boolean }
  /** The top of floors 2 and 3: the wheel picks one of the gifts (GIFTS), Start/Pause or OK takes it. */
  | { readonly mode: "gift"; readonly run: Run; readonly at: number; readonly nudge: number }
  /** Three good rolls in a row: the bonus they brought ("+1 HEART"), shown after the roll's words. */
  | { readonly mode: "lucky"; readonly run: Run; readonly bonus: string; readonly heart: boolean }
  | { readonly mode: "walk"; readonly run: Run }
  /** The end of a walk into a foe's room: first person, the foe coming out of the dark. */
  | { readonly mode: "dive"; readonly run: Run }
  /** The chest between floors opening, the three items on offer rising out of it. */
  | { readonly mode: "chest"; readonly run: Run }
  | InRoom
  | Rolling
  /** What came of the choice. `need`: the number that had to be rolled, 0 when none. */
  | { readonly mode: "result"; readonly run: Run; readonly outcome: Outcome; readonly need: number; readonly smoke: boolean }
  /** `told`: a new record is said on the bottom line (a moment after the gold, so both are read). */
  | { readonly mode: "end"; readonly run: Run; readonly ending: Ending; readonly since: number; readonly told: boolean };

/** What the displays show of the hero: it changes when a roll is shown, not when it is made. */
export interface Shown {
  readonly hero: Hero;
  readonly log: readonly string[];
}

export function showOf(run: Run): Shown {
  return { hero: { ...run.hero }, log: [...run.log] };
}

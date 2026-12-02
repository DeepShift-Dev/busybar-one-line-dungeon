// The tips: five short cards over the menu, one control each and what it does. They follow each other by themselves;
// a control moves on one card at once and does nothing else, so no card is skipped and nothing happens by accident;
// the last card ends them, and Back puts them away and stays in the app. (After Tavern Table's hints, the shared rule.)
import type { Button } from "./buttons.ts";
import { createTimer } from "./timer.ts";

/**
 * A tip: the control on the top line, what it does below. A tip about one button shows that button's picture
 * beside the words (the shared tip layout); a tip that teaches no control (`button: null`) keeps the plain card.
 */
export interface Card {
  readonly button: Button | null;
  readonly control: string;
  readonly effect: string;
}

export const CARDS: readonly Card[] = [
  { button: "turn", control: "Turn", effect: "pick what to do" },
  { button: "start", control: "Press Start", effect: "to do it" },
  { button: "ok", control: "Press OK", effect: "does it too" },
  { button: null, control: "FIGHT 10+ MEANS", effect: "roll 10 or more" },
  { button: "back", control: "Back", effect: "saves for later" },
];

/** How long each card stays when no control moves it on. */
export const CARD_MS = 2600;
/** A wheel turn this soon after a card came up does not move it on: one turn of the wheel sends several steps. */
export const TURN_GUARD_MS = 600;

export interface Hints {
  /** The card showing, or null when none is. */
  readonly card: Card | null;
  /** Shows the cards from the first. */
  start(): void;
  /** A control used while a card shows: the next card, or the end after the last. A turn too soon counts for nothing. */
  step(turn: boolean): void;
  /** Puts them away (Back). */
  end(): void;
  /** Stops the cards' timer without marking them seen (the app is leaving). */
  close(): void;
}

/**
 * `onChange` runs whenever another card (or none) should be drawn; `onDone` once the last card has shown or Back put
 * them away, which is when they count as seen. An app closed mid-cards shows them again next time.
 */
export function createHints(onChange: () => void, onDone: () => void, cards: readonly Card[] = CARDS, now: () => number = Date.now): Hints {
  const timer = createTimer();
  let at = -1;
  let shownAt = 0;
  const finish = (): void => {
    if (at < 0) return;
    at = -1;
    timer.cancel();
    onDone();
  };
  const next = (): void => {
    if (at + 1 < cards.length) {
      at += 1;
      shownAt = now();
      timer.start(CARD_MS, next);
    } else {
      finish();
    }
    onChange();
  };
  return {
    get card() {
      return at >= 0 ? cards[at] : null;
    },
    start() {
      at = -1;
      next();
    },
    step(turn) {
      if (at < 0) return;
      if (turn && now() - shownAt < TURN_GUARD_MS) return;
      next();
    },
    end() {
      if (at < 0) return;
      finish();
      onChange();
    },
    close() {
      at = -1;
      timer.cancel();
    },
  };
}

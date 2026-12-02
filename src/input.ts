// What a control means to the game. Start and OK do the same everywhere: the main action of the screen.

export type Intent =
  | { readonly kind: "turn"; readonly delta: number }
  /** Start/Pause or OK: the same main action everywhere, except the erase question, which takes only Start/Pause. */
  | { readonly kind: "go"; readonly key: "start" | "ok" }
  | { readonly kind: "back" };

/** The part of a BUSY Bar input event the app reads. */
export interface InputEvent {
  readonly key: string;
  readonly action?: string;
  readonly delta?: number;
}

/**
 * A button sends press, then short (let go before 0.3 s) or long (held past it), then repeats while held, then
 * release. Short and long both count as one use, so a child who holds a button a moment too long still gets the
 * roll; press, repeat and release count for nothing, so a release can never act on a screen that has just appeared.
 * No control of the app has a hold action of its own.
 */
export function decode(event: InputEvent): Intent | null {
  if (event.key === "encoder") return { kind: "turn", delta: event.delta ?? 0 };
  if (event.action !== "short" && event.action !== "long") return null;
  if (event.key === "back") return { kind: "back" };
  return { kind: "go", key: event.key === "start" ? "start" : "ok" };
}

/** Moves a cursor by a wheel turn, staying within a list of `count` entries. */
export function stepCursor(at: number, delta: number, count: number): number {
  return Math.max(0, Math.min(at + delta, count - 1));
}

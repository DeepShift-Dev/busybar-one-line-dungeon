// The app's one way to the displays. It keeps a single request in flight, sends only the elements that changed,
// and takes away the ones a new frame no longer has: moved off the display in the same request, then cleared. Frames asked for while one is being sent are skipped, except
// the newest: a wheel spun fast costs the BUSY Bar no more requests than it can answer.
//
// A request can be refused: firmware 1.5.1 answers 409 ("low priority") to every draw and clear of an app while a
// BUSY or custom timer runs. Nothing breaks then: the newest frame is kept and sent again, whole and after a clear,
// every RETRY_MS until the displays are the app's again. Checked against a stand-in bar in tools/test_screen.ts.
import type { DisplayClearParams, DisplayDrawParams } from "@busy-app/busy-lib";
import { createTimer } from "./timer.ts";

export type Element = NonNullable<DisplayDrawParams["elements"]>[number];

/** The two calls the screen makes: the app's device client (shared/device.ts), or a stand-in in the tests. */
export interface Displays {
  DisplayDraw(params: DisplayDrawParams): Promise<void>;
  DisplayClear(params?: DisplayClearParams): Promise<void>;
}

export interface Screen {
  /** Shows this frame. With `led`, the status lights blink in that color (#RRGGBBAA) as the frame goes out. */
  show(frame: readonly Element[], led?: string): void;
  /** Forgets what is on the displays: the next frame clears them and is sent whole. */
  reset(): void;
  /** Stops sending. */
  close(): void;
}

/** The most elements in one draw request. */
export const MAX_ELEMENTS = 20;

/** Where an element going away is moved in the request that swaps the screen: well off both displays. */
export const OFF_X = -1000;

/** How long to wait before sending a refused frame again. */
export const RETRY_MS = 2000;

/** The bar's words when a screen of higher priority holds the displays: expected, so not reported. */
const HELD = /low priority/i;

export function createScreen(app: string, displays: Displays, report: (err: unknown) => void): Screen {
  /** What the displays show, as far as the app knows: element id to the element last sent, and to its JSON. */
  let shown = new Map<string, Element>();
  let shownJson = new Map<string, string>();
  let wanted: readonly Element[] | null = null;
  let busy = false;
  let closed = false;
  let clearFirst = false;
  let blink: string | undefined;
  /** Goes up with every reset(): a request that was on its way when the displays were cleared may well fail. */
  let resets = 0;
  /** True from a refused request until one goes through: only the first refusal of a run is reported. */
  let failing = false;
  const retry = createTimer();

  async function send(frame: readonly Element[]): Promise<void> {
    if (clearFirst) {
      shown = new Map();
      shownJson = new Map();
      await displays.DisplayClear({ application_name: app });
      clearFirst = false;
    }
    const next = new Map<string, Element>();
    const nextJson = new Map<string, string>();
    const changed: Element[] = [];
    for (const element of frame) {
      next.set(element.id, element);
      // The views keep what does not change as the same objects: those are not even compared as text.
      const before = shownJson.get(element.id);
      if (shown.get(element.id) === element && before !== undefined) {
        nextJson.set(element.id, before);
        continue;
      }
      const json = JSON.stringify(element);
      nextJson.set(element.id, json);
      if (before !== json) changed.push(element);
    }
    const gone: string[] = [];
    shown.forEach((_element, id) => {
      if (!next.has(id)) gone.push(id);
    });
    // One request swaps the screen: the new and changed elements, and every element going away moved off the display
    // under its own id (as it was, keeping its type). The bar applies a request whole, so old and new never show
    // together and the display is never empty. The clear that follows takes away elements nobody can see.
    // The elements going away go first, so the old screen is gone with the first request even when a big frame needs
    // several (at most MAX_ELEMENTS each: a large draw request runs the app out of memory).
    const away: Element[] = gone.map((id) => ({ ...(shown.get(id) as Element), x: OFF_X }) as Element);
    const elements = [...away, ...changed];
    let led = blink;
    blink = undefined;
    // The blink rides on a draw: send one even when no element changed.
    if (elements.length === 0 && led !== undefined && frame.length > 0) elements.push(frame[0]);
    for (let at = 0; at < elements.length; at += MAX_ELEMENTS) {
      const part = elements.slice(at, at + MAX_ELEMENTS);
      await displays.DisplayDraw(led !== undefined ? { application_name: app, priority: 50, led_notification_color: led, elements: part } : { application_name: app, priority: 50, elements: part });
      led = undefined;
    }
    if (gone.length > 0) await displays.DisplayClear({ application_name: app, element_ids: gone });
    shown = next;
    shownJson = nextJson;
  }

  async function pump(): Promise<void> {
    if (busy || retry.pending) return;
    busy = true;
    while (wanted !== null && !closed) {
      const frame = wanted;
      wanted = null;
      const began = resets;
      try {
        await send(frame);
        failing = false;
      } catch (err) {
        // The displays are in an unknown state now: start clean with the newest frame.
        clearFirst = true;
        if (wanted === null) wanted = frame;
        if (closed) break;
        // Overtaken by a reset: firmware 1.3.1 takes the app's elements away on Back, and removing one of them again
        // is refused. Not worth a word, and the next frame goes at once.
        if (began !== resets) continue;
        const message = err instanceof Error ? err.message : String(err);
        if (!failing && !HELD.test(message)) report(err);
        failing = true;
        retry.start(RETRY_MS, () => void pump());
        break;
      }
    }
    busy = false;
  }

  return {
    show(frame: readonly Element[], led?: string): void {
      if (led !== undefined) blink = led;
      wanted = frame;
      void pump();
    },
    reset(): void {
      clearFirst = true;
      resets += 1;
    },
    close(): void {
      closed = true;
      retry.cancel();
    },
  };
}

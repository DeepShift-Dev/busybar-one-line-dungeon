// The app's sounds, made by tools/make_sounds.py. One plays at a time; a new one cuts the last.
import { device } from "@shared/device";

export type Sound =
  | "step" | "roll" | "hit" | "hurt" | "sneak" | "coin" | "heal" | "boom"
  | "chest" | "stairs" | "win" | "lose" | "pick" | "nope" | "door" | "edge";

/** How long each sound lasts, in ms: the lengths tools/make_sounds.py prints. */
const LASTS: Record<Sound, number> = {
  step: 1500, roll: 800, hit: 350, hurt: 450, sneak: 450, coin: 300, heal: 550, boom: 600,
  chest: 500, stairs: 1000, win: 1600, lose: 1400, pick: 40, nope: 250, door: 600, edge: 90,
};
/** A sound this close to its end is left to end: a stop that comes too late is refused. */
const NEARLY_OVER_MS = 80;

export interface Player {
  play(sound: Sound): void;
  /** A wheel click: dropped while the last request is still on its way, so a fast spin does not pile them up. */
  blip(): void;
  /** The soft low note of a turn past the end of a list, dropped the same way as a click. */
  edge(): void;
  /** Stops the sound, if one is still playing. */
  stop(): void;
}

export function createPlayer(app: string, enabled: () => boolean, report: (err: unknown) => void): Player {
  let until = 0;
  /** Requests on their way to the BUSY Bar. */
  let sending = 0;
  const send = (sound: Sound): void => {
    until = Date.now() + LASTS[sound];
    sending += 1;
    const done = (): void => {
      sending -= 1;
    };
    device.AudioPlay({ application_name: app, path: `sounds/${sound}.snd` }).then(done, (err: unknown) => {
      done();
      report(err);
    });
  };
  return {
    play(sound: Sound): void {
      if (enabled()) send(sound);
    },
    blip(): void {
      // Never over a longer sound that is still playing (a footstep, a roll).
      if (!enabled() || sending > 0 || Date.now() < until) return;
      send("pick");
    },
    edge(): void {
      if (!enabled() || sending > 0 || Date.now() < until) return;
      send("edge");
    },
    stop(): void {
      if (Date.now() >= until - NEARLY_OVER_MS) return;
      until = 0;
      void device.AudioStop().catch(() => undefined);
    },
  };
}

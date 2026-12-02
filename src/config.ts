// The app's settings, read at the start and again every few seconds, so a change made in the BUSY Bar's web page
// shows without restarting the app. "Easier rolls" applies to the next new run; "Sounds" at once; "Show tips" at the launch.
import { loadValues } from "@shared/settings";
import { createTimer } from "./timer.ts";

export type ShowTips = "once" | "always";

export interface Config {
  readonly easy: boolean;
  readonly sounds: boolean;
  /** Always: the tips show at every launch. Settings that cannot be read count as Once. */
  readonly showTips: ShowTips;
}

export const DEFAULTS: Config = { easy: false, sounds: true, showTips: "once" };

/** How often the settings are read again: each read is one small request to the bar itself. */
const READ_EVERY_MS = 4000;

async function loadConfig(): Promise<Config | null> {
  const values = await loadValues();
  if (values === null) return null;
  return { easy: values.easy === true, sounds: values.sounds !== false, showTips: values.show_tips === "always" ? "always" : "once" };
}

/** Calls `use` with the settings whenever they change. Returns the function that stops reading them. */
export function watchConfig(use: (config: Config) => void, report: (err: unknown) => void): () => void {
  const read = createTimer();
  let current = DEFAULTS;
  let stopped = false;

  const readNow = async (): Promise<void> => {
    try {
      const loaded = await loadConfig();
      if (!stopped && loaded !== null && (loaded.easy !== current.easy || loaded.sounds !== current.sounds || loaded.showTips !== current.showTips)) {
        current = loaded;
        use(loaded);
      }
    } catch (err) {
      report(err);
    } finally {
      if (!stopped) read.start(READ_EVERY_MS, () => void readNow());
    }
  };

  void readNow();
  return () => {
    stopped = true;
    read.cancel();
  };
}

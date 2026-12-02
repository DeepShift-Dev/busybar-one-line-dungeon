// One-Line Dungeon: a tiny dungeon crawl along the BUSY Bar's 72-pixel strip.
//
//   Title at start-up          any control: on to the start screen (it goes on by itself after 2.6 s)
//   Tips (over the menu)        any press: the next tip          Back: puts them away, stays on the menu
//   Start screen wheel: continue, new run or today's dungeon     Start or OK: go     Back: leave the app
//                (shown at every launch, after the tips the first time, and after a run ends)
//   Erase old run?              Start: yes                       Back: no (OK and the wheel only blink it)
//   A room       wheel: pick what to do         Start or OK: do it  Back: to the menu (the run is kept)
//   Items (top of floors 2 and 3)  wheel: pick one of three    Start or OK: take it  Back: to the menu
//   Rolling, walking, words     Start, OK or the wheel: skip ahead  Back: to the menu
//   (a walk into a foe's room ends in first person, the foe coming out of the dark; a chest opens before the items)
//   The end      Start, OK, the wheel or Back: to the menu (after 0.9 s; by itself after 2 minutes)
//
// A button held a moment too long counts like a click (input.ts), so a slow press is never lost.
//
// This file only wires the parts together: the screen the app is on (state.ts), what each control does to it, and
// when it moves on by itself. The rules are in game.ts, what each screen shows in scene.ts, saving in progress.ts.
import { device } from "@shared/device";
import manifest from "./appmeta/manifest.json";
import { DEFAULTS, watchConfig, type Config } from "./config.ts";
import { dailyRun } from "./daily.ts";
import { LUCKY_GOLD, OFFERED, offerOf, ROOMS_PER_FLOOR, act, choices, d20, dead, giftDue, makeRng, newRun, rolls, takeGift, walkOn, won, type Event, type Outcome, type Run } from "./game.ts";
import { createHints } from "./hints.ts";
import { decode, stepCursor, type Intent } from "./input.ts";
import { createProgress } from "./progress.ts";
import { frontOf, menuEntries, sheetOf } from "./scene.ts";
import { createScreen, type Element } from "./screen.ts";
import { createPlayer, type Sound } from "./sound.ts";
import { showOf, type InRoom, type Rolling, type Shown, type State } from "./state.ts";
import { createTimer } from "./timer.ts";
import { LED } from "./views.ts";

const APP = manifest.id;

/** The hall animation's length (40 frames at 25 a second), and how long a new floor's card stays. */
const WALK_MS = 1600;
/** The first-person end of a walk into a foe's room (dive*.anim: 27 frames), and the chest between floors (56). */
const DIVE_MS = 1080;
const CHEST_MS = 2240;
/** Down the stairs in first person (descend*.anim: 40 frames), then the new floor's card. */
const DESCENT_MS = 1600;
const FLOOR_MS = 1200;
/** The die tumbles this long (die.anim: 23 frames). */
const DIE_MS = 920;
/** The number on the die stays this long before a beaten foe goes up in smoke; the words stay this long in all. */
const NUMBER_MS = 900;
const RESULT_MS = 2200;
/** The title at start-up (logo.anim: 60 frames), then the start screen. */
const TITLE_MS = 2600;
/** The lucky bonus's card stays this long. */
const LUCKY_MS = 1700;
/** A new record is said this long after the end's gold. */
const RECORD_MS = 2500;
/** The end of a run takes no control for this long, so a press meant for the last roll does not skip it. */
const END_GUARD_MS = 900;
/** The end of a run goes back to the menu by itself after this long untouched. */
const END_IDLE_MS = 120000;
/**
 * A turn that skipped ahead, or left the end, makes the wheel quiet for this long: one turn sends several steps, and
 * the rest of it must not skip the next screen too, or move the choice in the room it arrived in.
 */
const TURN_QUIET_MS = 600;
/** OK or a turn on the erase question dims it for this long. */
const BLINK_MS = 200;
/** A turn past the end of a list nudges the lit dash for this long. */
const NUDGE_MS = 180;
const SEED_RANGE = 4294967296;

const EVENT_SOUNDS: Record<Event, Sound> = {
  hit: "hit", hurt: "hurt", slip: "sneak", gold: "coin", item: "coin", heal: "heal", boom: "boom", refused: "nope",
};

function main(): void {
  const report = (err: unknown): void => console.error(`${APP}: ${err instanceof Error ? err.message : String(err)}`);

  const screen = createScreen(APP, device, report);
  const progress = createProgress(report);
  let config: Config = DEFAULTS;
  const player = createPlayer(APP, () => config.sounds, report);
  // The bar's Math.random starts from the same seed at every launch (each first roll came up 15), so the dice
  // and the dungeons come from the app's own generator, seeded from the clock.
  const dice = makeRng(Date.now() >>> 0);
  const stepTimer = createTimer();
  const smokeTimer = createTimer();
  const nudgeTimer = createTimer();
  const endTimer = createTimer();
  /** The wheel counts for nothing until then (TURN_QUIET_MS). */
  let turnQuietUntil = 0;
  /** Any control used since the launch: Show tips "Always", read a moment after the launch, then stays quiet. */
  let touched = false;

  let state: State = { mode: "title" };
  let shown: Shown = { hero: { hearts: 0, potions: 0, bombs: 0, gold: 0, keys: 0, shield: 0 }, log: [] };
  /** The back display's elements, kept until what they tell changes. */
  let sheet: Element[] | null = null;
  let stopped = false;

  const draw = (led?: string): void => {
    if (stopped) return;
    if (sheet === null) sheet = sheetOf(state, progress.record, progress.run, shown, progress.todayBest(), hints.card !== null);
    screen.show([...frontOf(state, progress.record, progress.run, shown, hints.card, progress.todayBest()), ...sheet], led);
  };

  // The tips, over the menu. Seen once the last card has shown or Back put them away.
  const hints = createHints(
    () => {
      sheet = null;
      draw();
    },
    () => progress.hintsDone(),
  );

  /** Moves to another screen, the back display worked out anew. */
  const go = (next: State, led?: string): void => {
    state = next;
    sheet = null;
    draw(led);
  };

  // ---------------------------------------------------------------- the run, step by step

  const toMenu = (): void => {
    stepTimer.cancel();
    smokeTimer.cancel();
    nudgeTimer.cancel();
    endTimer.cancel();
    player.stop();
    progress.putAway();
    go({ mode: "menu", cursor: 0, nudge: 0 });
  };

  const enterRoom = (run: Run, arrive: boolean): void => {
    if (arrive && run.rooms[run.at].kind === "dragon") player.play("door");
    go({ mode: "room", run, list: choices(run), pickAt: 0, nudge: 0 });
  };

  /** The top of floors 2 and 3: a gift to pick, before the walk. */
  const offerGift = (run: Run): void => {
    player.play("chest");
    go({ mode: "chest", run });
    stepTimer.start(CHEST_MS, () => pickGift(run));
  };

  /** After the chest: the three items to pick from. */
  const pickGift = (run: Run): void => go({ mode: "gift", run, at: 0, nudge: 0 });

  /** The end of a walk: into a foe's room in first person, the foe coming out of the dark; else straight in. */
  const arrive = (run: Run): void => {
    const kind = run.rooms[run.at].kind;
    if (kind !== "foe" && kind !== "dragon") return enterRoom(run, true);
    go({ mode: "dive", run });
    stepTimer.start(DIVE_MS, () => enterRoom(run, true));
  };

  /** After a new floor's card: the floor's gift if it is still to pick, then the walk. */
  const afterFloor = (run: Run): void => (giftDue(run) ? offerGift(run) : walk(run, false));

  /** The hero walks to the room they are in; a new floor is announced first. */
  const walk = (run: Run, announce: boolean): void => {
    if (announce && run.at > 0 && run.at % ROOMS_PER_FLOOR === 0) {
      player.play("stairs");
      go({ mode: "floor", run, card: false });
      stepTimer.start(DESCENT_MS, () => {
        if (state.mode !== "floor") return;
        go({ mode: "floor", run, card: true });
        stepTimer.start(FLOOR_MS, () => afterFloor(run));
      });
      return;
    }
    player.play("step");
    go({ mode: "walk", run });
    stepTimer.start(WALK_MS, () => arrive(run));
  };

  /** A new run: a dungeon of its own, or today's dungeon (the same rooms for everyone today). */
  const startRun = (daily: boolean): void => {
    nudgeTimer.cancel();
    const run = daily ? dailyRun(progress.today(), config.easy) : newRun(makeRng(Math.floor(dice() * SEED_RANGE)), config.easy);
    progress.begin(run);
    shown = showOf(run);
    walk(run, false);
  };

  const resume = (run: Run): void => {
    shown = showOf(run);
    if (!run.cleared) return giftDue(run) ? offerGift(run) : walk(run, false);
    walkOn(run);
    walk(run, true);
  };

  const endRun = (run: Run): void => {
    const ending = progress.finish(run);
    player.play(ending.won ? "win" : "lose");
    go({ mode: "end", run, ending, since: Date.now(), told: false }, ending.won ? LED.gold : LED.bad);
    // A new record: said on the bottom line once the gold has been read.
    if (ending.best) {
      smokeTimer.start(RECORD_MS, () => {
        if (state.mode === "end") go({ ...state, told: true });
      });
    }
    // Calm when done: the end screen does not stay lit for ever.
    endTimer.start(END_IDLE_MS, () => {
      if (state.mode === "end") toMenu();
    });
  };

  /** After the words: the next room, the same room again, or the end. */
  const afterResult = (run: Run): void => {
    smokeTimer.cancel();
    if (dead(run) || won(run)) return endRun(run);
    if (!run.cleared) return enterRoom(run, false); // a miss, a potion, a purchase: choose again
    walkOn(run);
    // Kept at every room, so a run survives the bar ending the app (a focus session takes the screen).
    progress.reach(run);
    walk(run, true);
  };

  /** Three good rolls in a row: the bonus's own card, then on as after any result. */
  const lucky = (run: Run, bonus: string, heart: boolean): void => {
    smokeTimer.cancel();
    shown = showOf(run);
    player.play(heart ? "heal" : "coin");
    go({ mode: "lucky", run, bonus, heart }, LED.good);
    stepTimer.start(LUCKY_MS, () => afterResult(run));
  };

  /** After a result's words: the lucky bonus if the roll brought one, else on. */
  const afterWords = (run: Run, outcome: Outcome): void => (outcome.lucky !== null ? lucky(run, outcome.lucky, outcome.luckyHeart) : afterResult(run));

  /** Shows what came of a choice. `need`: the number that had to be rolled, 0 when none. */
  const reveal = (run: Run, outcome: Outcome, need: number): void => {
    shown = showOf(run);
    // A lucky bonus shows on its own card: until then the hearts and gold read as before it.
    if (outcome.lucky !== null) {
      const hero = outcome.luckyHeart ? { ...shown.hero, hearts: shown.hero.hearts - 1 } : { ...shown.hero, gold: shown.hero.gold - LUCKY_GOLD };
      shown = { ...shown, hero };
    }
    progress.keep(run);
    player.play(EVENT_SOUNDS[outcome.event]);
    go({ mode: "result", run, outcome, need, smoke: false }, LED[outcome.tone]);
    if (outcome.react !== null || (outcome.beaten && outcome.roll > 0)) {
      smokeTimer.start(NUMBER_MS, () => {
        if (state.mode === "result") go({ ...state, smoke: true });
      });
    }
    stepTimer.start(RESULT_MS, () => afterWords(run, outcome));
  };

  /** The die lands: only now is the rolled choice carried out, so Back while it tumbles changes nothing. */
  const land = (rolling: Rolling): void => reveal(rolling.run, act(rolling.run, rolling.choice, rolling.roll), rolling.need);

  const choose = (room: InRoom): void => {
    const run = room.run;
    const choice = room.list[room.pickAt];
    if (choice.id === "leave") {
      act(run, choice.id, 0);
      return afterResult(run);
    }
    if (rolls(choice.id)) {
      const rolling: Rolling = { mode: "rolling", run, choice: choice.id, roll: d20(dice), need: choice.need };
      player.play(choice.id === "open" ? "chest" : "roll");
      go(rolling);
      stepTimer.start(DIE_MS, () => land(rolling));
      return;
    }
    reveal(run, act(run, choice.id, 0), 0);
  };

  // ---------------------------------------------------------------- the controls

  const leave = (): void => {
    stopped = true;
    stepTimer.cancel();
    smokeTimer.cancel();
    nudgeTimer.cancel();
    endTimer.cancel();
    hints.close();
    stopWatching();
    // A choice still rolling is dropped, as on Back: the run is kept as it was before it.
    progress.putAway();
    player.stop();
    screen.close();
    // Not from inside the handler: with nothing else left, the unbind ends the app while this still runs.
    setTimeout(unbind, 0);
  };

  /** Start, OK or the wheel hurries along whatever is playing out. */
  const skip = (): void => {
    stepTimer.cancel();
    if (state.mode === "floor") afterFloor(state.run);
    else if (state.mode === "walk" || state.mode === "dive") {
      player.stop();
      enterRoom(state.run, true);
    } else if (state.mode === "chest") pickGift(state.run); else if (state.mode === "rolling") land(state);
    else if (state.mode === "result") afterWords(state.run, state.outcome);
    else if (state.mode === "lucky") afterResult(state.run);
  };

  /**
   * The wheel turned past the end of the menu or a room's choices: the lit dash moves one pixel that way and back,
   * with a soft low note, so the turn shows even with sounds off.
   */
  const nudge = (delta: number): void => {
    if (state.mode !== "menu" && state.mode !== "room" && state.mode !== "gift") return;
    player.edge();
    state = { ...state, nudge: delta > 0 ? 1 : -1 };
    draw();
    nudgeTimer.start(NUDGE_MS, () => {
      if ((state.mode === "menu" || state.mode === "room" || state.mode === "gift") && state.nudge !== 0) {
        state = { ...state, nudge: 0 };
        draw();
      }
    });
  };

  const onMenu = (intent: Intent, cursor: number): void => {
    const paused = progress.run;
    const entries = menuEntries(paused);
    if (intent.kind === "turn") {
      const next = stepCursor(cursor, intent.delta, entries.length);
      if (next === cursor) return nudge(intent.delta);
      nudgeTimer.cancel();
      player.blip();
      // The back display follows the entry: TODAY'S DUNGEON has a sheet of its own.
      go({ mode: "menu", cursor: next, nudge: 0 });
    } else if (intent.kind === "back") {
      leave();
    } else if (paused !== null && entries[cursor] === "continue") {
      nudgeTimer.cancel();
      resume(paused);
    } else if (paused !== null) {
      // A run waits: starting a new one would erase it.
      nudgeTimer.cancel();
      player.play("nope");
      go({ mode: "confirm", daily: entries[cursor] === "daily", blink: false });
    } else {
      startRun(entries[cursor] === "daily");
    }
  };

  const onIntent = (intent: Intent): void => {
    switch (state.mode) {
      case "menu":
        return onMenu(intent, state.cursor);
      case "confirm":
        if (intent.kind === "back") return go({ mode: "menu", cursor: 0, nudge: 0 });
        // Only Start/Pause says yes.
        if (intent.kind === "go" && intent.key === "start") return startRun(state.daily);
        // OK or a turn does not answer: the question dims for a moment, so the press shows.
        player.edge();
        state = { ...state, blink: true };
        draw();
        nudgeTimer.start(BLINK_MS, () => {
          if (state.mode === "confirm" && state.blink) {
            state = { ...state, blink: false };
            draw();
          }
        });
        return;
      case "end":
        if (Date.now() - state.since < END_GUARD_MS) return;
        if (intent.kind === "turn") turnQuietUntil = Date.now() + TURN_QUIET_MS;
        toMenu();
        return;
      case "gift":
        if (intent.kind === "back") return toMenu();
        if (intent.kind === "go") {
          const run = state.run;
          takeGift(run, offerOf(run)[state.at].id);
          shown = showOf(run);
          progress.keep(run);
          player.play("coin");
          return walk(run, false);
        }
        {
          const at = stepCursor(state.at, intent.delta, OFFERED);
          if (at === state.at) return nudge(intent.delta);
          nudgeTimer.cancel();
          player.blip();
          go({ ...state, at, nudge: 0 });
        }
        return;
      case "room":
        if (intent.kind === "back") return toMenu();
        if (intent.kind === "go") return choose(state);
        {
          const pickAt = stepCursor(state.pickAt, intent.delta, state.list.length);
          if (pickAt === state.pickAt) return nudge(intent.delta);
          nudgeTimer.cancel();
          player.blip();
          go({ ...state, pickAt, nudge: 0 });
        }
        return;
      default:
        // Walking, a new floor, the die rolling, the words after a roll: every control but Back skips ahead.
        if (intent.kind === "back") return toMenu();
        if (intent.kind === "turn") turnQuietUntil = Date.now() + TURN_QUIET_MS;
        skip();
    }
  };

  /** Ends the title at start-up (set below, once it is drawn): any control skips it. */
  let titleOver = (): void => undefined;

  const unbind = listen("input", (event) => {
    if (stopped) return;
    const intent = decode(event);
    if (intent === null) return;
    if (state.mode === "title") return titleOver();
    touched = true;
    // Firmware 1.3.1 clears the app's elements on a short Back: start from a clean display.
    if (intent.kind === "back") screen.reset();
    if (hints.card !== null) {
      // A tip showing: each control moves on one card and does nothing else; Back puts them away.
      if (intent.kind === "back") hints.end();
      else hints.step(intent.kind === "turn");
      return;
    }
    if (intent.kind === "turn" && Date.now() < turnQuietUntil) return;
    onIntent(intent);
  });

  const stopWatching = watchConfig((loaded) => {
    const first = config === DEFAULTS;
    config = loaded;
    // Show tips "Always": the tips at every launch, once the settings are read, unless something was pressed already.
    if (first && loaded.showTips === "always" && !touched && hints.card === null && state.mode === "menu") hints.start();
  }, report);

  // The title first; then the start screen, with the tips over it the first time (the first screen where the
  // controls matter).
  const titleTimer = createTimer();
  const afterTitle = (): void => {
    if (state.mode !== "title") return;
    titleTimer.cancel();
    go({ mode: "menu", cursor: 0, nudge: 0 });
    // The tips the first time, or every time with Show tips "Always" (its settings were read during the title).
    if (!progress.hintsSeen() || config.showTips === "always") hints.start();
  };
  titleOver = afterTitle;
  draw();
  titleTimer.start(TITLE_MS, afterTitle);
}

main();

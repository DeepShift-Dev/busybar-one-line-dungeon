// What each screen of the app shows, front and back, worked out from the state alone. Pure: no timers, no sounds.
import type { Run } from "./game.ts";
import { DRAGON_HITS, FLOORS, MOODS, OFFERED, moodOf, ROOMS, floorOf, foeHere, foeOf, offerOf, roomArt, roomName } from "./game.ts";
import type { Card } from "./hints.ts";
import type { Element } from "./screen.ts";
import type { Shown, State } from "./state.ts";
import type { Best } from "./store.ts";
import {
  CONFIRM_HELP,
  END_HELP,
  GIFT_HELP,
  MENU_HELP,
  TIPS_HELP,
  GOLD,
  GREEN,
  RED,
  ROOM_HELP,
  WAIT_HELP,
  WHITE,
  cardFront,
  tipFront,
  menuBack,
  pictureFront,
  resultFront,
  roomFront,
  rollingFront,
  sheetBack,
  todayBack,
  walkFront,
  logoFront,
  diveFront,
  descentFront,
  chestFront,
} from "./views.ts";

export type Entry = "continue" | "new" | "daily";

/** The question on the confirm card, dimmed for a moment when a control that does not answer it is used. */
const DIM_RED = "#FF505070";

/** The menu's entries: CONTINUE only while a run waits; TODAY'S DUNGEON always last. */
export function menuEntries(paused: Run | null): Entry[] {
  return paused !== null ? ["continue", "new", "daily"] : ["new", "daily"];
}

/** The dragon's hits still to land, or null outside its room. */
function dragonLeft(run: Run): number | null {
  return run.rooms[run.at].kind === "dragon" ? DRAGON_HITS - run.dragonHits : null;
}

/** `card`: the tip showing over the menu, or null. `todayBest`: today's best gold, 0 when none yet today. */
export function frontOf(state: State, record: Best, paused: Run | null, shown: Shown, card: Card | null, todayBest = 0): Element[] {
  if (card !== null) return card.button === null ? cardFront(card.control, card.effect) : tipFront(card.button, card.control, card.effect);
  switch (state.mode) {
    case "title":
      return logoFront();
    case "menu": {
      // The start screen: the title picture, what Start/Pause does on the entry the wheel is on (the control's name in
      // blue), and the record that goes with it. Start/Pause works at once; Back leaves the app.
      const entries = menuEntries(paused);
      const dots = { count: entries.length, at: state.cursor, nudge: state.nudge };
      const entry = entries[state.cursor];
      if (paused !== null && entry === "continue") {
        return pictureFront("title", "Start: continue", `ROOM ${paused.at + 1} OF ${ROOMS}`, WHITE, { dots });
      }
      // Today's dungeon, said in words on the front alone: a daily run, the same rooms for everyone today.
      if (entry === "daily") {
        const said = todayBest <= 0 ? "SAME FOR ALL" : todayBest < 100 ? `DAILY BEST: ${todayBest}` : `DAILY: ${todayBest}`;
        return pictureFront("title", "Start: daily run", said, WHITE, { bottomColor: GOLD, dots });
      }
      const best = record.best > 0;
      return pictureFront("title", "Start: new run", best ? `RECORD: ${record.best}` : "FIRST RUN!", WHITE, { bottomColor: best ? GOLD : GREEN, dots });
    }
    case "confirm":
      // A turn or OK dims the question for a moment: only Start says yes, only Back no.
      return cardFront("ERASE OLD RUN?", "Start: yes  Back: no", state.blink ? DIM_RED : RED);
    case "floor": {
      const floor = floorOf(state.run.at);
      if (!state.card) return descentFront(floor);
      return pictureFront("stairs", `FLOOR ${floor + 1}`, floor === FLOORS - 1 ? "LAST FLOOR" : "GOING DOWN", WHITE);
    }
    case "gift": {
      const gift = offerOf(state.run)[state.at];
      return pictureFront(gift.art, gift.name, gift.says, WHITE, { bottomColor: GOLD, dots: { count: OFFERED, at: state.at, nudge: state.nudge } });
    }
    case "lucky":
      return pictureFront("clover", "LUCKY!", state.bonus, GREEN, { bottomColor: GOLD });
    case "walk":
      return walkFront(floorOf(state.run.at), state.run.rooms, state.run.at);
    case "dive":
      return diveFront(floorOf(state.run.at), state.run.rooms, state.run.at, foeOf(state.run).art);
    case "chest":
      return chestFront(offerOf(state.run).map((gift) => gift.art));
    case "room": {
      const run = state.run;
      const kind = run.rooms[run.at].kind;
      const loud = foeHere(run) || kind === "trap";
      return roomFront(roomArt(run), roomName(run) + (loud ? "!" : ""), shown.hero.hearts, state.list, state.pickAt, state.nudge, dragonLeft(run), run.streak, moodOf(run));
    }
    case "rolling":
      return rollingFront(roomName(state.run), shown.hero.hearts, state.need);
    case "result": {
      const o = state.outcome;
      let art = o.roll > 0 ? "face" : roomArt(state.run);
      // After the number, the foe takes it: slashed and knocked back (gone in smoke when beaten), or it dodges and lunges.
      if (state.smoke && o.react !== null) art = `${o.react}_${foeOf(state.run).art}`;
      else if (state.smoke && o.beaten) art = "poof";
      else if (!state.smoke && o.roll === 0 && o.beaten) art = "boom";
      return resultFront({ art, roll: o.roll, top: o.top, bottom: o.bottom, tone: o.tone, hearts: shown.hero.hearts, hurt: o.event === "hurt" && o.bottom !== "BLOCKED!", dragonLeft: dragonLeft(state.run), natural: o.natural });
    }
    case "end": {
      const end = state.ending;
      const gold = state.told ? (end.daily ? "BEST TODAY!" : "NEW RECORD!") : `${end.gold} GOLD`;
      // The record, once said, in gold.
      const bottomColor = state.told ? GOLD : undefined;
      return end.won ? pictureFront("crown", "YOU WIN!", gold, GOLD, { overlay: "sparkles", bottomColor }) : pictureFront("tomb", "THE END", gold, RED, { bottomColor });
    }
  }
}

/** The back display's line under the map: what the chosen choice does, or what is going on. */
function tipOf(state: State): string {
  switch (state.mode) {
    case "room": {
      const run = state.run;
      const choice = state.list[state.pickAt];
      const mood = moodOf(run);
      if (mood !== null) return `${MOODS[mood].tip} ${choice.tip}`;
      return foeHere(run) ? `${foeOf(run).tip} ${choice.tip}` : choice.tip;
    }
    case "rolling":
      return state.need > 0 ? `Rolling... you need ${state.need} or more.` : "Rolling...";
    case "walk":
      return "Walking to the next room.";
    case "dive":
      return `Something comes out of the dark: a ${foeOf(state.run).name.toLowerCase()}!`;
    case "chest":
      return "A chest! Three items to pick from.";
    case "floor":
      return `Down the stairs to floor ${floorOf(state.run.at) + 1}.`;
    case "gift":
      return `Pick an item for floor ${floorOf(state.run.at) + 1}. ${offerOf(state.run)[state.at].tip}`;
    case "lucky":
      return `Three good rolls in a row: ${state.bonus.toLowerCase()}!`;
    case "end": {
      const end = state.ending;
      const said = end.won ? `You beat the dragon with ${end.gold} gold!` : `The hero fell in room ${end.room}.`;
      if (end.daily) return `${said} Today's best: ${end.today} gold.`;
      return end.best ? `${said} A new record!` : said;
    }
    case "result": {
      const o = state.outcome;
      let rule = "";
      if (state.need > 0 && o.roll === 1) rule = " A 1 always misses.";
      if (state.need > 0 && o.roll === 20) rule = " A 20 always wins.";
      return `${o.top} ${o.bottom}${rule}`.trim();
    }
    default:
      return "";
  }
}

/** `tips`: the tips are showing over the menu. */
export function sheetOf(state: State, record: Best, paused: Run | null, shown: Shown, todayBest: number, tips: boolean): Element[] {
  // The run waiting to CONTINUE, told on the menu's sheet.
  let waiting = "";
  if (paused !== null) waiting = `${paused.day !== null ? "Today's dungeon waits" : "A run waits"} in room ${paused.at + 1}.`;
  switch (state.mode) {
    case "title":
      return menuBack(record, waiting, MENU_HELP);
    case "menu":
      if (tips) return menuBack(record, waiting, TIPS_HELP);
      return menuEntries(paused)[state.cursor] === "daily" ? todayBack(todayBest, waiting, MENU_HELP) : menuBack(record, waiting, MENU_HELP);
    case "confirm":
      return state.daily ? todayBack(todayBest, waiting, CONFIRM_HELP) : menuBack(record, waiting, CONFIRM_HELP);
    default:
      return sheetBack({
        rooms: state.run.rooms,
        at: state.run.at,
        hero: shown.hero,
        easy: state.run.easy,
        perks: state.run.perks,
        daily: state.run.day !== null,
        tip: tipOf(state),
        log: shown.log,
        help: state.mode === "room" ? ROOM_HELP : state.mode === "gift" ? GIFT_HELP : state.mode === "end" ? END_HELP : WAIT_HELP,
      });
  }
}

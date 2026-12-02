// The rules of One-Line Dungeon, with nothing about the BUSY Bar in them: tools/simulate.ts plays them thousands
// of times on a computer, and the app plays them on the bar.
//
// A run is twelve rooms in a row, four to a floor, three floors down, the dragon in the last room. In each room the
// hero meets one thing (a foe, a trap, a chest, a fountain, a campfire, a trader, a locked door) and picks what to do
// about it. A chest may turn out to be a mimic. At the top of floors 2 and 3 the hero picks one of three items offered
// at random (a sword, boots, a shield, potions, a bomb, or all hearts back), and three good rolls in a row bring a
// lucky bonus.
// Most choices are settled by a roll of a twenty-sided die against a number shown before the roll ("FIGHT 10+").
// Every foe has two numbers, one to fight it and one to sneak past it, so knowing the foe is half the game. The
// next room is always lit ahead (its kind shows on the map), so the hero can plan: drink now or later, flee or not.
//
// The words the front display shows for each outcome ("14! HIT!") are written here on purpose, beside the rule
// that produces them, so a rule and its words cannot drift apart.

export const ROOMS_PER_FLOOR = 4;
export const FLOORS = 3;
export const ROOMS = ROOMS_PER_FLOOR * FLOORS;
export const MAX_HEARTS = 5;
/** Easier rolls: every number to roll is this much lower. */
export const EASY_BONUS = 3;
export const POTION_HEALS = 2;
export const POTION_PRICE = 4;
export const BOMB_PRICE = 6;
export const DRAGON_HITS = 3;

export type Kind = "foe" | "dragon" | "trap" | "chest" | "fountain" | "camp" | "trader" | "door";

export interface Foe {
  readonly name: string;
  /** The animation of its portrait, in src/animations. */
  readonly art: string;
  readonly fight: number;
  /** null: it cannot be sneaked past (the dragon). */
  readonly sneak: number | null;
  /** Hearts lost when it hits. */
  readonly hurt: number;
  readonly gold: number;
  /** Half a line for the back display: why its numbers are what they are. */
  readonly tip: string;
}

/** The foes of each floor. All made up for this game; the names are plain words. */
export const FOES: readonly (readonly Foe[])[] = [
  [
    { name: "RAT", art: "rat", fight: 6, sneak: 9, hurt: 1, gold: 1, tip: "Small and slow to bite." },
    { name: "BAT", art: "bat", fight: 9, sneak: 6, hurt: 1, gold: 1, tip: "Hard to hit, easy to slip past." },
    { name: "SLIME", art: "slime", fight: 7, sneak: 11, hurt: 1, gold: 2, tip: "Soft, but it fills the hall." },
  ],
  [
    { name: "GOBLIN", art: "goblin", fight: 12, sneak: 11, hurt: 1, gold: 3, tip: "Quick and greedy." },
    { name: "SKELETON", art: "skeleton", fight: 13, sneak: 10, hurt: 1, gold: 3, tip: "Tough bones, poor eyes." },
    { name: "SPIDER", art: "spider", fight: 10, sneak: 14, hurt: 1, gold: 3, tip: "Webs everywhere: hard to sneak." },
  ],
  [
    { name: "GHOST", art: "ghost", fight: 15, sneak: 8, hurt: 1, gold: 4, tip: "Swords pass through it. Tiptoe!" },
    { name: "OGRE", art: "ogre", fight: 13, sneak: 11, hurt: 2, gold: 5, tip: "Hits hard: 2 hearts." },
    { name: "WOLF", art: "wolf", fight: 11, sneak: 14, hurt: 2, gold: 4, tip: "It smells you coming. Bites for 2." },
  ],
];

/** A chest with teeth: looks like any chest until it is opened. Beaten, it leaves a key. */
export const MIMIC: Foe = { name: "MIMIC", art: "mimic", fight: 9, sneak: 8, hurt: 1, gold: 4, tip: "A chest with teeth! Beat it for a key." };

export const DRAGON: Foe = { name: "DRAGON", art: "dragon", fight: 15, sneak: null, hurt: 1, gold: 15, tip: "Three hits to win. No sneaking." };

export interface Trap {
  readonly name: string;
  readonly art: string;
  readonly jump: number;
  readonly disarm: number;
}

export const TRAPS: readonly Trap[] = [
  { name: "SPIKES", art: "spikes", jump: 6, disarm: 11 },
  { name: "PIT", art: "pit", jump: 8, disarm: 13 },
  { name: "ROCKS", art: "rocks", jump: 10, disarm: 14 },
];
export const DISARM_GOLD = 3;

/** A chest's roll: the highest roll of each band, and what it holds. Gold grows with the floor. */
export const CHEST = { bites: 2, coins: 7, key: 9, potion: 13, bomb: 17 } as const;
/** How likely a chest on floor 1 or 2 is a mimic. */
export const MIMIC_CHANCE = [0.2, 0.3] as const;
/** A locked door: what forcing it takes, and the gold behind it on each floor (a key opens it with no roll). */
export const DOOR = { force: 12, gold: [6, 9, 12] } as const;
/** Good rolls in a row for a lucky bonus: a heart back, or gold when every heart is there. */
export const STREAK = 3;
export const LUCKY_GOLD = 3;
/** The words of a lucky heart, on the result's card. */
export const LUCKY_HEART = "+1 HEART";

/** The items offered between floors (at the top of floors 2 and 3): three at random from these, one picked. */
export type Perk = "sword" | "boots" | "shield" | "potions" | "bombs" | "hearts";

export interface Gift {
  readonly id: Perk;
  /** The front display's two lines beside its picture: the item, and what it gives, worded as a bonus. */
  readonly name: string;
  readonly says: string;
  readonly art: string;
  /** A line for the back display. */
  readonly tip: string;
}

export const GIFTS: readonly Gift[] = [
  { id: "sword", name: "SWORD", says: "+1 FIGHT", art: "sword", tip: "Sword: +1 to every fight roll, and to forcing doors." },
  { id: "boots", name: "BOOTS", says: "+1 SNEAK", art: "boots", tip: "Boots: +1 to every sneak and jump roll." },
  { id: "shield", name: "SHIELD", says: "STOPS A HIT", art: "shield", tip: "Shield: the next hit costs no heart." },
  { id: "potions", name: "POTIONS", says: "+2 POTIONS", art: "potions", tip: "Potions: 2 more, each brings 2 hearts back." },
  { id: "bombs", name: "BOMB", says: "+1 BOMB", art: "bombs", tip: "Bomb: one more, to beat a foe or hit the dragon for sure." },
  { id: "hearts", name: "FULL HEARTS", says: "HEAL ALL", art: "heart", tip: "Full hearts: all your hearts back, right now." },
];

/** How many items are offered between floors. */
export const OFFERED = 3;
/** Hits a shield stops. */
export const SHIELD_HITS = 1;
/** A fountain's roll: up to `yuck` it costs a heart, from `sweet` on it heals two, between it heals one. */
export const FOUNTAIN = { yuck: 4, sweet: 16 } as const;
export const CAMPFIRE_HEALS = 2;

export interface Room {
  readonly kind: Kind;
  /** The foe or trap: an index into FOES[floor] or TRAPS. A chest: 0, or 1 for a mimic. */
  readonly ref: number;
}

export interface Hero {
  hearts: number;
  potions: number;
  bombs: number;
  gold: number;
  keys: number;
  /** Hits the shield will still stop. */
  shield: number;
}

export interface Run {
  readonly rooms: readonly Room[];
  /** The room the hero is in, from 0. */
  at: number;
  readonly hero: Hero;
  /** Hits the dragon has taken. */
  dragonHits: number;
  /** Rooms whose thing is dealt with; the hero walks on from a cleared room. */
  cleared: boolean;
  readonly easy: boolean;
  /** Today's dungeon: the day it belongs to ("2026-11-28"); null for a dungeon of its own. */
  readonly day: string | null;
  /** The items picked so far, one per floor after the first. */
  readonly perks: Perk[];
  /** Good rolls in a row, toward the lucky bonus (STREAK). */
  streak: number;
  /** The chest in this room was opened and is a mimic. */
  awake: boolean;
  /** The newest last; at most LOG_LINES. */
  log: string[];
}

export const LOG_LINES = 3;

// ---------------------------------------------------------------- dice

/** A small seeded random source (mulberry32), so a run can be played again from its seed in tests. */
export type Rng = () => number;

export function makeRng(seed: number): Rng {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function d20(rng: Rng): number {
  return 1 + Math.floor(rng() * 20);
}

function pick<T>(rng: Rng, list: readonly T[]): T {
  return list[Math.floor(rng() * list.length)];
}

function shuffle<T>(rng: Rng, list: T[]): T[] {
  for (let i = list.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    const keep = list[i];
    list[i] = list[j];
    list[j] = keep;
  }
  return list;
}

// ---------------------------------------------------------------- a new dungeon

function twoFoes(rng: Rng, floor: number): Room[] {
  const first = Math.floor(rng() * FOES[floor].length);
  const second = (first + 1 + Math.floor(rng() * (FOES[floor].length - 1))) % FOES[floor].length;
  return [{ kind: "foe", ref: first }, { kind: "foe", ref: second }];
}

/**
 * Twelve rooms. Floor 1: two foes, a chest, a trap or a fountain. Floor 2: two foes, a trap, and a chest, a
 * fountain or a trader. Floor 3: two foes, a campfire or a trader, and the dragon last.
 */
export function makeRooms(rng: Rng): Room[] {
  const spare = pick<Kind>(rng, ["trap", "fountain", "door"]);
  const chest = (floor: 0 | 1): Room => ({ kind: "chest", ref: rng() < MIMIC_CHANCE[floor] ? 1 : 0 });
  const one = shuffle<Room>(rng, [...twoFoes(rng, 0), chest(0), { kind: spare, ref: 0 }]);
  const trapRef = rng() < 0.5 ? 1 : 2;
  const extra = pick<Kind>(rng, ["chest", "fountain", "trader", "door"]);
  const two = shuffle<Room>(rng, [...twoFoes(rng, 1), { kind: "trap", ref: trapRef }, extra === "chest" ? chest(1) : { kind: extra, ref: 0 }]);
  const rest: Kind = rng() < 0.5 ? "camp" : "trader";
  const three = shuffle<Room>(rng, [...twoFoes(rng, 2), { kind: rest, ref: 0 }]);
  return [...one, ...two, ...three, { kind: "dragon", ref: 0 }];
}

export function newRun(rng: Rng, easy: boolean, day: string | null = null): Run {
  return {
    rooms: makeRooms(rng),
    at: 0,
    hero: { hearts: MAX_HEARTS, potions: 1, bombs: 0, gold: 0, keys: 0, shield: 0 },
    dragonHits: 0,
    cleared: false,
    easy,
    day,
    perks: [],
    streak: 0,
    awake: false,
    log: [],
  };
}

export function floorOf(room: number): number {
  return Math.floor(room / ROOMS_PER_FLOOR);
}

export function foeOf(run: Run): Foe {
  const room = run.rooms[run.at];
  if (room.kind === "dragon") return DRAGON;
  if (room.kind === "chest") return MIMIC;
  return FOES[floorOf(run.at)][room.ref];
}

/** A foe stands in the room: a foe, the dragon, or a chest that woke up. */
export function foeHere(run: Run): boolean {
  const kind = run.rooms[run.at].kind;
  return kind === "foe" || kind === "dragon" || (kind === "chest" && run.awake);
}

/** How many of a gift the hero has picked. */
export function perks(run: Run, perk: Perk): number {
  return run.perks.filter((p) => p === perk).length;
}

/**
 * A foe's mood in its room, so neither fighting nor sneaking is always the better pick: asleep (+3 to sneak, +1 to
 * fight), on guard (-3 to sneak: "alert"), or worn out (+2 to fight); most often none. The same for the same dungeon
 * and room. The dragon and the mimic have none.
 */
export type Mood = "asleep" | "alert" | "tired";

export const MOODS: Record<Mood, { readonly fight: number; readonly sneak: number; readonly tip: string }> = {
  asleep: { fight: 1, sneak: 3, tip: "It's asleep: +3 to sneak, +1 to fight." },
  alert: { fight: 0, sneak: -3, tip: "It's on guard: 3 harder to sneak past." },
  tired: { fight: 2, sneak: 0, tip: "It's worn out: +2 to fight." },
};

export function moodOf(run: Run): Mood | null {
  const room = run.rooms[run.at];
  if (room.kind !== "foe") return null;
  let seed = run.at * 131;
  run.rooms.forEach((r, i) => {
    seed = (Math.imul(seed, 33) + r.ref * 5 + r.kind.length + i) >>> 0;
  });
  const pick = makeRng(seed)() * 8;
  if (pick < 1) return "asleep";
  if (pick < 3) return "alert";
  if (pick < 4) return "tired";
  return null;
}

/** The mood's bonus to a fight or a sneak in this room (negative: harder). */
function moodBonus(run: Run, roll: "fight" | "sneak"): number {
  const mood = moodOf(run);
  return mood === null ? 0 : MOODS[mood][roll];
}

/** The number to roll, after easier rolls, the items (`perk`: the item that helps) and a foe's mood (`bonus`). */
export function need(run: Run, base: number, perk: Perk | null = null, bonus = 0): number {
  return Math.max(2, base - (run.easy ? EASY_BONUS : 0) - (perk === null ? 0 : perks(run, perk)) - bonus);
}

/** A gift is due: the hero is at the top of floor 2 or 3 and has not picked this floor's yet. */
export function giftDue(run: Run): boolean {
  return floorOf(run.at) > run.perks.length && run.at % ROOMS_PER_FLOOR === 0 && !run.cleared;
}

/**
 * The three items offered at the top of this floor: picked at random, but the same for the same dungeon and floor,
 * so CONTINUE offers the same three and today's dungeon offers everyone the same.
 */
export function offerOf(run: Run): Gift[] {
  let seed = floorOf(run.at) * 977;
  run.rooms.forEach((room, i) => {
    seed = (Math.imul(seed, 31) + room.kind.length * 7 + room.ref * 3 + i) >>> 0;
  });
  return shuffle(makeRng(seed), [...GIFTS]).slice(0, OFFERED);
}

export function takeGift(run: Run, perk: Perk): void {
  run.perks.push(perk);
  const hero = run.hero;
  if (perk === "hearts") hero.hearts = MAX_HEARTS;
  if (perk === "shield") hero.shield += SHIELD_HITS;
  if (perk === "potions") hero.potions += 2;
  if (perk === "bombs") hero.bombs += 1;
  const gift = GIFTS.find((g) => g.id === perk) as Gift;
  say(run, `Took an item: ${gift.name.toLowerCase()}.`);
}

// ---------------------------------------------------------------- what can be done

export type ChoiceId = "fight" | "sneak" | "bomb" | "potion" | "flee" | "jump" | "disarm" | "open" | "drink" | "rest" | "buyPotion" | "buyBomb" | "key" | "force" | "leave";

export interface Choice {
  readonly id: ChoiceId;
  /** At most 9 small-font characters wide enough for the front display: "FIGHT 10+". */
  readonly label: string;
  /** The number to roll, or 0 when no roll is needed. */
  readonly need: number;
  /** False when it cannot be done now (a trader's wares the hero cannot pay for). */
  readonly able: boolean;
  /** A line for the back display: what it does. */
  readonly tip: string;
}

function fleeCost(gold: number): number {
  return Math.max(1, Math.ceil(gold / 2));
}

export function roomName(run: Run): string {
  const room = run.rooms[run.at];
  switch (room.kind) {
    case "foe":
    case "dragon":
      return foeOf(run).name;
    case "trap":
      return TRAPS[room.ref].name;
    case "chest":
      return run.awake ? MIMIC.name : "CHEST";
    case "door":
      return "LOCKED DOOR";
    case "fountain":
      return "FOUNTAIN";
    case "camp":
      return "CAMPFIRE";
    case "trader":
      return "TRADER";
  }
}

export function roomArt(run: Run): string {
  const room = run.rooms[run.at];
  if (foeHere(run)) return foeOf(run).art;
  if (room.kind === "trap") return TRAPS[room.ref].art;
  return room.kind;
}

/** What the hero can do in the room they are in. Never empty while the room is not cleared. */
export function choices(run: Run): Choice[] {
  const room = run.rooms[run.at];
  const hero = run.hero;
  const list: Choice[] = [];
  const item = (): void => {
    if (hero.bombs > 0) list.push({ id: "bomb", label: "BOMB", need: 0, able: true, tip: room.kind === "dragon" ? "Throw a bomb: one sure hit." : "Throw a bomb: the foe is gone." });
    if (hero.potions > 0 && hero.hearts < MAX_HEARTS) list.push({ id: "potion", label: "POTION", need: 0, able: true, tip: `Drink a potion: ${POTION_HEALS} hearts back.` });
  };
  switch (foeHere(run) && room.kind === "chest" ? "foe" : room.kind) {
    case "foe": {
      const foe = foeOf(run);
      const fight = need(run, foe.fight, "sword", moodBonus(run, "fight"));
      const sneak = need(run, foe.sneak ?? 0, "boots", moodBonus(run, "sneak"));
      list.push({ id: "fight", label: `FIGHT ${fight}+`, need: fight, able: true, tip: `Roll ${fight} or more to win ${foe.gold} gold.` });
      list.push({ id: "sneak", label: `SNEAK ${sneak}+`, need: sneak, able: true, tip: `Roll ${sneak} or more to slip past.` });
      item();
      if (hero.gold > 0) list.push({ id: "flee", label: "FLEE", need: 0, able: true, tip: `Run past, dropping ${fleeCost(hero.gold)} gold.` });
      break;
    }
    case "dragon": {
      const fight = need(run, DRAGON.fight, "sword");
      list.push({ id: "fight", label: `FIGHT ${fight}+`, need: fight, able: true, tip: `Roll ${fight} or more to hit. ${DRAGON_HITS - run.dragonHits} to go.` });
      item();
      break;
    }
    case "trap": {
      const trap = TRAPS[room.ref];
      const jump = need(run, trap.jump, "boots");
      const disarm = need(run, trap.disarm);
      list.push({ id: "jump", label: `JUMP ${jump}+`, need: jump, able: true, tip: `Roll ${jump} or more, or lose a heart.` });
      list.push({ id: "disarm", label: `DISARM ${disarm}+`, need: disarm, able: true, tip: `Roll ${disarm}+ for ${DISARM_GOLD} gold; a miss costs a heart.` });
      break;
    }
    case "chest":
      list.push({ id: "open", label: "OPEN IT", need: 0, able: true, tip: `Roll for what is inside. A ${CHEST.bites} or less bites!` });
      list.push({ id: "leave", label: "LEAVE IT", need: 0, able: true, tip: "Walk on and leave it shut." });
      break;
    case "fountain":
      list.push({ id: "drink", label: "DRINK", need: 0, able: true, tip: `Roll: ${FOUNTAIN.yuck + 1}+ heals, ${FOUNTAIN.sweet}+ heals 2, 1-${FOUNTAIN.yuck} is yucky.` });
      list.push({ id: "leave", label: "WALK ON", need: 0, able: true, tip: "Walk on without a sip." });
      break;
    case "camp":
      list.push({ id: "rest", label: "REST", need: 0, able: true, tip: `Sit by the fire: ${CAMPFIRE_HEALS} hearts back.` });
      break;
    case "door": {
      const force = need(run, DOOR.force, "sword");
      const gold = DOOR.gold[floorOf(run.at)];
      if (hero.keys > 0) list.push({ id: "key", label: "USE KEY", need: 0, able: true, tip: `Unlock it: ${gold} gold inside. You have ${hero.keys} ${hero.keys === 1 ? "key" : "keys"}.` });
      list.push({ id: "force", label: `FORCE ${force}+`, need: force, able: true, tip: `Roll ${force}+ to break it open for ${gold} gold; a miss costs a heart.` });
      list.push({ id: "leave", label: "WALK ON", need: 0, able: true, tip: "Leave it locked and walk on." });
      break;
    }
    case "trader":
      list.push({ id: "buyPotion", label: `POTION ${POTION_PRICE}G`, need: 0, able: hero.gold >= POTION_PRICE, tip: `A potion for ${POTION_PRICE} gold. You have ${hero.gold}.` });
      list.push({ id: "buyBomb", label: `BOMB ${BOMB_PRICE}G`, need: 0, able: hero.gold >= BOMB_PRICE, tip: `A bomb for ${BOMB_PRICE} gold. You have ${hero.gold}.` });
      list.push({ id: "leave", label: "WALK ON", need: 0, able: true, tip: "Say goodbye and walk on." });
      break;
  }
  return list;
}

// ---------------------------------------------------------------- doing it

export type Tone = "good" | "bad" | "calm" | "gold";

/** What kind of thing happened, for the app's sounds and lights. */
export type Event = "hit" | "hurt" | "slip" | "gold" | "item" | "heal" | "boom" | "refused";

export interface Outcome {
  /** The die, or 0 when nothing was rolled. */
  readonly roll: number;
  /** The front display's two lines after the roll: "14! HIT!", "+3 GOLD". */
  readonly top: string;
  readonly bottom: string;
  readonly tone: Tone;
  readonly event: Event;
  /** A foe beaten (its portrait goes up in smoke). */
  readonly beaten: boolean;
  /** The room is dealt with: the hero walks on. */
  readonly cleared: boolean;
  /**
   * How the foe takes it, shown after the number: "hit" (slashed, knocked back, gone in smoke), "jolt" (slashed and
   * knocked back but still standing: the dragon), "miss" (it dodges the swing, or spots the hero, and lunges). null:
   * no foe, or nothing to show.
   */
  readonly react: React | null;
  /** The lucky bonus this roll brought ("+1 HEART", "+3 GOLD"), or null. */
  readonly lucky: string | null;
  /** What the lucky bonus was: a heart back, or gold. */
  readonly luckyHeart: boolean;
  /** A natural 20 ("crit") or a natural 1 ("fumble") on a roll against a number; null otherwise. */
  readonly natural: Natural | null;
}

export type Natural = "crit" | "fumble";
/** A natural 20 brings a heart back, or this much gold when every heart is there; a natural 1 drops this much gold. */
export const CRIT_GOLD = 2;
export const FUMBLE_GOLD = 1;

export type React = "hit" | "jolt" | "miss";

/** A roll against a number: a 20 always succeeds and a 1 always fails, whatever the number. */
export function succeeds(roll: number, target: number): boolean {
  return roll === 20 || (roll !== 1 && roll >= target);
}

function say(run: Run, line: string): void {
  run.log.push(line);
  while (run.log.length > LOG_LINES) run.log.shift();
}

function heal(hero: Hero, amount: number): number {
  const before = hero.hearts;
  hero.hearts = Math.min(MAX_HEARTS, hero.hearts + amount);
  return hero.hearts - before;
}

/** Hearts lost to a hit, or 0 when the shield stops it (one of its hits used up). */
function hurt(hero: Hero, amount: number): number {
  if (hero.shield > 0) {
    hero.shield -= 1;
    return 0;
  }
  const before = hero.hearts;
  hero.hearts = Math.max(0, hero.hearts - amount);
  return before - hero.hearts;
}

/** The line under a hit: the hearts lost, or the shield stopping it. */
function loss(lost: number): string {
  return lost === 0 ? "BLOCKED!" : `-${hearts(lost)}`;
}

function hearts(n: number): string {
  return n === 1 ? "1 HEART" : `${n} HEARTS`;
}

interface Said {
  readonly top: string;
  readonly bottom: string;
  readonly tone: Tone;
  readonly event: Event;
  readonly beaten?: boolean;
  readonly cleared?: boolean;
  readonly react?: React;
  readonly lucky?: string | null;
}

function outcome(run: Run, roll: number, said: Said): Outcome {
  const cleared = said.cleared === true;
  if (cleared) run.cleared = true;
  return { roll, top: said.top, bottom: said.bottom, tone: said.tone, event: said.event, beaten: said.beaten === true, cleared, react: said.react ?? null, lucky: said.lucky ?? null, luckyHeart: said.lucky === LUCKY_HEART, natural: null };
}

/**
 * Counts a roll toward the lucky streak: a good roll adds one, a bad one starts over. The third good roll in a row
 * brings a heart back, or gold when every heart is there. Returns the bonus said on the screen, or null.
 */
function streak(run: Run, good: boolean): string | null {
  if (!good) {
    run.streak = 0;
    return null;
  }
  run.streak += 1;
  if (run.streak < STREAK) return null;
  run.streak = 0;
  if (heal(run.hero, 1) > 0) {
    say(run, "Three good rolls in a row: +1 heart.");
    return LUCKY_HEART;
  }
  run.hero.gold += LUCKY_GOLD;
  say(run, `Three good rolls in a row: +${LUCKY_GOLD} gold.`);
  return `+${LUCKY_GOLD} GOLD`;
}

/** One hit on the dragon, by sword or bomb: `how` starts the front display's line ("14!" or "BOOM!"). */
function hitDragon(run: Run, roll: number, how: string, logged: string): Outcome {
  run.dragonHits += 1;
  const left = DRAGON_HITS - run.dragonHits;
  const event: Event = roll > 0 ? "hit" : "boom";
  // A sword's hit is a good roll; a bomb is not rolled.
  const lucky = roll > 0 ? streak(run, true) : null;
  if (left > 0) {
    say(run, `${logged} Hit! ${left} to go.`);
    return outcome(run, roll, { top: `${how} HIT!`, bottom: `${left} MORE TO GO`, tone: "good", event, react: roll > 0 ? "jolt" : undefined, lucky });
  }
  run.hero.gold += DRAGON.gold;
  say(run, `${logged} The dragon is beaten!`);
  // "BOOM! YOU WIN!" would not fit beside the portrait.
  return outcome(run, roll, { top: roll > 0 ? `${how} YOU WIN!` : `${how} WIN!`, bottom: `+${DRAGON.gold} GOLD`, tone: "gold", event, beaten: true, cleared: true, react: roll > 0 ? "hit" : undefined, lucky });
}

/** A beaten mimic leaves a key; says so on the line under the gold. */
function spoils(run: Run, gold: number): string {
  if (run.rooms[run.at].kind !== "chest") return `+${gold} GOLD`;
  run.hero.keys += 1;
  return `+${gold} GOLD +KEY`;
}

function fight(run: Run, roll: number): Outcome {
  const foe = foeOf(run);
  const target = need(run, foe.fight, "sword", moodBonus(run, "fight"));
  const name = foe.name.toLowerCase();
  if (!succeeds(roll, target)) {
    streak(run, false);
    const lost = hurt(run.hero, foe.hurt);
    say(run, `Fight ${name}: ${roll}, needed ${target}. Miss, ${lost > 0 ? `-${lost}` : "blocked"}.`);
    return outcome(run, roll, { top: `${roll}. MISS!`, bottom: loss(lost), tone: "bad", event: "hurt", react: "miss" });
  }
  if (run.rooms[run.at].kind === "dragon") return hitDragon(run, roll, `${roll}!`, `Fight dragon: ${roll}, needed ${target}.`);
  const gold = roll === 20 ? foe.gold * 2 : foe.gold;
  run.hero.gold += gold;
  say(run, `Fight ${name}: ${roll}, needed ${target}. Won ${gold} gold.`);
  const lucky = streak(run, true);
  return outcome(run, roll, { top: `${roll}! HIT!`, bottom: spoils(run, gold), tone: "gold", event: "hit", beaten: true, cleared: true, react: "hit", lucky });
}

function sneak(run: Run, roll: number): Outcome {
  const foe = foeOf(run);
  const target = need(run, foe.sneak ?? 0, "boots", moodBonus(run, "sneak"));
  const name = foe.name.toLowerCase();
  if (succeeds(roll, target)) {
    say(run, `Sneak past ${name}: ${roll}, needed ${target}. Made it.`);
    const lucky = streak(run, true);
    return outcome(run, roll, { top: `${roll}! SNEAKED`, bottom: "PAST IT, SHH!", tone: "good", event: "slip", cleared: true, lucky });
  }
  streak(run, false);
  const lost = hurt(run.hero, foe.hurt);
  say(run, `Sneak past ${name}: ${roll}, needed ${target}. Seen, ${lost > 0 ? `-${lost}` : "blocked"}.`);
  return outcome(run, roll, { top: `${roll}. SPOTTED!`, bottom: loss(lost), tone: "bad", event: "hurt", react: "miss" });
}

function bomb(run: Run): Outcome {
  run.hero.bombs -= 1;
  if (run.rooms[run.at].kind === "dragon") return hitDragon(run, 0, "BOOM!", "Bomb on the dragon.");
  const foe = foeOf(run);
  run.hero.gold += foe.gold;
  say(run, `Bomb on the ${foe.name.toLowerCase()}. Won ${foe.gold} gold.`);
  return outcome(run, 0, { top: "BOOM!", bottom: spoils(run, foe.gold), tone: "gold", event: "boom", beaten: true, cleared: true });
}

function trap(run: Run, id: "jump" | "disarm", roll: number): Outcome {
  const found = TRAPS[run.rooms[run.at].ref];
  const name = found.name.toLowerCase();
  const target = id === "jump" ? need(run, found.jump, "boots") : need(run, found.disarm);
  const verb = id === "jump" ? "Jump" : "Disarm";
  const lucky = streak(run, succeeds(roll, target));
  if (!succeeds(roll, target)) {
    const lost = hurt(run.hero, 1);
    say(run, `${verb} the ${name}: ${roll}, needed ${target}. ${lost > 0 ? `-${lost}` : "blocked"}.`);
    return outcome(run, roll, { top: `${roll}. OUCH!`, bottom: loss(lost), tone: "bad", event: "hurt", cleared: true });
  }
  if (id === "jump") {
    say(run, `Jump the ${name}: ${roll}, needed ${target}. Safe.`);
    return outcome(run, roll, { top: `${roll}! JUMPED`, bottom: "SAFE!", tone: "good", event: "slip", cleared: true, lucky });
  }
  run.hero.gold += DISARM_GOLD;
  say(run, `Disarm the ${name}: ${roll}, needed ${target}. +${DISARM_GOLD} gold.`);
  return outcome(run, roll, { top: `${roll}! DISARMED`, bottom: `+${DISARM_GOLD} GOLD`, tone: "gold", event: "gold", cleared: true, lucky });
}

function openChest(run: Run, roll: number): Outcome {
  const hero = run.hero;
  const floor = floorOf(run.at);
  if (run.rooms[run.at].ref === 1) {
    // A mimic: the room is a fight now. Nothing was really rolled, so its portrait shows instead of the die.
    run.awake = true;
    say(run, "Opened the chest: a mimic!");
    return outcome(run, 0, { top: "A MIMIC!", bottom: "IT'S ALIVE!", tone: "bad", event: "refused" });
  }
  if (roll <= CHEST.bites) {
    const lost = hurt(hero, 1);
    say(run, `Opened the chest: ${roll}. It bit! ${lost > 0 ? `-${lost}` : "blocked"}.`);
    return outcome(run, roll, { top: `${roll}. IT BITES!`, bottom: loss(lost), tone: "bad", event: "hurt", cleared: true });
  }
  if (roll <= CHEST.coins) {
    const gold = 2 + floor;
    hero.gold += gold;
    say(run, `Opened the chest: ${roll}. ${gold} gold.`);
    return outcome(run, roll, { top: `${roll}! COINS`, bottom: `+${gold} GOLD`, tone: "gold", event: "gold", cleared: true });
  }
  if (roll <= CHEST.key) {
    hero.keys += 1;
    say(run, `Opened the chest: ${roll}. A key.`);
    return outcome(run, roll, { top: `${roll}! A KEY`, bottom: "+1 KEY", tone: "good", event: "item", cleared: true });
  }
  if (roll <= CHEST.potion) {
    hero.potions += 1;
    say(run, `Opened the chest: ${roll}. A potion.`);
    return outcome(run, roll, { top: `${roll}! A POTION`, bottom: "+1 POTION", tone: "good", event: "item", cleared: true });
  }
  if (roll <= CHEST.bomb) {
    hero.bombs += 1;
    say(run, `Opened the chest: ${roll}. A bomb.`);
    return outcome(run, roll, { top: `${roll}! A BOMB`, bottom: "+1 BOMB", tone: "good", event: "item", cleared: true });
  }
  const gold = 8 + floor * 2;
  hero.gold += gold;
  say(run, `Opened the chest: ${roll}. Treasure, ${gold} gold!`);
  return outcome(run, roll, { top: `${roll}! TREASURE`, bottom: `+${gold} GOLD`, tone: "gold", event: "gold", cleared: true });
}

function drink(run: Run, roll: number): Outcome {
  if (roll <= FOUNTAIN.yuck) {
    const lost = hurt(run.hero, 1);
    say(run, `Drank from the fountain: ${roll}. Yuck! ${lost > 0 ? `-${lost}` : "blocked"}.`);
    return outcome(run, roll, { top: `${roll}. YUCK!`, bottom: loss(lost), tone: "bad", event: "hurt", cleared: true });
  }
  const healed = heal(run.hero, roll >= FOUNTAIN.sweet ? 2 : 1);
  say(run, `Drank from the fountain: ${roll}. +${healed}.`);
  return outcome(run, roll, { top: `${roll}! FRESH`, bottom: `+${hearts(healed)}`, tone: "good", event: "heal", cleared: true });
}

/** A locked door, opened with a key (no roll, `roll` 0) or forced. */
function door(run: Run, roll: number): Outcome {
  const gold = DOOR.gold[floorOf(run.at)];
  if (roll === 0) {
    run.hero.keys -= 1;
    run.hero.gold += gold;
    say(run, `Unlocked the door: ${gold} gold inside.`);
    return outcome(run, 0, { top: "UNLOCKED!", bottom: `+${gold} GOLD`, tone: "gold", event: "gold", cleared: true });
  }
  const target = need(run, DOOR.force, "sword");
  const lucky = streak(run, succeeds(roll, target));
  if (!succeeds(roll, target)) {
    const lost = hurt(run.hero, 1);
    say(run, `Forced the door: ${roll}, needed ${target}. Stuck, ${lost > 0 ? `-${lost}` : "blocked"}.`);
    return outcome(run, roll, { top: `${roll}. STUCK!`, bottom: loss(lost), tone: "bad", event: "hurt", cleared: true });
  }
  run.hero.gold += gold;
  say(run, `Forced the door: ${roll}, needed ${target}. ${gold} gold inside.`);
  return outcome(run, roll, { top: `${roll}! IT'S OPEN`, bottom: `+${gold} GOLD`, tone: "gold", event: "gold", cleared: true, lucky });
}

function buy(run: Run, ware: "potion" | "bomb"): Outcome {
  const hero = run.hero;
  const price = ware === "potion" ? POTION_PRICE : BOMB_PRICE;
  if (hero.gold < price) return outcome(run, 0, { top: "NOT ENOUGH", bottom: `NEED ${price} GOLD`, tone: "calm", event: "refused" });
  hero.gold -= price;
  if (ware === "potion") hero.potions += 1;
  else hero.bombs += 1;
  say(run, `Bought a ${ware} for ${price} gold.`);
  return outcome(run, 0, { top: "THANK YOU!", bottom: ware === "potion" ? "+1 POTION" : "+1 BOMB", tone: "good", event: "item" });
}

/**
 * Does the choice; `roll` is the die when the choice is settled by one (the app rolls it, so a test can choose it).
 * Changes the run and says what happened.
 */
export function act(run: Run, id: ChoiceId, roll: number): Outcome {
  const done = carryOut(run, id, roll);
  return AGAINST.has(id) && (roll === 20 || roll === 1) ? natural(run, done, roll) : done;
}

/** Choices rolled against a number ("FIGHT 12+"): only these have a natural 20 and 1. */
const AGAINST: ReadonlySet<ChoiceId> = new Set<ChoiceId>(["fight", "sneak", "jump", "disarm", "force"]);

/**
 * A natural 20 always succeeds (succeeds()) and, as a critical, brings a heart back, or CRIT_GOLD gold when every heart
 * is there. A natural 1 always fails and, as a fumble, drops FUMBLE_GOLD gold as well. Said on the top line.
 */
function natural(run: Run, done: Outcome, roll: number): Outcome {
  const hero = run.hero;
  if (roll === 20) {
    const healed = heal(hero, 1);
    if (healed === 0) hero.gold += CRIT_GOLD;
    say(run, healed > 0 ? "A natural 20: critical! +1 heart." : `A natural 20: critical! +${CRIT_GOLD} gold.`);
    // The dragon's last hit keeps its "YOU WIN!".
    const top = done.beaten && run.rooms[run.at].kind === "dragon" ? done.top : "20! CRITICAL!";
    return { ...done, top, natural: "crit" };
  }
  const dropped = Math.min(hero.gold, FUMBLE_GOLD);
  hero.gold -= dropped;
  say(run, dropped > 0 ? `A natural 1: fumble! Dropped ${dropped} gold.` : "A natural 1: fumble!");
  return { ...done, top: "1. FUMBLE!", natural: "fumble" };
}

function carryOut(run: Run, id: ChoiceId, roll: number): Outcome {
  const hero = run.hero;
  switch (id) {
    case "fight":
      return fight(run, roll);
    case "sneak":
      return sneak(run, roll);
    case "bomb":
      return bomb(run);
    case "potion": {
      hero.potions -= 1;
      const healed = heal(hero, POTION_HEALS);
      say(run, `Drank a potion: +${healed}.`);
      return outcome(run, 0, { top: "GLUG GLUG", bottom: `+${hearts(healed)}`, tone: "good", event: "heal" });
    }
    case "flee": {
      const cost = Math.min(hero.gold, fleeCost(hero.gold));
      hero.gold -= cost;
      say(run, `Ran past the ${foeOf(run).name.toLowerCase()}, dropped ${cost} gold.`);
      return outcome(run, 0, { top: "RUN AWAY!", bottom: `-${cost} GOLD`, tone: "calm", event: "slip", cleared: true });
    }
    case "jump":
    case "disarm":
      return trap(run, id, roll);
    case "open":
      return openChest(run, roll);
    case "drink":
      return drink(run, roll);
    case "rest": {
      const healed = heal(hero, CAMPFIRE_HEALS);
      say(run, `Rested by the fire: +${healed}.`);
      return outcome(run, 0, { top: "COZY...", bottom: `+${hearts(healed)}`, tone: "good", event: "heal", cleared: true });
    }
    case "key":
      return door(run, 0);
    case "force":
      return door(run, Math.max(1, roll));
    case "buyPotion":
      return buy(run, "potion");
    case "buyBomb":
      return buy(run, "bomb");
    case "leave":
      return outcome(run, 0, { top: "", bottom: "", tone: "calm", event: "slip", cleared: true });
  }
}

const ROLLED: ReadonlySet<ChoiceId> = new Set<ChoiceId>(["fight", "sneak", "jump", "disarm", "open", "drink", "force"]);

/** Whether the choice is settled by a roll of the die. */
export function rolls(id: ChoiceId): boolean {
  return ROLLED.has(id);
}

export function dead(run: Run): boolean {
  return run.hero.hearts <= 0;
}

export function won(run: Run): boolean {
  return run.at === ROOMS - 1 && run.cleared;
}

/** Walks on to the next room, if there is one: the dragon's room is the last. */
export function walkOn(run: Run): void {
  if (run.at >= ROOMS - 1) return;
  run.at += 1;
  run.cleared = false;
  run.awake = false;
}

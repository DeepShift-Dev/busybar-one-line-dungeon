// Plays src/game.ts thousands of times with three kinds of player, to see how often a run is won, how long it
// takes, and how much gold it brings. No BUSY Bar is needed: the emulator's own Node runs this file as it is.
//
//   "$HOME/Applications/BUSY Bar Emulator.app/Contents/Resources/node/bin/node" tools/simulate.ts [runs]
//
// Players:
//   careful  picks the likelier roll, drinks at 2 hearts or less, bombs the hard foes, flees when one heart is left;
//            uses a key on a door, forces it only when healthy; takes healing between floors when low, else a shield, bombs or a sword
//   brave    always fights (a child who loves the sword), drinks only at 1 heart, opens every chest, forces doors,
//            takes the sword when offered
//   random   picks any choice it is offered, and any item offered
import type { Choice, Perk, Run } from "../src/game.ts";
import { ROOMS, offerOf, act, choices, d20, dead, foeHere, giftDue, makeRng, newRun, rolls, takeGift, walkOn, won } from "../src/game.ts";

type Player = (run: Run, list: Choice[]) => Choice;
type Gifter = (run: Run) => Perk;

const chance = (need: number): number => (need <= 1 ? 0.95 : Math.max(0.05, (21 - need) / 20));

function find(list: Choice[], id: string): Choice | undefined {
  return list.find((c) => c.id === id && c.able);
}

const careful: Player = (run, list) => {
  const hero = run.hero;
  const room = run.rooms[run.at];
  const potion = find(list, "potion");
  if (potion && hero.hearts <= 2) return potion;
  if (room.kind === "trader") {
    return find(list, "buyPotion") ?? (hero.bombs === 0 ? find(list, "buyBomb") : undefined) ?? (find(list, "leave") as Choice);
  }
  if (room.kind === "camp") return list[0];
  if (room.kind === "door") {
    const force = find(list, "force") as Choice;
    return find(list, "key") ?? (hero.hearts >= 4 && chance(force.need) >= 0.5 ? force : (find(list, "leave") as Choice));
  }
  if (room.kind === "chest" && !foeHere(run)) return hero.hearts >= 2 ? (find(list, "open") as Choice) : (find(list, "leave") as Choice);
  if (room.kind === "fountain") return hero.hearts <= 3 ? (find(list, "drink") as Choice) : (find(list, "leave") as Choice);
  if (room.kind === "trap") {
    const disarm = find(list, "disarm") as Choice;
    return hero.hearts >= 4 && chance(disarm.need) >= 0.5 ? disarm : (find(list, "jump") as Choice);
  }
  const bomb = find(list, "bomb");
  if (room.kind === "dragon") return bomb ?? (find(list, "fight") as Choice);
  const fight = find(list, "fight") as Choice;
  const sneak = find(list, "sneak") as Choice;
  const best = chance(fight.need) >= chance(sneak.need) - 0.1 ? fight : sneak;
  if (bomb && chance(best.need) < 0.45 && run.at >= 8) return bomb;
  const flee = find(list, "flee");
  if (flee && hero.hearts === 1 && chance(best.need) < 0.7) return flee;
  return best;
};

const brave: Player = (run, list) => {
  const potion = find(list, "potion");
  if (potion && run.hero.hearts <= 1) return potion;
  return find(list, "fight") ?? find(list, "jump") ?? find(list, "open") ?? find(list, "key") ?? find(list, "force") ?? find(list, "drink") ?? find(list, "rest") ?? find(list, "buyPotion") ?? list[list.length - 1];
};

/** The first of `wanted` that is on offer. */
function pickFrom(run: Run, wanted: Perk[]): Perk {
  const offer = offerOf(run).map((g) => g.id);
  return wanted.find((id) => offer.includes(id)) ?? offer[0];
}
const carefulGift: Gifter = (run) => pickFrom(run, run.hero.hearts <= 2 ? ["hearts", "potions", "shield"] : ["shield", "bombs", "sword", "potions", "boots", "hearts"]);
const braveGift: Gifter = (run) => pickFrom(run, ["sword", "bombs", "shield"]);

// Seeded, so every run of this script prints the same numbers.
const whim = makeRng(424242);
const random: Player = (run, list) => {
  const able = list.filter((c) => c.able);
  return able[Math.floor(whim() * able.length)] ?? list[0];
};
const randomGift: Gifter = (run) => {
  const offer = offerOf(run);
  return offer[Math.floor(whim() * offer.length)].id;
};

interface Tally {
  wins: number;
  rolls: number;
  actions: number;
  gold: number;
  diedAt: number[];
  longest: number;
}

function play(player: Player, gifter: Gifter, easy: boolean, seed: number, tally: Tally): void {
  const rng = makeRng(seed);
  const run = newRun(rng, easy);
  let rolled = 0;
  let acted = 0;
  for (;;) {
    if (giftDue(run)) takeGift(run, gifter(run));
    const list = choices(run);
    const choice = player(run, list);
    const roll = rolls(choice.id) ? d20(rng) : 0;
    if (roll) rolled += 1;
    acted += 1;
    act(run, choice.id, roll);
    if (dead(run)) {
      tally.diedAt[run.at] += 1;
      break;
    }
    if (won(run)) {
      tally.wins += 1;
      tally.gold += run.hero.gold;
      break;
    }
    if (run.cleared) walkOn(run);
    if (acted > 500) throw new Error(`run ${seed} does not end`);
  }
  tally.rolls += rolled;
  tally.actions += acted;
  tally.longest = Math.max(tally.longest, acted);
}

const runs = Number(process.argv[2] ?? 20000);
const players: Array<[string, Player, Gifter]> = [["careful", careful, carefulGift], ["brave", brave, braveGift], ["random", random, randomGift]];
// About how long a run lasts on the bar: a walk is 1.6 s, a choice with its roll and words about 4 s, a choice
// without a roll 2.5 s, plus the time a player takes to choose (2 s).
for (const easy of [false, true]) {
  console.log(easy ? "\nEASIER ROLLS" : "NORMAL");
  for (const [name, player, gifter] of players) {
    const tally: Tally = { wins: 0, rolls: 0, actions: 0, gold: 0, diedAt: new Array(ROOMS).fill(0), longest: 0 };
    for (let i = 1; i <= runs; i += 1) play(player, gifter, easy, i * 7919 + (easy ? 1 : 0), tally);
    const perRun = tally.actions / runs;
    const rollsPerRun = tally.rolls / runs;
    const seconds = ROOMS * 1.6 + rollsPerRun * 4 + (perRun - rollsPerRun) * 2.5 + perRun * 2;
    console.log(
      `${name.padEnd(8)} wins ${((100 * tally.wins) / runs).toFixed(1).padStart(5)}%  choices/run ${perRun.toFixed(1)}  rolls/run ${rollsPerRun.toFixed(1)}  ` +
        `longest ${tally.longest}  gold on a win ${(tally.gold / Math.max(1, tally.wins)).toFixed(1)}  ~${Math.round(seconds)} s a full run`,
    );
    console.log(`         fell in room: ${tally.diedAt.map((n) => ((100 * n) / runs).toFixed(0)).join(" ")} (% of runs, rooms 1-12)`);
  }
}

// Is every dungeon fair? For 1,000 dungeons, the careful player plays each one 300 times with other dice.
// A dungeon is the same twelve rooms; only the rolls change. Prints the worst and best dungeon's win rate.
{
  let worst = 1;
  let bestRate = 0;
  for (let layout = 1; layout <= 1000; layout += 1) {
    let wins = 0;
    for (let t = 0; t < 300; t += 1) {
      const run = newRun(makeRng(layout * 104729), false);
      const dice = makeRng(layout * 7 + t * 31337 + 1);
      for (let acted = 0; acted < 500; acted += 1) {
        if (giftDue(run)) takeGift(run, carefulGift(run));
        const choice = careful(run, choices(run));
        act(run, choice.id, rolls(choice.id) ? d20(dice) : 0);
        if (dead(run)) break;
        if (won(run)) {
          wins += 1;
          break;
        }
        if (run.cleared) walkOn(run);
      }
    }
    worst = Math.min(worst, wins / 300);
    bestRate = Math.max(bestRate, wins / 300);
  }
  console.log(`\nEvery dungeon (careful, normal rolls): the hardest of 1000 is won ${(100 * worst).toFixed(0)}% of the time, the easiest ${(100 * bestRate).toFixed(0)}%.`);
}

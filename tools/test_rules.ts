// Checks the rules in src/game.ts with fixed rolls. No BUSY Bar is needed: the emulator's own Node runs it as is.
//
//   "$HOME/Applications/BUSY Bar Emulator.app/Contents/Resources/node/bin/node" tools/test_rules.ts
//
// Prints one line per check and exits with 1 if any fails.
import type { Run } from "../src/game.ts";
import { MOODS, moodOf, CRIT_GOLD, FUMBLE_GOLD, d20, GIFTS, OFFERED, SHIELD_HITS, offerOf, DOOR, DRAGON, DRAGON_HITS, EASY_BONUS, FOES, LUCKY_GOLD, MAX_HEARTS, MIMIC, ROOMS, act, choices, foeHere, giftDue, makeRng, newRun, roomName, succeeds, takeGift, walkOn, won } from "../src/game.ts";

let failed = 0;
function check(name: string, ok: boolean): void {
  console.log(`${ok ? "ok  " : "FAIL"}  ${name}`);
  if (!ok) failed += 1;
}

/** A run whose room `at` is `kind` (ref as given), the hero as given. */
function runAt(kind: Run["rooms"][number]["kind"], at: number, easy = false, ref = 0): Run {
  const run = newRun(makeRng(1), easy);
  const rooms = run.rooms.map((room, i) => (i === at ? { kind, ref } : room));
  return { ...run, rooms, at };
}

check("a 20 always succeeds, a 1 always fails", succeeds(20, 25) && !succeeds(1, 2) && succeeds(10, 10) && !succeeds(9, 10));

{
  const run = runAt("foe", 0);
  const foe = FOES[0][0];
  const o = act(run, "fight", 20);
  check("a fight won on a 20 brings double gold and is a critical", o.cleared && run.hero.gold === foe.gold * 2 + CRIT_GOLD && o.top === "20! CRITICAL!" && o.natural === "crit");
}
{
  const run = runAt("foe", 0);
  const o = act(run, "fight", 1);
  check("a missed fight costs hearts and the foe stays", !o.cleared && run.hero.hearts === MAX_HEARTS - FOES[0][0].hurt && o.event === "hurt");
}
{
  const run = runAt("foe", 0, true);
  const fight = choices(run).find((c) => c.id === "fight");
  check("easier rolls lower the number to roll", fight !== undefined && fight.need === Math.max(2, FOES[0][0].fight - EASY_BONUS));
}
{
  const run = runAt("foe", 0);
  run.hero.gold = 5;
  act(run, "flee", 0);
  check("fleeing drops half the gold, rounded up", run.hero.gold === 2 && run.cleared);
  const broke = runAt("foe", 0);
  check("no gold, no fleeing", !choices(broke).some((c) => c.id === "flee"));
}
{
  const run = runAt("dragon", ROOMS - 1);
  check("the dragon cannot be sneaked past", !choices(run).some((c) => c.id === "sneak"));
  for (let i = 0; i < DRAGON_HITS - 1; i += 1) act(run, "fight", 19);
  check("the dragon stands until its last hit", !run.cleared && !won(run));
  const o = act(run, "fight", 19);
  check("three hits beat the dragon and win the run (three in a row: the lucky gold too)", o.beaten && won(run) && run.hero.gold === DRAGON.gold + LUCKY_GOLD && o.lucky !== null);
}
{
  const run = runAt("chest", 0);
  act(run, "open", 2);
  const bitten = run.hero.hearts === MAX_HEARTS - 1;
  const second = runAt("chest", 0);
  act(second, "open", 15);
  check("a chest bites on 1-2 and holds a bomb on 14-17", bitten && second.hero.bombs === 1);
}
{
  const run = runAt("trader", 4);
  run.hero.gold = 3;
  const o = act(run, "buyPotion", 0);
  check("the trader refuses without enough gold, and says why", o.event === "refused" && run.hero.gold === 3 && o.bottom === "NEED 4 GOLD");
}
{
  let ok = true;
  for (let seed = 1; seed <= 2000 && ok; seed += 1) {
    const run = newRun(makeRng(seed), false);
    ok = run.rooms.length === ROOMS && run.rooms[ROOMS - 1].kind === "dragon" && run.rooms.filter((r) => r.kind === "dragon").length === 1;
    for (let at = 0; at < ROOMS && ok; at += 1) {
      ok = choices(run).length > 0;
      walkOn(run);
    }
  }
  check("2000 dungeons: twelve rooms, one dragon at the end, a choice in every room", ok);
}

{
  const run = runAt("chest", 4, false, 1);
  check("a mimic looks like any chest until it is opened", roomName(run) === "CHEST" && !foeHere(run));
  const o = act(run, "open", 15);
  const ids = choices(run).map((c) => c.id);
  check("opened, a mimic wakes: the room is a fight, nothing found", o.top === "A MIMIC!" && !o.cleared && foeHere(run) && roomName(run) === "MIMIC" && ids.includes("fight") && ids.includes("sneak") && run.hero.hearts === MAX_HEARTS);
  const win = act(run, "fight", 20);
  check("a beaten mimic leaves a key", win.beaten && run.hero.keys === 1 && win.bottom === `+${MIMIC.gold * 2} GOLD +KEY`);
  walkOn(run);
  check("walking on, the next room is not a woken mimic", !run.awake);
}
{
  const run = runAt("door", 1);
  check("a locked door without a key: force it or walk on", choices(run).map((c) => c.id).join(",") === "force,leave");
  run.hero.keys = 1;
  const o = act(run, "key", 0);
  check("a key opens a door with no roll, for the floor's gold", o.cleared && run.hero.keys === 0 && run.hero.gold === DOOR.gold[0]);
  const stuck = runAt("door", 5);
  act(stuck, "force", 1);
  check("forcing a door and missing costs a heart and leaves it shut", stuck.cleared && stuck.hero.hearts === MAX_HEARTS - 1 && stuck.hero.gold === 0);
}
{
  const run = runAt("foe", 4);
  walkOn(run);
  const before = run.rooms[run.at];
  run.at = 4;
  run.cleared = false;
  check("a gift is due at the top of floor 2, not before", giftDue(run) && !giftDue(runAt("foe", 3)) && before !== undefined);
  takeGift(run, "sword");
  const fight = choices(run).find((c) => c.id === "fight");
  check("the sharp sword makes fight numbers 1 lower, and the gift is not due again", fight !== undefined && fight.need === FOES[1][0].fight - 1 && !giftDue(run));
  const hurt = runAt("foe", 8);
  hurt.perks.push("sword");
  hurt.hero.hearts = 1;
  takeGift(hurt, "hearts");
  check("full hearts brings every heart back", hurt.hero.hearts === MAX_HEARTS);
}
{
  const run = runAt("foe", 0);
  run.hero.hearts = 3;
  const rat = (): void => {
    run.cleared = false;
  };
  act(run, "fight", 19);
  rat();
  act(run, "fight", 19);
  rat();
  const third = act(run, "fight", 19);
  check("three good rolls in a row bring a heart back", third.lucky === "+1 HEART" && run.hero.hearts === 4 && run.streak === 0);
  const full = runAt("foe", 0);
  for (let i = 0; i < 2; i += 1) {
    act(full, "fight", 19);
    full.cleared = false;
  }
  const gold = full.hero.gold;
  const o = act(full, "fight", 19);
  check("with every heart there, the bonus is gold", o.lucky === `+${LUCKY_GOLD} GOLD` && full.hero.gold === gold + FOES[0][0].gold + LUCKY_GOLD);
  const broken = runAt("foe", 0);
  act(broken, "fight", 19);
  broken.cleared = false;
  act(broken, "fight", 1);
  check("a bad roll starts the streak over", broken.streak === 0);
}

{
  const run = runAt("foe", 4);
  const offer = offerOf(run).map((g) => g.id);
  const again = offerOf(run).map((g) => g.id);
  check("between floors, three different items are offered, the same each time for the same dungeon", offer.length === OFFERED && new Set(offer).size === OFFERED && offer.join() === again.join());
  let varied = false;
  for (let seed = 2; seed < 40 && !varied; seed += 1) varied = offerOf({ ...newRun(makeRng(seed), false), at: 4 }).map((g) => g.id).join() !== offer.join();
  check("other dungeons offer other items", varied);
  check("every item's words are a bonus, never a minus", GIFTS.every((g) => !/-\d/.test(g.says + g.tip)));
  takeGift(run, "shield");
  const o = act(run, "fight", 1);
  check("a shield stops the next hits: no heart lost, and says so", o.bottom === "BLOCKED!" && run.hero.hearts === MAX_HEARTS && run.hero.shield === SHIELD_HITS - 1);
  takeGift(run, "bombs");
  takeGift(run, "potions");
  check("a bomb item gives one bomb, a potions item two potions", run.hero.bombs === 1 && run.hero.potions === 3);
}

{
  const run = runAt("foe", 0);
  run.hero.hearts = 3;
  act(run, "sneak", 20);
  check("a natural 20 always works and brings a heart back", run.cleared && run.hero.hearts === 4);
  const fumble = runAt("foe", 0);
  fumble.hero.gold = 3;
  const o = act(fumble, "fight", 1);
  check("a natural 1 always fails, costs the heart, and drops gold", o.top === "1. FUMBLE!" && o.natural === "fumble" && fumble.hero.gold === 3 - FUMBLE_GOLD && fumble.hero.hearts === MAX_HEARTS - FOES[0][0].hurt);
  const chest = runAt("chest", 0);
  check("a chest's roll has no natural 20 or 1", act(chest, "open", 20).natural === null);
}
{
  // A fair die: 200,000 rolls from a clock-seeded generator, every face within 3% of a twentieth, and a chi-square
  // test against an even spread (19 degrees of freedom: 43.8 is the 0.1% level).
  const dice = makeRng(Date.now() >>> 0);
  const counts = new Array(21).fill(0);
  const rolls = 200000;
  for (let i = 0; i < rolls; i += 1) counts[d20(dice)] += 1;
  const expected = rolls / 20;
  const chi = counts.slice(1).reduce((sum, n) => sum + ((n - expected) ** 2) / expected, 0);
  check(`the die is fair: faces 1-20 only, each about 5% (chi-square ${chi.toFixed(1)})`, counts[0] === 0 && counts.slice(1).every((n) => Math.abs(n - expected) / expected < 0.03) && chi < 43.8);
}

{
  // A foe's mood moves its numbers: find one of each in some dungeons and compare with its plain numbers.
  const seen = new Set<string>();
  let ok = true;
  for (let seed = 1; seed < 400 && seen.size < 3; seed += 1) {
    const run = newRun(makeRng(seed), false);
    for (let at = 0; at < ROOMS - 1; at += 1, walkOn(run)) {
      const mood = moodOf(run);
      if (mood === null || run.rooms[run.at].kind !== "foe") continue;
      seen.add(mood);
      const foe = FOES[Math.floor(run.at / 4)][run.rooms[run.at].ref];
      const list = choices(run);
      const fight = list.find((c) => c.id === "fight")?.need;
      const sneak = list.find((c) => c.id === "sneak")?.need;
      ok = ok && fight === Math.max(2, foe.fight - MOODS[mood].fight) && sneak === Math.max(2, (foe.sneak ?? 0) - MOODS[mood].sneak);
    }
  }
  check("foes asleep, on guard or worn out move the fight and sneak numbers", ok && seen.size === 3);
}

process.exit(failed > 0 ? 1 : 0);

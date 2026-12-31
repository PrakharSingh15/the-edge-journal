import test from "node:test";
import assert from "node:assert/strict";
import { achievements, unlocked, targetValue } from "./src/awards.mjs";
const month = "2026-03";
const book = (rows, amount = 100) =>
  achievements(rows, { [month]: amount }, month);
function t(day, profit, extra = {}) {
  const date = month + "-" + String(day).padStart(2, "0");
  return {
    id: "t" + day,
    side: "Long",
    entry: 100,
    exit: 100 + profit,
    size: 1,
    fees: 0,
    feestatus: "known",
    opened: date + "T09:00",
    closed: date + "T10:00",
    stop: 90,
    ...extra,
  };
}
test("Records use positive net after fees, exclude opens and ties and survive a later loss", () => {
  const rows = [
    t(1, -5),
    t(2, 100, { fees: 5 }),
    t(3, 95),
    t(4, 500, { closed: "" }),
    t(5, 101, { fees: 2 }),
    t(6, -99),
  ];
  assert.deepEqual(
    book(rows)
      .awards.filter((x) => x.type === "best")
      .map((x) => x.amount),
    [99, 95],
  );
  assert.deepEqual(book(rows).awards, book(rows.reverse()).awards);
  assert.deepEqual(book([t(1, 0), t(2, -4)]).awards, []);
});
test("First crossing on day seven versus eight, target edit, month rollover and backfill", () => {
  const rows = [t(7, 100), t(8, 20), t(9, -60)];
  assert.equal(book(rows).awards.find((a) => a.type === "fast").day, 7);
  assert.equal(book(rows, 120).awards.find((a) => a.type === "goal").day, 8);
  assert.equal(book(rows, 0).reached, false);
  assert.equal(book(rows).current, 60);
  assert.equal(book(rows).reached, true);
  assert.equal(book([t(2, -30), ...rows]).reached, false);
  const next = achievements(rows, { [month]: 100 }, "2026-04");
  assert.equal(next.reached, false);
  assert.equal(next.current, 0);
  assert.equal(next.awards.length, 2);
});
test("Unconfirmed fees and simultaneous closes cannot cause an early crossing", () => {
  const pair = [t(1, 150), t(1, -70, { id: "loss" })];
  assert.equal(book(pair).reached, false);
  assert.equal(book(pair.reverse()).reached, false);
  const waiting = book([t(1, 100, { feestatus: "unknown" }), t(2, 110)]);
  assert.equal(waiting.provisional, true);
  assert.equal(waiting.awards.length, 0);
  assert.equal(book([t(1, 100)]).awards.length, 2);
});
test("A split counts once and an omitted stop resets the streak", () => {
  const rows = Array.from({ length: 10 }, (_, i) =>
    t(i + 1, -1, { entryid: String(i) }),
  );
  const split = { ...rows[0], id: "extra" };
  assert.equal(book([...rows.slice(0, 9), split]).awards.length, 0);
  assert.equal(book([...rows, split]).awards[0].type, "habit");
  assert.equal(book([...rows, t(11, 0)]).awards.length, 1);
  assert.equal(book([...rows, { ...split, stop: null }]).streak, 9);
  assert.equal(book([...rows, t(11, 0, { stop: null })]).streak, 0);
});
test("Only newest new card per type celebrates, no repeat on reload or deletion", () => {
  const empty = book([]),
    lots = book([t(1, 10), t(2, 20), t(3, 70)]);
  assert.equal(lots.awards.length, 4);
  assert.equal(unlocked(empty, lots).length, 2);
  assert.deepEqual(unlocked(lots, lots), []);
  assert.deepEqual(unlocked(lots, empty), []);
});
test("Monthly amounts have a finite range and explicit precision", () => {
  for (const x of [-1, null, Infinity, 1e14, "25", 1.009])
    assert.throws(() => targetValue(x));
  for (const x of [0, 5.01, 1e12]) assert.equal(targetValue(x), x);
});

test("Each monthly medal belongs only to its qualifying crossing, and corrections can lock it again", () => {
  const rows = [t(4, 80), t(9, 40)];
  const types = (rows, limit) => book(rows, limit).awards.map((a) => a.type);
  assert.deepEqual(types([], 80), []);
  assert.deepEqual(types(rows, 80), ["fast", "best"]);
  assert.deepEqual(types(rows, 120), ["goal", "best"]);
  assert.deepEqual(types(rows, 150), ["best"]);
  assert.deepEqual(types([t(4, -10)], 150), []);
});

const ruleset = {
  title: "Retest",
  kind: "strategy",
  rules: "Confirm level\nWait for close",
};
const session = {
  book: { riskBudget: 10, maxTrades: 1 },
  today: "2026-03-22",
  docs: [ruleset],
};
const attempt = (day, extra = {}) =>
  t(day, -2, {
    notes: "Review saved",
    strategy: "Retest",
    checks: JSON.stringify([
      ["Confirm level", "yes"],
      ["Wait for close", "yes"],
    ]),
    ...extra,
  });
const track = (rows, ctx = {}) =>
  achievements(rows, {}, month, { ...session, ...ctx });
const days = (n) => Array.from({ length: n }, (_, i) => attempt(i + 1));
test("Normal losses can earn each process medal. The counts and dates use the saved history", () => {
  const almost = track(days(4));
  assert.deepEqual(almost.runs, {
    review: 4,
    plan: 4,
    pace: 4,
    budget: 4,
    habit: 4,
  });
  assert.equal(almost.awards.length, 0);
  const complete = track(days(10).reverse());
  assert.deepEqual(complete.awards.map((a) => a.type).sort(), [
    "budget",
    "habit",
    "pace",
    "plan",
    "review",
  ]);
  assert.equal(
    complete.awards.find((a) => a.type === "budget").date.slice(0, 10),
    "2026-03-10",
  );
  assert.equal(unlocked(almost, complete).length, 5);
  assert.equal(unlocked(complete, complete).length, 0);
});
test("Notes count once per close day. Quiet days are skipped, today's note is pending and a missed day breaks the run", () => {
  const rows = [
    attempt(1),
    attempt(3),
    attempt(3, { id: "second", notes: "" }),
    attempt(6),
    attempt(7),
    attempt(12, { notes: "   " }),
  ];
  const today = track(rows, { today: "2026-03-12" });
  assert.equal(today.runs.review, 4);
  assert.equal(today.reviewDue, true);
  assert.equal(track(rows).runs.review, 0);
  assert.equal(track([...rows, attempt(12, { id: "another" })]).runs.review, 5);
  assert.equal(
    track([attempt(1, { closed: "2026-03-03T12:00" }), attempt(3)]).runs.review,
    1,
  );
});
test("Daily limits count opens and wait for the end of the local day. A breach resets only the relevant streak", () => {
  const partial = track(days(5), { today: "2026-03-05" });
  assert.equal(partial.runs.pace, 4);
  assert.equal(partial.entriesToday, 1);
  assert.equal(track(days(5), { today: "2026-03-06" }).runs.pace, 5);
  const extra = attempt(4, { id: "open", closed: "", exit: null });
  const revised = track([...days(5), extra]);
  assert.equal(revised.runs.pace, 1);
  assert.equal(revised.runs.review, 5);
  assert.equal(revised.runs.budget, 5);
  assert.equal(track(days(8), { book: {} }).runs.pace, 0);
});
test("Missing, missed, conflicting or outdated playbook responses cannot satisfy the checklist", () => {
  for (const checks of [
    "[]",
    '[["Confirm level","yes"]]',
    '[["Confirm level","yes"],["Wait for close","no"]]',
    '[["Confirm level","yes"],["Wait for close","yes"],["Wait for close","no"]]',
  ]) {
    const result = track([...days(4), attempt(5, { checks }), attempt(6)]);
    assert.equal(result.runs.plan, 1);
    assert.ok(!result.awards.some((a) => a.type === "plan"));
  }
  assert.equal(track(days(5), { docs: [] }).runs.plan, 0);
  assert.equal(
    track(days(5), { docs: [{ ...ruleset, rules: "New rule" }] }).runs.plan,
    0,
  );
});
test("Split exits count once, sum risk and need stops and checks on all fragments", () => {
  const rows = [...days(9), attempt(10, { entryid: "split", size: 0.4 })];
  const split = attempt(10, { id: "tail", entryid: "split", size: 0.6 });
  const done = track([...rows, split]);
  assert.equal(done.runs.budget, 10);
  assert.equal(done.runs.pace, 10);
  assert.equal(done.runs.plan, 10);
  assert.equal(track([...rows, { ...split, size: 0.61 }]).runs.budget, 0);
  assert.equal(track([...rows, { ...split, stop: null }]).runs.budget, 0);
  assert.equal(track([...rows, { ...split, checks: "[]" }]).runs.plan, 0);
  assert.equal(track([...rows, { ...split, closed: "" }]).runs.budget, 9);
});
test("Budget equality, short entries, corrections, limit edits and repeat runs", () => {
  const rows = [
    ...days(9),
    attempt(10, { side: "Short", stop: 110, exit: 102 }),
  ];
  assert.equal(track(rows).runs.budget, 10);
  assert.equal(track(rows, { book: { riskBudget: 0 } }).runs.budget, 0);
  assert.equal(track(rows, { book: { riskBudget: 9 } }).runs.budget, 0);
  const second = [
    ...rows,
    attempt(11, { stop: null }),
    ...days(10).map((x, i) => attempt(i + 12)),
  ];
  assert.equal(
    track(second).awards.filter((a) => a.type === "budget").length,
    2,
  );
  assert.equal(
    track(days(21)).awards.filter((a) => a.type === "budget").length,
    1,
  );
});

test("A revised crossing unlocks its new medal type only once", () => {
  const rows = [t(5, 60), t(11, 50)];
  const early = book(rows, 60),
    later = book(rows, 100);
  assert.deepEqual(
    unlocked(early, later).map((x) => x.type),
    ["goal"],
  );
  assert.deepEqual(unlocked(later, later), []);
});

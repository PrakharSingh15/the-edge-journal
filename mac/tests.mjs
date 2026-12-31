import test from "node:test";
import assert from "node:assert/strict";
import {
  stats,
  exitStats,
  normalize,
  pnl,
  rr,
  groups,
  within,
  split,
} from "./src/model.mjs";
const row = {
  currency: "USD",
  symbol: "ABC",
  entry: 100,
  size: 10,
  side: "Long",
  opened: "2025-01-01T12:00",
  closed: "2025-01-02T12:00",
  exit: 110,
};
const trade = (changes = {}) => normalize({ ...row, ...changes });
test("Fees and short directions, net R", () => {
  assert.equal(pnl(trade({ fees: 5 })), 95);
  assert.equal(pnl(trade({ fees: 5, side: "Short" })), -105);
  assert.equal(rr(trade({ fees: 5, side: "Short", stop: 110 })), -1.05);
  assert.equal(rr(trade()), null);
});
test("Open trades are excluded, flats count in expectancy and win rate", () => {
  const s = stats([
    trade(),
    trade({ exit: 95 }),
    trade({ exit: 100 }),
    trade({ closed: "", exit: "" }),
  ]);
  assert.equal(s.n, 3);
  assert.equal(s.flat, 1);
  assert.equal(s.net, 50);
  assert.equal(s.avg, 50 / 3);
  assert.equal(s.rate, 100 * (1 / 3));
  assert.equal(s.pf, 2);
});
test("Close date controls drawdown, month and grouping", () => {
  const a = trade({ closed: "2025-02-01T00:01", strategy: "A" });
  const b = trade({ opened: "2025-01-02T10:01", exit: 94, strategy: "B" });
  assert.deepEqual(
    stats([a, b]).curve.map((x) => x.value),
    [-60, 40],
  );
  assert.equal(stats([a, b]).dd, 60);
  assert.deepEqual(within([a, b], "This month", new Date(2025, 1, 4)), [a]);
  assert.equal(groups([a, b], "strategy")[0].name, "A");
});
test("Validation rejects incomplete, invalid or inconsistent entries", () => {
  for (const v of [
    { exit: "" },
    { closed: "" },
    { size: 0 },
    { fees: -1 },
    { entry: NaN },
    { stop: 101 },
    { discipline: 11 },
    { currency: "BAD" },
    { closed: "2025-01-01T11:59" },
    { closed: "2025-02-31T10:00" },
  ])
    assert.throws(() => trade(v));
});
test("Small samples and missing labels cannot generate a pattern", () => {
  const a = trade({ strategy: "A" }),
    b = trade({ strategy: "B", exit: 90 });
  assert.equal(split([a, a, a, b, b]), null);
  assert.equal(split([a, a, a, trade(), trade(), trade()]), null);
  const tree = split([a, a, a, b, b, b]);
  assert.equal(tree.key, "strategy");
  assert.equal(tree.avg, 100);
  assert.equal(tree.other, -100);
});
test("No closed trades means no rates, expectancy or profit factor", () => {
  const s = stats([]);
  assert.equal(s.avg, null);
  assert.equal(s.rate, null);
  assert.equal(s.pf, null);
});
import { matchFills } from "./src/executions.mjs";
test("Partial close executions allocate fees and match the oldest lot first", () => {
  const fills = [
    ["buy", 100, 5],
    ["buy", 105, 2],
    ["sell", 110, 6],
    ["sell", 115, 1],
  ].map(([transaction_type, price, quantity], i) => ({
    tradingsymbol: "XYZ",
    price,
    transaction_type,
    quantity,
    fees: quantity,
    fill_timestamp: "2025-02-01 10:00:0" + i,
  }));
  const a = matchFills(fills, "INR");
  assert.equal(a.length, 3);
  assert.deepEqual(
    a.map((t) => t.size),
    [5, 1, 1],
  );
  assert.equal(stats(a).net, 51);
  assert.throws(() => matchFills(fills.slice(1), "INR"));
});
test("Session day windows start Monday, including on Sunday", () => {
  const t = trade({ closed: "2025-01-05T16:00" });
  assert.equal(within([t], "This week", new Date(2025, 0, 5)).length, 1);
  assert.equal(within([t], "This week", new Date(2025, 0, 6)).length, 0);
});
test("Excursion figures reflect long and short positions", () => {
  const long = trade({ high: 120, low: 95, fees: 4 }),
    short = trade({ side: "Short", exit: 95, high: 120, low: 90 });
  assert.equal(exitStats(long).best, 196);
  assert.equal(exitStats(long).capture, 50);
  assert.equal(exitStats(short).mae, -200);
  assert.equal(exitStats(short).mfe, 100);
});
test("Exit review requires a closed trade and both recorded extremes", () => {
  assert.equal(exitStats(trade()), null);
  assert.equal(exitStats(trade({ high: 115 })), null);
  assert.equal(exitStats(trade({ low: 80 })), null);
  assert.equal(exitStats({ ...trade({ low: 80, high: 115 }), closed: "" }), null);
});

import { risk, pnl, round } from "./model.mjs";
export const feeMissing = (t) =>
  t.feestatus === "unknown" || (!t.feestatus && !t.fees);
export function newRule(d, trades, version) {
  const { type, strategy = "", item = "", limit } = d;
  if (
    !["risk", "daily", "check"].includes(type) ||
    typeof strategy !== "string" ||
    strategy.length > 80 ||
    typeof item !== "string" ||
    item.length > 400
  )
    throw Error("Check rule details.");
  if (
    type === "check"
      ? !item.trim()
      : !(
          +limit > 0 &&
          +limit <= 1e12 &&
          (type !== "daily" || Number.isInteger(+limit))
        )
  )
    throw Error("Enter a valid rule or positive limit.");
  return {
    version,
    type,
    limit: type === "check" ? null : +limit,
    strategy: strategy.trim(),
    item: type === "check" ? item.trim() : "",
    started: new Date().toISOString(),
    cut: trades.reduce(
      (last, t) => (t.closed && t.opened > last ? t.opened : last),
      "",
    ),
    kept: 0,
  };
}
export function groupEntries(trades) {
  const groups = new Map();
  for (const t of trades) {
    const k = t.entryid
      ? "id:" + t.entryid
      : t.execution?.split("/").length === 4
        ? "fill:" +
          t.symbol +
          "|" +
          t.execution.split("/").slice(0, 2).join("/")
        : "row:" + t.id;
    if (!groups.has(k)) groups.set(k, []);
    groups.get(k).push(t);
  }
  return Array.from(groups.values());
}
export function dailyEntries(trades, date) {
  return groupEntries(trades).filter(([t]) => t.opened.slice(0, 10) === date)
    .length;
}
export function evaluate(rule, trades) {
  const entries = groupEntries(trades).sort(([a], [b]) =>
    a.opened.localeCompare(b.opened),
  );
  const offsets = new Map(),
    perDay = new Map(),
    perTime = new Map(),
    results = [];
  for (const [t] of entries)
    perTime.set(t.opened, (perTime.get(t.opened) || 0) + 1);
  for (const rows of entries) {
    const t = rows[0],
      date = t.opened.slice(0, 10);
    const n = (perDay.get(date) || 0) + 1;
    perDay.set(date, n);
    const prior = offsets.get(t.opened) || 0;
    offsets.set(t.opened, prior + 1);
    if (
      rows.some((x) => !x.closed) ||
      (rule.strategy && !rows.some((x) => x.strategy === rule.strategy))
    )
      continue;
    let fail = null,
      detail = "Conflicting entry details";
    if (
      rows.every(
        (x) =>
          x.symbol === t.symbol &&
          x.opened === t.opened &&
          x.side === t.side &&
          x.strategy === t.strategy,
      )
    ) {
      if (rule.type === "risk") {
        if (rows.some((x) => x.stop == null)) detail = "Missing initial stop";
        else {
          const r = round(rows.reduce((s, x) => s + risk(x), 0));
          fail = r > rule.limit;
          detail = "Risk " + r;
        }
      } else if (rule.type === "daily") {
        const peers = perTime.get(t.opened);
        const start = n - prior,
          end = start + peers - 1;
        if (start > rule.limit || end <= rule.limit) {
          fail = start > rule.limit;
          detail = peers === 1 ? "Entry " + n : "Entries " + start + "–" + end;
        } else detail = "Same minute · order unknown";
      } else {
        const checks = rows.map(
          (x) =>
            JSON.parse(x.checks || "[]").find(([k]) => k === rule.item)?.[1],
        );
        if (
          checks.every((x) => x === checks[0]) &&
          ["yes", "no"].includes(checks[0])
        ) {
          fail = checks[0] === "no";
          detail = fail ? "Missed" : "Checked";
        } else detail = "Unrecorded or conflicting";
      }
    }
    results.push({
      ids: rows.map((x) => x.id),
      symbol: t.symbol,
      opened: t.opened,
      fail,
      detail,
      net: round(rows.reduce((s, x) => s + pnl(x), 0)),
      missing: rows.some(feeMissing),
    });
  }

  const valid = results.filter((x) => x.fail !== null);
  const first = Math.max(
    0,
    valid.filter((x) => x.opened <= rule.cut).length - 20,
  );
  const sample = valid.slice(first);
  const windows = [];
  for (let i = 0; i < sample.length || !i; i += 20)
    windows.push(summarize(sample.slice(i, i + 20)));
  const start = first ? sample[0]?.opened : "";
  return {
    windows,
    excluded: results.filter((x) => x.fail === null && x.opened >= start),
    rows: results.filter((x) => x.opened >= start),
  };
}
export function summarize(rows) {
  const n = rows.length,
    bad = rows.filter((x) => x.fail).length;
  return {
    rows,
    n,
    bad,
    rate: n ? (100 * bad) / n : null,
    missing: rows.filter((x) => x.missing).length,
    breachedNet: round(
      rows.filter((x) => x.fail).reduce((s, x) => s + x.net, 0),
    ),
    followedNet: round(
      rows.filter((x) => x.fail === false).reduce((s, x) => s + x.net, 0),
    ),
    net: round(rows.reduce((s, x) => s + x.net, 0)),
  };
}

export function comparisonChoice(windows, kept = 0) {
  const complete = windows.filter((w) => w.n === 20).length;
  return {
    complete,
    focus:
      complete > kept && complete >= 2
        ? complete - 1
        : Math.max(1, windows.length - 1),
  };
}

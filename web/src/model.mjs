export const currencies = [
  "USD",
  "INR",
  "EUR",
  "GBP",
  "JPY",
  "CAD",
  "AUD",
  "USDT",
];
export const markets = [
  "Indian Equity",
  "Crypto",
  "Forex",
  "Commodities",
  "Futures",
  "Options",
  "Indices",
  "ETF",
  "CFD",
  "Global Stocks",
];
export const emotions = [
  "Calm",
  "Focused",
  "Confident",
  "Anxious",
  "Fearful",
  "Greedy",
  "Tired",
  "Excited",
];
export const sessions = ["Asia", "London", "New York", "Overlap", "Custom"];
export const fields = [
  "symbol",
  "currency",
  "side",
  "market",
  "opened",
  "closed",
  "entry",
  "exit",
  "size",
  "fees",
  "stop",
  "target",
  "strategy",
  "session",
  "timeframe",
  "emotion",
  "discipline",
  "fomo",
  "revenge",
  "notes",
  "thesis",
  "tags",
  "expiry",
  "strike",
  "option",
  "high",
  "low",
  "grade",
  "mistake",
  "scenario",
  "category",
  "checked",
  "execution",
  "entryid",
  "checks",
  "feestatus",
];
export const pad = (x) => String(x).padStart(2, "0");
export const day = (d) =>
  d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate());
export const local = (d) =>
  day(d) + "T" + pad(d.getHours()) + ":" + pad(d.getMinutes());
export const round = (n) => Math.round(n * 1e8) / 1e8;
export const pnl = (t) =>
  t.closed
    ? round((t.exit - t.entry) * (t.side === "Long" ? 1 : -1) * t.size - t.fees)
    : null;
export const risk = (t) =>
  t.stop != null ? Math.abs(t.entry - t.stop) * t.size : null;
export const rr = (t) => (risk(t) && t.closed ? pnl(t) / risk(t) : null);
const clocks = new Map();
export function wallClock(timezone, now = new Date()) {
  if (!timezone) return local(now);
  let formatter = clocks.get(timezone);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat("en-GB", {
      timeZone: timezone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    });
    if (clocks.size >= 100) clocks.clear();
    clocks.set(timezone, formatter);
  }
  const parts = Object.fromEntries(
    formatter.formatToParts(now).map((x) => [x.type, x.value]),
  );
  return (
    parts.year +
    "-" +
    parts.month +
    "-" +
    parts.day +
    "T" +
    parts.hour +
    ":" +
    parts.minute
  );
}
export function fingerprint(t) {
  return JSON.stringify(
    fields
      .filter((k) => !["checks", "feestatus"].includes(k))
      .map((k) => t[k] ?? null)
      .map((x) => (x === "" ? null : x)),
  );
}
export function normalize(raw, zone) {
  const t = {};
  for (const k of fields) {
    let v = String(raw[k] ?? "").trim();
    if (k === "checks") {
      if (v.length > 5000) throw Error("Checklist too long");
      let a;
      try {
        a = JSON.parse(v || "[]");
      } catch {}
      if (
        !Array.isArray(a) ||
        !a.every(
          (x) =>
            Array.isArray(x) &&
            x.length === 2 &&
            typeof x[0] === "string" &&
            x[0].length <= 400 &&
            ["yes", "no"].includes(x[1]),
        )
      )
        throw Error("Invalid checklist");
      t[k] = JSON.stringify(a);
      continue;
    }
    if (k === "feestatus") {
      t[k] =
        v === "unknown" || !String(raw.fees ?? "").trim() ? "unknown" : "known";
      continue;
    }
    if (v.length > (["notes", "thesis"].includes(k) ? 4000 : 80))
      throw Error(k + " is too long");
    if (
      [
        "size",
        "entry",
        "exit",
        "fees",
        "stop",
        "target",
        "discipline",
        "high",
        "low",
        "strike",
      ].includes(k)
    ) {
      if (!v && k === "fees") v = "0";
      if (!v && !["entry", "size"].includes(k)) {
        t[k] = null;
        continue;
      }
      if (
        !v ||
        !Number.isFinite(+v) ||
        +v > 1e12 ||
        +v < 0 ||
        (!+v && ["size", "entry"].includes(k))
      )
        throw Error("Check " + k + " value");
      if (k === "discipline" && (+v > 10 || !Number.isInteger(+v)))
        throw Error("Discipline must be 0–10");
      t[k] = +v;
    } else if (["fomo", "revenge"].includes(k)) {
      if (!/^(true|yes|1|false|no|0|)$/i.test(v))
        throw Error("Use yes or no for " + k);
      t[k] = /^(true|yes|1)$/i.test(v);
    } else t[k] = v;
  }
  t.symbol = t.symbol.toUpperCase();
  t.currency = t.currency.toUpperCase();
  t.side = t.side.charAt(0).toUpperCase() + t.side.slice(1).toLowerCase();
  if (!t.symbol || t.symbol.length > 24)
    throw Error("Enter a symbol up to 24 characters");
  if (!["Long", "Short"].includes(t.side)) throw Error("Choose Long or Short");
  if (!currencies.includes(t.currency)) throw Error("Unsupported currency");
  if (!t.opened || Boolean(t.closed) !== (t.exit !== null))
    throw Error(
      "Set an open time. Closed trades require both exit price and close time.",
    );
  for (let k of ["opened", "closed"]) {
    if (!t[k]) continue;
    t[k] = t[k].replace(" ", "T");
    if (
      !/^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(t[k]) ||
      !Number.isFinite(Date.parse(t[k] + "Z")) ||
      new Date(t[k] + "Z").toISOString().slice(0, 16) !== t[k]
    )
      throw Error("Use local YYYY-MM-DD HH:mm for " + k);
  }
  if (t.closed && t.closed < t.opened)
    throw Error("Close time must follow entry");
  if ((t.closed || t.opened) > wallClock(zone))
    throw Error("Trade date is in the future");
  if (
    t.stop != null &&
    (t.side === "Long" ? t.stop >= t.entry : t.stop <= t.entry)
  )
    throw Error(
      "Initial stop must be below a long entry or above a short entry",
    );
  if (t.closed && Math.abs(pnl(t)) > Number.MAX_SAFE_INTEGER / 100)
    throw Error("Check position size and prices");
  if (
    (t.high != null && t.high < Math.max(t.entry, t.exit ?? t.entry)) ||
    (t.low != null && t.low > Math.min(t.entry, t.exit ?? t.entry))
  )
    throw Error("Price extremes must cover the entry and exit.");
  if (
    t.expiry &&
    (!/^\d{4}-\d{2}-\d{2}$/.test(t.expiry) ||
      !Number.isFinite(Date.parse(t.expiry)) ||
      new Date(t.expiry).toISOString().slice(0, 10) !== t.expiry)
  )
    throw Error("Use YYYY-MM-DD for expiration.");
  return t;
}
export function stats(rows) {
  const trades = rows
    .filter((t) => t.closed)
    .sort((a, b) => a.closed.localeCompare(b.closed));
  const n = trades.length,
    curve = [];
  let net = 0,
    win = 0,
    loss = 0,
    gain = 0,
    pain = 0,
    peak = 0,
    dd = 0;
  for (const t of trades) {
    const p = pnl(t);
    if (p > 0) {
      win++;
      gain += p;
    } else if (p < 0) {
      loss++;
      pain -= p;
    }
    net = round(net + p);
    peak = Math.max(net, peak);
    dd = Math.max(dd, peak - net);
    curve.push({
      value: net,
      date: t.closed,
      rate: (win / (curve.length + 1)) * 100,
      avg: net / (curve.length + 1),
      pf: pain ? gain / pain : null,
      p,
    });
  }
  return {
    trades,
    curve,
    n,
    net,
    win,
    loss,
    flat: n - win - loss,
    rate: n ? (win / n) * 100 : null,
    avg: n ? net / n : null,
    pf: pain ? gain / pain : gain ? Infinity : null,
    dd,
    avgW: win ? gain / win : null,
    avgL: loss ? -pain / loss : null,
  };
}
export function groups(rows, key) {
  const by = new Map();
  for (const t of rows.filter((t) => t.closed)) {
    const name = (typeof key === "function" ? key(t) : t[key]) || "Unspecified";
    if (!by.has(name)) by.set(name, []);
    by.get(name).push(t);
  }
  return Array.from(by, ([name, list]) => ({ name, ...stats(list) })).sort(
    (a, b) => b.net - a.net,
  );
}
export function within(rows, range, today = new Date()) {
  const start = new Date(today);
  if (range === "All time") return rows;
  if (range === "This week")
    start.setDate(start.getDate() - ((start.getDay() + 6) % 7));
  else if (range === "This month") start.setDate(1);
  else if (range === "This year") start.setMonth(0, 1);
  else start.setDate(start.getDate() - parseInt(range) + 1);
  return rows.filter(
    (t) =>
      (t.closed || t.opened) >= day(start) &&
      (t.closed || t.opened).slice(0, 10) <= day(today),
  );
}
// One-level regression tree. Select the largest reduction in squared error of net P&L.
export function split(rows) {
  const data = rows.filter((t) => t.closed);
  let best = null;
  for (const key of [
    "strategy",
    "side",
    "session",
    "emotion",
    "market",
    "fomo",
    "revenge",
    "symbol",
  ]) {
    const labelled = data.filter((t) => t[key] !== "" && t[key] != null);
    const all = stats(labelled);
    for (const g of groups(labelled, (t) => String(t[key]))) {
      const n = all.n - g.n;
      if (n < 3 || g.n < 3) continue;
      const other = (all.net - g.net) / n;
      const score = ((g.avg - other) ** 2 * g.n * n) / all.n;
      if (score > 0 && (!best || score > best.score + 1e-6))
        best = {
          key,
          name: g.name,
          n: g.n,
          avg: g.avg,
          otherN: n,
          other,
          score,
        };
    }
  }
  return best;
}

export function exitStats(t) {
  if (!t.closed || t.high == null || t.low == null) return null;
  const h = t.high, l = t.low;
  const long = t.side === "Long",
    mfe = (long ? h - t.entry : t.entry - l) * t.size,
    mae = (long ? l - t.entry : t.entry - h) * t.size;
  return {
    mfe,
    mae,
    best: mfe - t.fees,
    capture: mfe
      ? (((t.exit - t.entry) * (long ? 1 : -1) * t.size) / mfe) * 100
      : null,
  };
}

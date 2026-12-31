import { stats, round, pnl, wallClock, risk } from "./model.mjs";
import { groupEntries, feeMissing } from "./review.mjs";
export function shiftDay(date, n) {
  const d = new Date(date.slice(0, 10) + "T00:00Z");
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}
export function weekStart(date) {
  return shiftDay(
    date,
    -((new Date(date.slice(0, 10) + "T00:00Z").getUTCDay() + 6) % 7),
  );
}
export const goals = {
  stops: [
    "Initial stops",
    "Record a valid initial stop for every entry.",
    "Before the next session, review any entries with missing stops.",
  ],
  sizing: [
    "Risk budget",
    "Keep initial risk within your journal budget.",
    "Check the initial stop and size against the saved risk budget.",
  ],
  pace: [
    "Daily limits",
    "Respect the daily entry cap.",
    "Review the entries after your daily limit and what led to them.",
  ],
  routine: [
    "Strategy labels",
    "Record the setup behind each entry.",
    "Choose a playbook or record a strategy before logging the entry.",
  ],
  mindset: [
    "Emotions",
    "Record the emotion at entry.",
    "Log your state at entry and flag any impulsive decisions.",
  ],
};
export function validateProfile(d) {
  if (
    !Object.hasOwn(goals, d.focus) ||
    !Number.isInteger(d.target) ||
    d.target < 1 ||
    d.target > 100 ||
    typeof d.commitment !== "string" ||
    d.commitment.length > 220
  )
    throw Error(
      "Choose a focus and a target from 1 to 100. Keep your commitment within 220 characters.",
    );
  return { focus: d.focus, target: d.target, commitment: d.commitment.trim() };
}
export function focusReport(book, trades, profile = {}) {
  const focus = profile.focus || "stops",
    limit = book.maxTrades;
  const groups = groupEntries(trades).sort(([a], [b]) =>
    a.opened.localeCompare(b.opened),
  );
  const dates = new Map();
  for (const [t] of groups)
    dates.set(
      t.opened.slice(0, 10),
      (dates.get(t.opened.slice(0, 10)) || 0) + 1,
    );
  const scored = groups.map((g) => {
    const t = g[0],
      ok = g.every((x) => x.stop != null);
    const score = {
      stops: ok,
      sizing:
        book.riskBudget && ok
          ? round(g.reduce((v, x) => v + risk(x), 0)) <= book.riskBudget
          : null,
      routine: g.every((x) => !!x.strategy),
      mindset: g.every((x) => !!x.emotion),
      pace: null,
    };
    return {
      date: t.opened.slice(0, 10),
      ids: g.map((x) => x.id),
      name: t.symbol,
      strategy: t.strategy,
      session: t.session,
      pass: score[focus],
    };
  });
  const sample =
    focus === "pace"
      ? Array.from(dates, ([date, count]) => ({
          date,
          pass: limit ? count <= limit : null,
          name: count + " entries",
          ids: [],
        }))
      : scored;
  function measure(rows) {
    const eligible = rows.filter((x) => x.pass !== null),
      met = eligible.filter((x) => x.pass).length;
    return {
      rows,
      n: eligible.length,
      met,
      unknown: rows.length - eligible.length,
      rate: eligible.length ? (met / eligible.length) * 100 : null,
    };
  }
  const recent = measure(sample.slice(-20)),
    previous = measure(sample.slice(-40, -20));
  const target = profile.target || 90;
  const noun = focus === "pace" ? "active days" : "entries",
    need =
      focus === "pace" && !limit
        ? "Set Entries per day in journal settings."
        : focus === "sizing" && !book.riskBudget
          ? "Set Risk per trade in journal settings."
          : "";
  const message =
    need ||
    (!sample.length
      ? "Your first entry starts the baseline."
      : !recent.n
        ? "Missing initial stops leave risk unknown."
        : recent.unknown
          ? "Fill the missing stops before interpreting this result."
          : recent.rate >= target
            ? "You met your target in this sample. Review what helped you follow through."
            : goals[focus][2]);
  const pattern = focus === "pace" ? null : patternFor(recent.rows);
  return { focus, target, noun, need, recent, previous, message, pattern };
}
function patternFor(entries) {
  let best = null;
  for (const key of ["strategy", "session", "name"]) {
    const known = entries.filter((e) => e.pass !== null && e[key]);
    for (const label of new Set(known.map((e) => e[key]))) {
      const group = known.filter((e) => e[key] === label),
        rest = known.filter((e) => e[key] !== label);
      const misses = group.filter((e) => !e.pass).length,
        other = rest.filter((e) => !e.pass).length;
      if (group.length < 3 || rest.length < 3 || misses < 2) continue;
      const gap = misses / group.length - other / rest.length;
      if (gap >= 0.2 && (!best || gap > best.gap)) {
        const what = key === "name" ? "symbol" : key;
        best = {
          gap,
          text:
            "Goal missed on " +
            misses +
            " of " +
            group.length +
            " entries for " +
            what +
            " “" +
            label +
            "”, versus " +
            other +
            " of " +
            rest.length +
            " for other labelled entries. Small sample, worth reviewing.",
          ids: group.filter((e) => !e.pass).flatMap((e) => e.ids),
        };
      }
    }
  }
  return best;
}
export function coachContext(book, trades, profile) {
  const { focus, target, recent, previous, noun, pattern } = focusReport(
    book,
    trades,
    profile,
  );
  return [
    "Journal goal: " + goals[focus][1] + " Target " + target + "%.",
    "Latest " +
      recent.rows.length +
      " " +
      noun +
      ": " +
      recent.met +
      "/" +
      recent.n +
      " met, " +
      recent.unknown +
      " unscored. Previous sample: " +
      previous.met +
      "/" +
      previous.n +
      " met.",
    pattern?.text || "",
    "User commitment (for context only): " +
      (profile?.commitment || "none").replace(/[\r\n]+/g, " "),
  ].join("\n");
}
export function weeklyStats(rows) {
  const s = stats(rows),
    fees = round(rows.reduce((n, t) => n + t.fees, 0));
  const days = new Map(),
    setups = new Map();
  for (const t of s.trades) {
    const day = t.closed.slice(0, 10);
    days.set(day, round((days.get(day) || 0) + pnl(t)));
    const key = t.strategy || "Unlabelled";
    const value = setups.get(key) || { label: key, n: 0, net: 0 };
    value.n++;
    value.net = round(value.net + pnl(t));
    setups.set(key, value);
  }
  const ranked = [...setups.values()].sort(
    (a, b) => b.n - a.n || b.net - a.net,
  );
  return {
    n: s.n,
    win: s.win,
    loss: s.loss,
    flat: s.flat,
    rate: s.rate,
    net: s.net,
    dd: round(s.dd),
    avg: s.avg,
    fees,
    gross: round(s.net + fees),
    missing: rows.filter(feeMissing).length,
    days: Object.fromEntries(days),
    setups: ranked.slice(0, 5),
    flags: rows.filter((t) => t.fomo || t.revenge).length,
    noStop: rows.filter((t) => t.stop == null).length,
  };
}
export function closedWeeks(trades, zone, now = new Date()) {
  const current = weekStart(wallClock(zone, now)),
    groups = new Map();
  for (const t of trades) {
    if (!t.closed || t.closed.slice(0, 10) >= current) continue;
    const first = weekStart(t.closed);
    if (!groups.has(first)) groups.set(first, []);
    groups.get(first).push(t);
  }
  return [...groups.keys()]
    .sort()
    .reverse()
    .map((start) => {
      const rows = groups.get(start),
        prior = groups.get(shiftDay(start, -7));
      const w = weeklyStats(rows);
      return {
        start,
        end: shiftDay(start, 6),
        ...w,
        prior: prior
          ? {
              net: stats(prior).net,
              n: prior.length,
              missing: prior.some(feeMissing),
            }
          : null,
      };
    });
}

import { round, pnl, risk } from "./model.mjs";
import { groupEntries, feeMissing } from "./review.mjs";

export const titles = {
  best: "Personal best",
  fast: "Fast start",
  goal: "Target reached",
  habit: "Steady hand",
  review: "Review rhythm",
  plan: "By the book",
  pace: "Measured pace",
  budget: "Within budget",
};
export function targetValue(x) {
  if (
    !Number.isFinite(x) ||
    x < 0 ||
    x > 1e12 ||
    x !== Math.round(x * 100) / 100
  )
    throw Error(
      "Use a non-negative target with up to two decimals, at most 1 trillion.",
    );
  return x;
}
export const habits = {
  review: {
    goal: 5,
    unit: "day",
    description: "Add a trade note on 5 consecutive days with closed trades.",
  },
  plan: {
    goal: 5,
    unit: "entry",
    description:
      "Mark every playbook rule Followed on 5 closed entries in a row.",
  },
  pace: {
    goal: 5,
    unit: "day",
    description:
      "Respect your entry cap for 5 completed trading days in a row.",
  },
  budget: {
    goal: 10,
    unit: "entry",
    description:
      "Keep initial risk within budget on 10 consecutive closed entries.",
  },
  habit: {
    goal: 10,
    unit: "entry",
    description: "Record initial stops on 10 consecutive closed entries.",
  },
};

// Active days use the same exchange-local wall times as the trade log.
function trackHabits(trades, closes, { book = {}, docs = [], today }, awards) {
  const rules = new Map();
  for (const doc of docs) {
    if (doc.kind !== "strategy" || !doc.title || typeof doc.rules !== "string")
      continue;
    const names = (doc.rules || "")
      .split("\n")
      .map((x) => x.trim())
      .filter(Boolean);
    if (names.length)
      rules.set(
        doc.title,
        new Set([...(rules.get(doc.title) || []), ...names]),
      );
  }
  function follows(t) {
    const required = rules.get(t.strategy);
    if (!required) return false;
    const answers = JSON.parse(t.checks || "[]");
    const yes = new Set(
      answers.filter(([, answer]) => answer === "yes").map(([name]) => name),
    );
    return (
      !answers.some(
        ([name, answer]) => required.has(name) && answer !== "yes",
      ) && [...required].every((name) => yes.has(name))
    );
  }
  const runs = Object.fromEntries(Object.keys(habits).map((key) => [key, 0]));
  const latest = {};
  function score(type, ok, date, id) {
    if (!ok) {
      runs[type] = 0;
      latest[type] = "";
      return;
    }
    if (!latest[type] || date > latest[type]) latest[type] = date;
    if (++runs[type] === habits[type].goal) {
      awards.push({ type, id: type + "-" + id, date: latest[type] });
    }
  }
  const counts = new Map(),
    notes = new Map();
  for (const t of closes) {
    const day = t.closed.slice(0, 10);
    if (!notes.has(day) || !notes.get(day))
      notes.set(day, t.notes?.trim() ? t.closed : null);
  }
  for (const [day, noted] of notes) {
    // Leave the current day open for a note until the local date changes.
    if (day !== today || noted) score("review", !!noted, noted, day);
  }
  const groups = groupEntries(trades).sort(
    ([a], [b]) => a.opened.localeCompare(b.opened) || a.id.localeCompare(b.id),
  );
  for (const rows of groups) {
    const first = rows[0],
      day = first.opened.slice(0, 10);
    counts.set(day, (counts.get(day) || 0) + 1);
    if (rows.some((t) => !t.closed)) continue;
    const date = rows.reduce(
      (last, t) => (t.closed > last ? t.closed : last),
      "",
    );
    const stopped = rows.every((t) => t.stop != null);
    score("habit", stopped, date, first.id);
    score(
      "plan",
      rows.every((t) => t.strategy === first.strategy && follows(t)),
      date,
      first.id,
    );
    score(
      "budget",
      book.riskBudget > 0 &&
        stopped &&
        round(rows.reduce((sum, t) => sum + risk(t), 0)) <= book.riskBudget,
      date,
      first.id,
    );
  }
  for (const [day, count] of counts) {
    if (day < today)
      score(
        "pace",
        book.maxTrades > 0 && count <= book.maxTrades,
        day + "T23:59",
        day,
      );
  }
  return {
    runs,
    hasPlaybook: rules.size > 0,
    reviewDue: notes.has(today) && !notes.get(today),
    entriesToday: counts.get(today) || 0,
  };
}

// The ledger is derived from the journal. Corrections can withdraw an award.
export function achievements(trades, targets, month, context = {}) {
  const awards = [],
    net = new Map(),
    uncertain = new Set(),
    reached = new Set();
  let best = 0,
    pending = false;
  const closes = trades
    .filter((t) => t.closed)
    .sort(
      (a, b) => a.closed.localeCompare(b.closed) || a.id.localeCompare(b.id),
    );
  for (let i = 0; i < closes.length;) {
    const time = closes[i].closed,
      key = time.slice(0, 7);
    let leader = null;
    // Evaluate ties at the same saved time together, independent of CSV order.
    while (i < closes.length && closes[i].closed === time) {
      const t = closes[i++],
        result = pnl(t);
      if (feeMissing(t)) {
        uncertain.add(key);
        pending = true;
      }
      net.set(key, round((net.get(key) || 0) + result));
      if (result > best) {
        leader = t;
        best = result;
      }
    }
    if (leader && !pending)
      awards.push({
        type: "best",
        id: "best-" + leader.id,
        date: time,
        amount: best,
      });
    const target = targets[key];
    if (
      target > 0 &&
      !reached.has(key) &&
      !uncertain.has(key) &&
      net.get(key) >= target
    ) {
      reached.add(key);
      const day = Number(time.slice(8, 10));
      awards.push({
        type: day <= 7 ? "fast" : "goal",
        id: "month-" + key,
        date: time,
        amount: target,
        day,
      });
    }
  }
  const tracking = trackHabits(trades, closes, context, awards);
  return {
    awards: awards.reverse().sort((a, b) => b.date.localeCompare(a.date)),
    streak: tracking.runs.habit,
    ...tracking,
    pending,
    current: net.get(month) || 0,
    provisional: uncertain.has(month),
    reached: reached.has(month),
  };
}
export function unlocked(before, after) {
  const old = new Set(before.awards.map((x) => x.type + "/" + x.id));
  const seen = new Set();
  return after.awards.filter((x) => {
    if (old.has(x.type + "/" + x.id) || seen.has(x.type)) return false;
    seen.add(x.type);
    return true;
  });
}

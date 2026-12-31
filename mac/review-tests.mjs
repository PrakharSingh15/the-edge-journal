import test from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { normalize, wallClock } from "./src/model.mjs";
import { matchFills } from "./src/executions.mjs";
import { newRule, evaluate, feeMissing } from "./src/review.mjs";
import { plans, currentAccess } from "./subscriptions.mjs";
import { randomUUID } from "node:crypto";
function row(i, extra = {}) {
  const at = new Date(Date.UTC(2024, 0, 1 + i, 10)).toISOString().slice(0, 16);
  return {
    id: "a" + i,
    ...normalize({
      symbol: "XYZ",
      currency: "INR",
      side: "Long",
      strategy: "A",
      entry: 100,
      stop: 99,
      exit: 101,
      fees: 0,
      size: 10,
      opened: at,
      closed: at,
      ...extra,
    }),
  };
}
const riskRule = { type: "risk", limit: 50, strategy: "A" };
test("Most recent baseline, late edits, no overlap, unknown evidence and strategy filter", () => {
  const rows = Array.from({ length: 48 }, (_, i) =>
    row(i, { stop: i % 4 === 0 ? 90 : 99 }),
  );
  const rule = newRule(riskRule, rows.slice(0, 26), 1);
  rows[30].stop = null;
  rows[32].strategy = "B";
  const res = evaluate(rule, rows);
  assert.deepEqual(
    res.windows.map((w) => w.n),
    [20, 20],
  );
  assert.equal(res.windows[0].rows[0].ids[0], "a6");
  assert.equal(res.windows[1].rows[0].ids[0], "a26");
  assert.equal(
    new Set(res.windows.flatMap((w) => w.rows.flatMap((e) => e.ids))).size,
    40,
  );
  assert.equal(res.excluded.length, 1);
  rows[27].stop = 90;
  assert.equal(evaluate(rule, rows).windows[1].bad, res.windows[1].bad + 1);
  assert.equal(evaluate(rule, []).windows[0].rate, null);
});
test("FIFO split exits count once, open entries count toward daily limit and ties remain unknown", () => {
  const data = matchFills(
    [
      ["buy", 5],
      ["sell", 2],
      ["sell", 3],
    ].map(([side, quantity], i) => ({
      side,
      quantity,
      price: 10 + i,
      timestamp: "2024-04-03 10:0" + i,
      symbol: "XYZ",
    })),
    "INR",
  ).map((t, i) => ({ ...t, id: "x" + i }));
  const rule = newRule({ type: "daily", limit: 1 }, [], 1);
  assert.equal(evaluate(rule, data).windows[0].n, 1);
  assert.equal(evaluate(rule, data).windows[0].missing, 1);
  const open = row(1, { closed: "", exit: "" }),
    b = row(2, { opened: "2024-01-02T11:00" });
  assert.equal(evaluate(rule, [open, b]).windows[0].bad, 1);
  assert.equal(
    evaluate(rule, [row(1), row(2, { opened: open.opened })]).excluded.length,
    2,
  );
  assert.equal(
    evaluate(newRule(riskRule, [], 1), [
      row(1, { entryid: "a", size: 30 }),
      row(2, { entryid: "a", opened: open.opened, size: 30 }),
    ]).windows[0].bad,
    1,
  );
});
test("Fee provenance, named rule, empty checklist, malformed input and zone conversion", () => {
  const rule = newRule({ type: "check", item: "Wait" }, [], 2);
  const a = row(0, { checks: '[["Wait","no"]]' }),
    b = row(1, { checks: '[["Wait","yes"]]' }),
    c = row(2, { fees: "" });
  const r = evaluate(rule, [a, b, c]);
  assert.equal(r.windows[0].bad, 1);
  assert.equal(r.excluded.length, 1);
  assert.equal(feeMissing(normalize(c)), true);
  assert.equal(feeMissing(a), false);
  assert.throws(() => row(4, { checks: "[1]" }));
  assert.equal(
    wallClock("Asia/Kolkata", new Date("2024-01-04T22:00:00Z")),
    "2024-01-05T03:30",
  );
});
test("Signed webhook verification, retries, stale events, refund, cancellation and expiry with mocked provider", async () => {
  const db = new DatabaseSync(":memory:");
  db.exec(
    "CREATE TABLE users(id TEXT PRIMARY KEY);INSERT INTO users VALUES('one')",
  );
  const run = (q, ...a) => db.prepare(q).run(...a),
    one = (q, ...a) => db.prepare(q).get(...a);
  const sub = {
    status: "active",
    items: {
      data: [
        {
          quantity: 1,
          current_period_end: Math.floor(Date.now() / 1000) + 1800,
          price: {
            currency: "inr",
            unit_amount: 19900,
            recurring: { interval: "month" },
          },
        },
      ],
    },
    latest_invoice: { id: "invoice" },
  };
  let refunded = false,
    calls = 0;
  const stripe = new (await import("stripe")).default("sk_test_fake");
  const secret = "whsec_" + randomUUID();
  const provider = {
    webhooks: stripe.webhooks,
    subscriptions: {
      list: async () => {
        calls++;
        return { data: [sub] };
      },
    },
    invoicePayments: {
      list: async () => ({ data: [{ payment: { payment_intent: "pi" } }] }),
    },
    paymentIntents: { retrieve: async () => ({ latest_charge: { refunded } }) },
  };
  const service = await plans({
    db,
    run,
    one,
    provider,
    check: (ok) => {
      if (!ok) throw Error("Denied");
    },
    env: { EDGE_PLANS: "1", STRIPE_WEBHOOK_SECRET: secret },
  });
  run("INSERT INTO access(user,customer) VALUES('one','customer')");
  const u = { id: "one" };
  async function event(id, bad = false) {
    const payload = JSON.stringify({
      id,
      data: { object: { customer: "customer" } },
    });
    const header = stripe.webhooks.generateTestHeaderString({
      payload,
      secret,
    });
    await service.webhook(payload, bad ? "invalid" : header);
  }
  await assert.rejects(event("bad", true));
  await event("a");
  await event("a");
  assert.equal(calls, 1);
  assert.ok(service.info(u).paid);
  refunded = true;
  await event("refund");
  assert.ok(!service.info(u).paid);
  refunded = false;
  sub.status = "past_due";
  await event("failed");
  assert.ok(!service.info(u).pro);
  sub.status = "canceled";
  await event("canceled");
  await event("earlier");
  assert.equal(service.info(u).status, "canceled");
  assert.equal(currentAccess({ until: 10, status: "active" }, 10).pro, false);
  assert.equal(currentAccess({ trial: 10 }, 9).pro, true);
  db.close();
});
test("Hosted email verification, preview and sandbox checkout configuration without external requests", async (t) => {
  const db = new DatabaseSync(":memory:");
  db.exec(
    "CREATE TABLE users(id TEXT PRIMARY KEY);INSERT INTO users VALUES('user')",
  );
  const run = (q, ...a) => db.prepare(q).run(...a),
    one = (q, ...a) => db.prepare(q).get(...a);
  const u = { id: "user", email: "unit@example.test" };
  let code, checkout;
  t.mock.method(globalThis, "fetch", async (url, opts) => {
    assert.equal(url, "https://api.resend.com/emails");
    const msg = JSON.parse(opts.body);
    assert.deepEqual(msg.to, [u.email]);
    code = msg.text.match(/[0-9]{6}/)[0];
    return { ok: true };
  });
  const env = {
    EDGE_ORIGIN: "https://test.invalid",
    EDGE_FROM: "team@example.test",
    RESEND_API_KEY: "mock",
    EDGE_INR_MONTH: "price_ID",
  };
  const provider = {
    prices: {
      retrieve: async () => ({
        active: true,
        tax_behavior: "inclusive",
        currency: "inr",
        unit_amount: 19900,
        recurring: { interval: "month", interval_count: 1 },
      }),
    },
    customers: { create: async () => ({ id: "customer" }) },
    subscriptions: { list: async () => ({ data: [] }) },
    checkout: {
      sessions: {
        create: async (d) => {
          checkout = d;
          return { id: "test_id", url: "checkout" };
        },
      },
    },
    billingPortal: { sessions: { create: async () => ({ url: "portal" }) } },
  };
  const b = await plans({
    db,
    run,
    one,
    provider,
    env,
    origin: env.EDGE_ORIGIN,
    digest: (x) => x,
    check: (ok) => {
      if (!ok) throw Error("Denied");
    },
  });
  await assert.rejects(b.handle("trial", u, {}));
  await b.handle("send-code", u, {});
  await assert.rejects(b.handle("verify-code", u, { code: "bad" }));
  await b.handle("verify-code", u, { code });
  assert.ok(b.info(u).verified);
  await b.handle("trial", u, {});
  assert.ok(b.info(u).pro);
  const params = { country: "IN", currency: "inr", interval: "month" };
  await assert.rejects(b.handle("checkout", u, { ...params, country: "GB" }));
  await assert.rejects(
    b.handle("checkout", u, { ...params, interval: "year" }),
  );
  assert.equal((await b.handle("checkout", u, params)).url, "checkout");
  assert.equal(checkout.customer, "customer");
  assert.equal(checkout.line_items[0].price, "price_ID");
  assert.equal((await b.handle("portal", u, {})).url, "portal");
  db.close();
});

import { dailyEntries, comparisonChoice } from "./src/review.mjs";
test("Entry counts agree across date boundaries and grouped partial exits", () => {
  const trades = [
    row(0, { entryid: "split", size: 3 }),
    row(0, { entryid: "split", size: 2 }),
    row(1),
    row(0, { opened: "2024-01-01T12:00", closed: "", exit: "" }),
  ];
  assert.equal(dailyEntries(trades, "2024-01-01"), 2);
  assert.equal(dailyEntries(trades, "2024-01-02"), 1);
  assert.equal(dailyEntries(trades, "2024-01-03"), 0);
  assert.equal(
    wallClock("Pacific/Honolulu", new Date("2024-02-01T05:00Z")),
    "2024-01-31T19:00",
  );
});
test("Breach and followed results reconcile to fees and omit unscored entries", () => {
  const trades = [
    row(1, { fees: 3 }),
    row(2, { stop: 89, exit: 98, fees: 2 }),
    row(3, { stop: null }),
    row(4, { fees: 1 }),
  ];
  const {
    windows: [w],
    excluded,
  } = evaluate(newRule(riskRule, trades, 1), trades);
  assert.equal(w.n, 3);
  assert.equal(excluded.length, 1);
  assert.equal(w.followedNet, 16);
  assert.equal(w.breachedNet, -22);
  assert.equal(w.net, -6);
});
test("A partial third window keeps the completed pair available for a decision", () => {
  const windows = [{ n: 20 }, { n: 20 }, { n: 1 }];
  assert.deepEqual(comparisonChoice(windows, 0), { complete: 2, focus: 1 });
  assert.deepEqual(comparisonChoice(windows, 2), { complete: 2, focus: 2 });
});
test("Reject rollover dates and out-of-range seconds for options and fills", () => {
  assert.throws(() => row(0, { expiry: "2025-02-29" }));
  assert.throws(() =>
    matchFills(
      ["buy", "sell"].map((side, i) => ({
        side,
        quantity: 1,
        price: 10,
        symbol: "A",
        timestamp: "2024-01-01 10:0" + i + ":77",
      })),
      "USD",
    ),
  );

});

import { randomInt, randomUUID } from "node:crypto";
export const tariffs = {
  inr: { month: 19900, year: 149900 },
  usd: { month: 799, year: 6900 },
};
export function currentAccess(record = {}, now = Date.now()) {
  const paid = record.status === "active" && record.until > now;
  return {
    paid,
    pro: paid || record.trial > now,
    trial: record.trial || 0,
    until: record.until || 0,
    status: record.status || "free",
  };
}
export function subscriptionState(sub, refunded = false) {
  const line = sub.items.data[0];
  const valid =
    sub.items.data.length === 1 &&
    line?.quantity === 1 &&
    tariffs[line.price.currency]?.[line.price.recurring?.interval] ===
      line.price.unit_amount;
  return {
    status: refunded ? "refunded" : valid ? sub.status : "unexpected price",
    until: (line?.current_period_end || sub.current_period_end || 0) * 1000,
  };
}
export async function plans({
  db,
  one,
  run,
  check,
  origin,
  digest,
  env = process.env,
  provider,
}) {
  const hosted = !!env.EDGE_ORIGIN,
    local = !hosted && env.EDGE_PLANS !== "1";
  const billing = hosted && env.STRIPE_SECRET_KEY && env.STRIPE_WEBHOOK_SECRET;
  if (billing && !env.STRIPE_SECRET_KEY.startsWith("sk_test_"))
    throw Error("This build supports Stripe test mode only.");
  const stripe =
    provider ||
    (billing
      ? new (await import("stripe")).default(env.STRIPE_SECRET_KEY, {
          timeout: 12000,
        })
      : null);
  db.exec(`CREATE TABLE IF NOT EXISTS access(user TEXT PRIMARY KEY REFERENCES users ON DELETE CASCADE,trial INTEGER DEFAULT 0,status TEXT,until INTEGER,customer TEXT UNIQUE,verified TEXT,mailhash TEXT,deadline INTEGER,attempts INTEGER,checkout TEXT);
 CREATE TABLE IF NOT EXISTS receipts(event TEXT PRIMARY KEY,received INTEGER);`);
  const record = (id) => one("SELECT * FROM access WHERE user=?", id) || {};
  function info(u) {
    const a = record(u.id),
      s = currentAccess(a);
    return {
      ...s,
      local,
      pro: local || s.pro,
      portal: !!stripe && !!a.customer,
      billing: !!stripe,
      annual: env.EDGE_ANNUAL === "1",
      verified: !hosted || a.verified === u.email,
      mail: !!(env.RESEND_API_KEY && env.EDGE_FROM),
      subscribed: [
        "active",
        "past_due",
        "unpaid",
        "incomplete",
        "paused",
        "refunded",
        "unexpected price",
      ].includes(a.status),
    };
  }
  const ensure = (id) =>
    run("INSERT OR IGNORE INTO access(user) VALUES(?)", id);
  const busy = new Set();
  async function handle(path, u, d) {
    const id = u.id,
      s = info(u);
    ensure(id);
    const a = record(id);
    if (path === "send-code") {
      check(hosted && s.mail && !s.verified, "Email delivery is unavailable.");
      check(
        !a.deadline || a.deadline < Date.now() + 540000,
        "Wait a minute before requesting a new code.",
      );
      const code = String(randomInt(100000, 1000000));
      run(
        "UPDATE access SET mailhash=?,deadline=?,attempts=0 WHERE user=?",
        digest([id, u.email, code].join("|")),
        Date.now() + 600000,
        id,
      );
      const r = await fetch("https://api.resend.com/emails", {
        method: "POST",
        signal: AbortSignal.timeout(12000),
        headers: {
          Authorization: "Bearer " + env.RESEND_API_KEY,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          from: env.EDGE_FROM,
          to: [u.email],
          subject: "Verify your Edge Journal account",
          text:
            "Your verification code is " +
            code +
            ". It expires in 10 minutes. If you did not request this, ignore this email.",
        }),
      });
      check(
        r.ok,
        "Email delivery failed. Check your address or try again later.",
      );
      return;
    }
    if (path === "verify-code") {
      run("UPDATE access SET attempts=attempts+1 WHERE user=?", id);
      check(
        a.attempts < 5 &&
          a.deadline > Date.now() &&
          a.mailhash === digest([id, u.email, d.code].join("|")),
        "Invalid or expired code.",
      );
      run(
        "UPDATE access SET verified=?,mailhash=NULL,deadline=NULL WHERE user=?",
        u.email,
        id,
      );
      return;
    }
    if (path === "trial") {
      check(
        !s.pro && !s.subscribed && !a.trial && s.verified,
        "Preview unavailable. Check verification and plan status.",
      );
      run(
        "UPDATE access SET trial=? WHERE user=?",
        Date.now() + 14 * 86400000,
        id,
      );
      return;
    }
    check(
      stripe && !busy.has(id),
      "Checkout unavailable. Please try again later.",
    );
    busy.add(id);
    try {
      const back = origin + "/#billing";
      if (path === "portal") {
        check(a.customer, "No billing profile.");
        return {
          url: (
            await stripe.billingPortal.sessions.create({
              customer: a.customer,
              return_url: back,
            })
          ).url,
        };
      }
      check(
        s.verified && !s.subscribed,
        "Verify your email or manage your current plan.",
      );
      const { currency, interval, country } = d;
      check(
        /^[A-Z]{2}$/.test(country) &&
          currency === (country === "IN" ? "inr" : "usd") &&
          (interval === "month" || (interval === "year" && s.annual)),
        "Choose a valid billing region and interval.",
      );
      const price =
        env["EDGE_" + currency.toUpperCase() + "_" + interval.toUpperCase()];
      check(price, "This regional plan is not available yet.");
      const p = await stripe.prices.retrieve(price);
      check(
        p.active &&
          p.tax_behavior === "inclusive" &&
          p.currency === currency &&
          p.recurring?.interval === interval &&
          p.recurring.interval_count === 1 &&
          p.unit_amount === tariffs[currency][interval],
        "Price configuration mismatch. Contact support.",
      );
      let customer = a.customer;
      if (!customer) {
        customer = (
          await stripe.customers.create(
            { email: u.email, metadata: { account: id }, address: { country } },
            { idempotencyKey: "edge-" + id },
          )
        ).id;
        run("UPDATE access SET customer=? WHERE user=?", customer, id);
      }
      if (a.checkout) {
        const previous = await stripe.checkout.sessions.retrieve(a.checkout);
        if (previous.status === "open")
          await stripe.checkout.sessions.expire(a.checkout);
        if (previous.status === "complete")
          check(
            a.status === "canceled" || a.status === "incomplete_expired",
            "Payment processing. Check your plan shortly.",
          );
      }
      const existing = await stripe.subscriptions.list({
        customer,
        status: "all",
        limit: 20,
      });
      check(
        !existing.data.some(
          (x) => !["canceled", "incomplete_expired"].includes(x.status),
        ),
        "Manage your existing subscription first.",
      );
      const session = await stripe.checkout.sessions.create(
        {
          mode: "subscription",
          customer,
          client_reference_id: id,
          billing_address_collection: "required",
          customer_update: { address: "auto" },
          automatic_tax: { enabled: true },
          line_items: [{ price, quantity: 1 }],
          success_url: back,
          cancel_url: back,
          subscription_data: { metadata: { account: id, country } },
        },
        { idempotencyKey: randomUUID() },
      );
      run("UPDATE access SET checkout=? WHERE user=?", session.id, id);
      return { url: session.url };
    } finally {
      busy.delete(id);
    }
  }
  let queue = Promise.resolve();
  async function webhook(raw, signature) {
    check(stripe, "No billing endpoint.", 404);
    let event;
    try {
      event = stripe.webhooks.constructEvent(
        raw,
        signature,
        env.STRIPE_WEBHOOK_SECRET,
      );
    } catch {
      check(false, "Invalid signature.", 400);
    }
    async function processEvent() {
      if (one("SELECT 1 FROM receipts WHERE event=?", event.id)) return;
      const customer = event.data.object.customer;
      if (!customer || !one("SELECT 1 FROM access WHERE customer=?", customer))
        return;
      const list = await stripe.subscriptions.list({
        customer,
        status: "all",
        limit: 1,
        expand: ["data.latest_invoice"],
      });
      const sub = list.data[0];
      if (!sub) return;
      let refunded = false;
      if (sub.status === "active" && sub.latest_invoice?.id) {
        const pay = await stripe.invoicePayments.list({
          invoice: sub.latest_invoice.id,
          status: "paid",
          limit: 10,
        });
        for (const payment of pay.data) {
          if (payment.payment.payment_intent) {
            const intent = await stripe.paymentIntents.retrieve(
              payment.payment.payment_intent,
              { expand: ["latest_charge"] },
            );
            if (intent.latest_charge?.refunded) refunded = true;
          }
        }
      }
      const { status, until } = subscriptionState(sub, refunded);
      run(
        "UPDATE access SET status=?,until=? WHERE customer=?",
        status,
        until,
        customer,
      );
      run("INSERT INTO receipts VALUES(?,?)", event.id, Date.now());
    }
    const next = queue.then(processEvent);
    queue = next.catch(() => {});
    await next;
  }
  return { info, handle, webhook };
}

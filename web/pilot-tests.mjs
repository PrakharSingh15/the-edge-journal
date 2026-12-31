import { wallClock } from "./src/model.mjs";
import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawn, execFileSync } from "node:child_process";
import { DatabaseSync } from "node:sqlite";
import { once } from "node:events";
import { randomUUID } from "node:crypto";
import {
  closedWeeks,
  focusReport,
  weekStart,
  validateProfile,
  coachContext,
} from "./src/insights.mjs";
function trade(i, extra = {}) {
  const date = "2025-01-" + String(i).padStart(2, "0") + "T10:00";
  return {
    id: randomUUID(),
    symbol: "ABC",
    opened: date,
    closed: date,
    entry: 10,
    exit: 13,
    side: "Long",
    stop: 9,
    fees: 1,
    feestatus: "known",
    size: 5,
    strategy: "Test",
    ...extra,
  };
}
test("Weekly boundary, catch-up, prior calendar comparison and unknown fees", () => {
  const rows = [
    trade(4),
    trade(8),
    trade(12, { exit: 8, feestatus: "unknown" }),
    trade(12, { closed: "" }),
    trade(20),
  ];
  const clock = new Date("2025-01-12T19:00Z");
  const weeks = closedWeeks(rows, "Asia/Kolkata", clock);
  assert.equal(weeks.length, 2);
  assert.equal(weeks[0].start, "2025-01-06");
  assert.equal(weeks[0].n, 2);
  assert.equal(weeks[0].net, 3);
  assert.equal(weeks[0].gross, 5);
  assert.equal(weeks[0].missing, 1);
  assert.equal(weeks[0].dd, 11);
  assert.equal(weeks[0].prior.net, 14);
  assert.equal(closedWeeks(rows, "America/New_York", clock).length, 1);
  assert.equal(closedWeeks(rows, "UTC", new Date("2025-02-14"))[0].prior, null);
  assert.equal(weekStart("2025-01-01"), "2024-12-30");
});
test("Personal focus follows the journal and excludes private notes from coaching input", () => {
  const rows = [
    trade(1, { notes: "personal note", entryid: "one" }),
    trade(1, { entryid: "one" }),
    trade(1, { stop: null }),
    trade(2, { emotion: "Calm" }),
  ];
  const book = { riskBudget: 7, maxTrades: 1 };
  const focus = (f) =>
    focusReport(book, rows, { focus: f, target: 100 }).recent;
  assert.equal(focus("stops").met, 2);
  assert.equal(focus("sizing").unknown, 1);
  assert.equal(focus("sizing").met, 1);
  assert.equal(focus("pace").met, 1);
  assert.equal(focus("pace").n, 2);
  assert.equal(focus("mindset").met, 1);
  assert.equal(focus("routine").met, 3);
  const ctx = coachContext(book, rows, {
    focus: "routine",
    commitment: "test focus",
  });
  assert.match(ctx, /test focus/);
  assert.doesNotMatch(ctx, /personal note/);
  assert.throws(() =>
    validateProfile({ focus: "test", target: 99, commitment: "" }),
  );
});
test(
  "Private beta enrollment, report correction, journal permissions and idle expiry",
  { timeout: 50000 },
  async (t) => {
    const folder = mkdtempSync(join(tmpdir(), "edge-private-")),
      port = 31000 + Math.floor(Math.random() * 10000);
    const env = {
      ...process.env,
      EDGE_BETA: "1",
      EDGE_WEB_DATA: folder,
      EDGE_WEB_ORIGIN: "",
      EDGE_PLANS: "",
      PORT: String(port),
    };
    const server = spawn(process.execPath, ["server.mjs"], {
      env,
      cwd: import.meta.dirname,
    });
    t.after(() => {
      server.kill();
      rmSync(folder, { recursive: true, force: true });
    });
    await once(server.stdout, "data");
    const origin = "http://localhost:" + port,
      db = new DatabaseSync(join(folder, "journal-web.sqlite"));
    t.after(() => db.close());
    const cli = (...a) =>
      execFileSync(process.execPath, ["beta.mjs", ...a], {
        env,
        cwd: import.meta.dirname,
        encoding: "utf8",
      }).trim();
    const invite = () => cli("invite").split("\n")[1];
    function client() {
      let cookie = "",
        active;
      return async (route, body, status = 200) => {
        const r = await fetch(origin + "/api/" + route, {
          method: body ? "POST" : "GET",
          headers: {
            Origin: origin,
            Cookie: cookie,
            "X-Edge": "journal",
            "Content-Type": "application/json",
          },
          body: body
            ? JSON.stringify({
                book: active?.id,
                version: active?.version,
                ...body,
              })
            : undefined,
        });
        assert.equal(r.headers.get("x-frame-options"), "DENY");
        assert.equal(r.headers.get("cache-control"), "no-store");
        assert.equal(r.status, status, route);
        if (r.headers.get("set-cookie"))
          cookie = r.headers.get("set-cookie").split(";")[0];
        const data = await r.json();
        if (data.user)
          active = data.books.find((x) => x.id === data.user.active);
        return data;
      };
    }
    const a = client(),
      b = client(),
      profile = {
        username: "first",
        email: "first@example.test",
        password: randomUUID(),
        currency: "USD",
      };
    assert.equal((await a("state")).beta, true);
    await a("register", profile, 403);
    const id = cli("invite").split(" ")[2];
    cli("revoke", id);
    assert.equal(db.prepare("SELECT count(*) n FROM beta_invites").get().n, 0);
    const dead = invite();
    db.exec("UPDATE beta_invites SET expires=1");
    await a("register", { ...profile, invitation: dead }, 403);
    const code = invite();
    assert.notEqual(
      db.prepare("SELECT hash FROM beta_invites WHERE expires>1").get().hash,
      code,
    );
    const user = await a("register", { ...profile, invitation: code });
    await b("register", { ...profile, invitation: code }, 403);
    await b("register", {
      ...profile,
      username: "second",
      email: "other@example.test",
      invitation: invite(),
    });
    const month = wallClock(user.books[0].zone).slice(0, 7);
    const target = { month, amount: 100.05 };
    await a("monthly-goal", { ...target, month: "1999-01" }, 409);
    await a("monthly-goal", { month, amount: -15 }, 400);
    await b("monthly-goal", { book: user.user.active, ...target }, 403);
    await a("monthly-goal", target);
    assert.equal((await a("state")).monthlyGoals[month], 100.05);
    assert.deepEqual((await b("state")).monthlyGoals, {});
    const goal = { focus: "mindset", target: 88, commitment: "a private goal" };
    await a("coaching", goal);
    await b("coaching", { book: user.user.active, ...goal }, 403);
    const item = trade(6);
    delete item.id;
    const x = await a("save", { rows: [item] });
    assert.equal(x.weeks[0].net, 14);
    assert.equal(x.coaching.target, 88);
    assert.equal((await b("state")).weeks.length, 0);
    assert.equal((await b("state")).coaching.commitment, "");
    assert.equal(
      (await a("read-week", { start: "2025-01-06" })).seen,
      "2025-01-06",
    );
    const y = await a("save", { rows: [{ ...x.trades[0], fees: 3 }] });
    assert.equal(y.weeks.length, 1);
    assert.equal(y.weeks[0].net, 12);
    const z = await a("save", { remove: x.trades[0].id });
    assert.equal(z.weeks.length, 0);
    assert.equal(
      (await a("create", { name: "Paper", kind: "Demo", currency: "USD" }))
        .coaching.commitment,
      "",
    );
    assert.deepEqual((await a("state")).monthlyGoals, {});
    assert.equal(
      (await a("switch", { book: user.user.active })).coaching.target,
      88,
    );
    assert.equal((await a("state")).monthlyGoals[month], 100.05);
    assert.deepEqual(
      (await a("monthly-goal", { month, amount: 0 })).monthlyGoals,
      {},
    );
    db.prepare(
      "UPDATE activity SET seen=0 WHERE token IN (SELECT token FROM sessions WHERE user=?)",
    ).run(user.user.id);
    assert.equal((await a("state")).user, null);
    assert.ok((await b("state")).user);
  },
);
test("Coach surfaces recurring clusters only with enough comparable entries", () => {
  const rows = Array.from({ length: 8 }, (_, i) =>
    trade(i + 1, {
      session: i < 4 ? "Morning" : "Evening",
      stop: i < 3 ? null : 9,
    }),
  );
  const result = focusReport({}, rows);
  assert.equal(result.pattern.ids.length, 3);
  assert.match(result.pattern.text, /Morning/);
  assert.equal(focusReport({}, rows.slice(0, 5)).pattern, null);
  assert.equal(
    focusReport(
      {},
      rows.map((x) => ({ ...x, stop: 9 })),
    ).pattern,
    null,
  );
});

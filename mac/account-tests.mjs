import { spawn } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import assert from "node:assert/strict";
import test from "node:test";
import { once } from "node:events";
import { randomBytes } from "node:crypto";
test("Account lifecycle, scoped storage, sharing and import access", async (ctx) => {
  const folder = mkdtempSync(join(tmpdir(), "edge-test-"));
  const port = 30000 + Math.floor(Math.random() * 20000);
  const origin = "http://127.0.0.1:" + port;
  const p = spawn(process.execPath, ["server.mjs"], {
    cwd: import.meta.dirname,
    env: {
      ...process.env,
      EDGE_DATA: folder,
      PORT: String(port),
      EDGE_ORIGIN: "",
      EDGE_BETA: "",
      EDGE_PLANS: "",
    },
  });
  ctx.after(() => {
    p.kill();
    rmSync(folder, { recursive: true, force: true });
  });
  await once(p.stdout, "data");
  function client() {
    let cookie = "",
      active;
    return async (path, d, expected = 200) => {
      const r = await fetch(origin + "/api/" + path, {
        method: d ? "POST" : "GET",
        headers: {
          Origin: origin,
          Cookie: cookie,
          "X-Edge": "journal",
          "Content-Type": "application/json",
        },
        body: d
          ? JSON.stringify({ version: active?.version, book: active?.id, ...d })
          : undefined,
      });
      if (r.headers.get("set-cookie")) {
        assert.match(r.headers.get("set-cookie"), /HttpOnly.*SameSite=Strict/);
        cookie = r.headers.get("set-cookie").split(";")[0];
      }
      const body = await r.json();
      assert.equal(r.status, expected, path + " " + body.error);
      if (body.user) active = body.books.find((b) => b.id === body.user.active);
      return body;
    };
  }
  const a = client(),
    b = client(),
    other = client();
  const account = (username) => ({
    username,
    email: username + "@example.test",
    password: randomBytes(24).toString("hex"),
    currency: "INR",
  });
  const first = account("first"),
    second = account("second");
  const u = await a("register", first),
    v = await b("register", second);
  assert.equal(u.trades.length, 0);
  assert.ok(u.recovery);
  assert.equal(u.user.hash, undefined);
  await other("login", first);
  const row = {
    symbol: "ABC",
    entry: 100,
    exit: 104,
    opened: "2024-10-10T10:10",
    closed: "2024-10-10T11:10",
    size: 3,
    side: "Long",
  };
  const saved = await a("save", { rows: [row] });
  assert.equal(saved.trades.length, 1);
  await other("save", { rows: [row] }, 409);
  await b("switch", { book: u.user.active }, 403);
  assert.equal((await b("state")).trades.length, 0);
  await b("save", { remove: saved.trades[0].id }, 400);
  for (const kind of ["practice", "candles"])
    await a("doc", { doc: { kind, title: "Unsupported" } }, 400);
  await a("coach", { input: "test", rules: true }, 400);
  await a("doc", { doc: { kind: "note", title: "Personal" } });
  await a("save", { rows: [row, { ...row, entry: -1 }] }, 400);
  assert.equal((await a("state")).trades.length, 1);
  const clean = await a("create", {
    name: "Paper",
    kind: "Demo",
    currency: "USD",
  });
  assert.equal(clean.trades.length, 0);
  assert.equal(clean.docs.length, 0);
  const restored = await a("switch", { book: u.user.active });
  assert.equal(restored.docs.length, 1);
  const main = restored.books.find(x => x.id === u.user.active);
  const paper = restored.books.find(x => x.id === clean.user.active);
  const target = { book: paper.id, name: paper.name, version: paper.version };
  await b("delete-book", target, 403);
  await a("delete-book", { ...target, name: main.name }, 400);
  await a("delete-book", { ...target, version: paper.version + 1 }, 409);
  const deleted = await a("delete-book", target);
  assert.equal(deleted.user.active, main.id);
  assert.equal(deleted.books.length, 1);
  assert.equal(deleted.trades.length, 1);
  assert.equal(deleted.docs.length, 1);
  assert.equal((await other("state")).user.active, main.id);
  await a("delete-book", { name: main.name }, 400);
  await a("switch", { book: paper.id }, 403);
  const third = await a("create", { name: "Funded", kind: "Funded", currency: "USD" });
  const funded = third.books.find(x => x.id === third.user.active);
  const removedActive = await a("delete-book", { name: funded.name });
  assert.equal(removedActive.user.active, main.id);
  assert.equal(removedActive.trades.length, 1);
  await a("avatar", { pixels: "invalid" }, 400);
  const photo = await a("avatar", { pixels: Buffer.alloc(192 * 192 * 4, 127).toString("base64") });
  assert.match(photo.user.avatar, /^data:image\/png;base64,iVBOR/);
  assert.equal((await other("state")).user.avatar, photo.user.avatar);
  assert.equal((await b("state")).user.avatar, null);
  assert.equal((await a("avatar", { pixels: null })).user.avatar, null);
  const team = await a("space", { action: "create", name: "Group" });
  const joined = await b("space", { action: "join", code: team.invite });
  assert.equal(joined.docs.length, 0);
  const space = team.spaces[0].id;
  await a("space", { action: "post", space, body: "Shared text" });
  assert.equal((await b("state")).spaces[0].posts.length, 1);
  await a("space", { action: "kick", space, person: v.user.id });
  assert.equal((await b("state")).spaces.length, 0);
  const feed = await a("feed", { enabled: true });
  const upload = async () =>
    fetch(origin + "/api/import", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: "Bearer " + feed.key,
      },
      body: JSON.stringify({ rows: [{ ...row, symbol: "TEST" }] }),
    });
  assert.equal((await (await upload()).json()).added, 1);
  assert.equal((await (await upload()).json()).skipped, 1);
  await a("state");
  const uploaded = (await a("state")).trades.find((t) => t.symbol === "TEST");
  const edited = await a("save", {
    rows: [
      {
        ...uploaded,
        fees: 4,
        feestatus: "known",
        notes: "Updated",
        sourceKey: "ignored",
      },
    ],
  });
  assert.equal(
    edited.trades.find((t) => t.symbol === "TEST").sourceKey,
    uploaded.sourceKey,
  );
  assert.equal((await (await upload()).json()).skipped, 1);
  assert.equal((await a("state")).trades.length, 2);
  await a("feed", { enabled: false });
  assert.equal((await upload()).status, 401);
  const reset = account("first");
  const result = await other("recover", { ...reset, code: u.recovery });
  assert.ok(result.recovery !== u.recovery);
  assert.equal((await a("state")).user, null);
  await a("recover", { ...first, code: u.recovery }, 400);
  await other("logout", {});
  await a("login", reset);
  const newUser = account("updated");
  await a("profile", {
    ...newUser,
    password: reset.password,
    newPassword: newUser.password,
  });
  await a("logout", {});
  await a("login", newUser);
  assert.equal((await a("state")).trades.length, 2);
  await a("delete-user", { password: newUser.password });
  assert.equal((await a("state")).user, null);
  assert.equal((await b("state")).user.id, v.user.id);
});

import { DatabaseSync } from "node:sqlite";
test("Free, preview, expiry, read-only records, isolation and reactivation safeguards", async (ctx) => {
  const folder = mkdtempSync(join(tmpdir(), "edge-test-"));
  const port = 30000 + Math.floor(Math.random() * 20000);
  const origin = "http://127.0.0.1:" + port;
  const p = spawn(process.execPath, ["server.mjs"], {
    cwd: import.meta.dirname,
    env: {
      ...process.env,
      EDGE_DATA: folder,
      PORT: String(port),
      EDGE_ORIGIN: "",
      EDGE_BETA: "",
      EDGE_PLANS: "1",
    },
  });
  ctx.after(() => {
    p.kill();
    rmSync(folder, { recursive: true, force: true });
  });
  await once(p.stdout, "data");
  function client() {
    let cookie = "",
      active;
    return async (path, d, expected = 200) => {
      const r = await fetch(origin + "/api/" + path, {
        method: d ? "POST" : "GET",
        headers: {
          Origin: origin,
          Cookie: cookie,
          "X-Edge": "journal",
          "Content-Type": "application/json",
        },
        body: d
          ? JSON.stringify({ version: active?.version, book: active?.id, ...d })
          : undefined,
      });
      if (r.headers.get("set-cookie")) {
        assert.match(r.headers.get("set-cookie"), /HttpOnly.*SameSite=Strict/);
        cookie = r.headers.get("set-cookie").split(";")[0];
      }
      const body = await r.json();
      assert.equal(r.status, expected, path + " " + body.error);
      if (body.user) active = body.books.find((b) => b.id === body.user.active);
      return body;
    };
  }
  const a = client(),
    b = client(),
    other = client();
  const account = (username) => ({
    username,
    email: username + "@example.test",
    password: randomBytes(24).toString("hex"),
    currency: "INR",
  });
  const first = account("first"),
    second = account("second");
  const u = await a("register", first),
    v = await b("register", second);
  assert.equal(u.trades.length, 0);
  assert.ok(u.recovery);
  assert.equal(u.user.hash, undefined);
  await other("login", first);
  const row = {
    symbol: "ABC",
    entry: 100,
    exit: 104,
    opened: "2024-10-10T10:10",
    closed: "2024-10-10T11:10",
    size: 3,
    side: "Long",
  };

  assert.equal(u.plan.pro, false);
  const create = { name: "Second", kind: "Demo", currency: "INR" };
  await a("create", create, 403);
  await a("coach", { input: "hi" }, 403);
  await a("save", { rows: [row], importing: true, statement: "100" }, 400);
  assert.equal((await a("state")).trades.length, 0);
  await a("save", { rows: [row], importing: true, statement: "12" });
  const rule = { action: "start", type: "daily", limit: 2 };
  assert.equal((await a("rule", rule)).rules.length, 1);
  assert.equal((await b("state")).rules.length, 0);
  await a("rule", rule, 403);
  assert.equal((await a("trial", {})).plan.pro, true);
  await a("signout-others", {});
  assert.equal((await other("state")).user, null);
  const secondJournal = await a("create", create);
  assert.equal(secondJournal.rules.length, 0);
  await a("save", { rows: [row] });
  const db = new DatabaseSync(join(folder, "edge.sqlite"));
  db.prepare("UPDATE access SET trial=1 WHERE user=?").run(u.user.id);
  db.close();
  const expired = await a("state");
  assert.ok(expired.plan.readonly);
  assert.equal(expired.trades.length, 1);
  await a("save", { rows: [row] }, 403);
  await a("trial", {}, 400);
  const main = await a("switch", { book: u.user.active });
  assert.equal(main.plan.readonly, false);
  assert.equal(main.imports.length, 1);
  await a("save", { rows: [row] });
});

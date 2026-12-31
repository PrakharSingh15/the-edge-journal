import test from "node:test";
import assert from "node:assert/strict";
import {
  mkdtempSync,
  rmSync,
  writeFileSync,
  readFileSync,
  readdirSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawn, execFileSync, spawnSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { once } from "node:events";
import { request } from "node:http";
import { DatabaseSync } from "node:sqlite";
import { ask } from "./web-coach.mjs";
import { file, verify } from "./storage.mjs";

function folder(t) {
  const dir = mkdtempSync(join(tmpdir(), "ej-web-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  return dir;
}
test("Web startup refuses personal layouts, legacy settings and plaintext hosting", (t) => {
  const dir = folder(t);
  const marker = join(dir, "edge.sqlite");
  writeFileSync(marker, "untouched");
  for (const env of [
    { EDGE_DATA: dir },
    { EDGE_WEB_DATA: dir },
    { NODE_ENV: "production", EDGE_WEB_DATA: join(dir, "a") },
    { EDGE_WEB_ORIGIN: "http://example.test", EDGE_WEB_DATA: join(dir, "b") },
  ]) {
    const r = spawnSync(process.execPath, ["server.mjs"], {
      cwd: import.meta.dirname,
      env,
      timeout: 3000,
    });
    assert.equal(r.status, 1);
  }
  assert.deepEqual(readdirSync(dir), ["edge.sqlite"]);
  assert.equal(readFileSync(marker, "utf8"), "untouched");
});
test("Cloud coaching validates responses and rejects incomplete provider replies", async () => {
  const env = { EDGE_WEB_AI_KEY: "test", EDGE_WEB_AI_MODEL: "fixture" };
  const provider = (text) => async (url, options) => {
    assert.equal(JSON.parse(options.body).store, false);
    return {
      ok: true,
      json: async () => ({
        status: "completed",
        output: [{ type: "message", content: [{ type: "output_text", text }] }],
      }),
    };
  };
  const q = "Which decisions did you record before entry?";
  const response = await ask(
    "[1] Sample",
    env,
    provider(JSON.stringify({ index: 1, question: q })),
  );
  assert.equal(response.reply, "1\n" + q);
  await assert.rejects(
    ask(
      "[0] Sample",
      env,
      provider(JSON.stringify({ index: 1, question: q })),
    ),
    /Invalid review/,
  );
  await assert.rejects(
    ask("[0] Sample", env, async () => ({
      ok: true,
      json: async () => ({ status: "incomplete" }),
    })),
  );
});
test(
  "Hosted request policy, device independence, restart and recovery drill",
  { timeout: 20000 },
  async (t) => {
    const dir = folder(t);
    const port = 41500 + Math.floor(Math.random() * 4000);
    const origin = "https://journal.example.test";
    const env = {
      NODE_ENV: "production",
      EDGE_WEB_ORIGIN: origin,
      EDGE_WEB_DATA: join(dir, "db"),
      PORT: String(port),
    };
    let server;
    async function stop() {
      if (!server || server.exitCode !== null || server.signalCode !== null)
        return;
      const exited = once(server, "exit");
      server.kill();
      await exited;
    }
    async function start(directory) {
      await stop();
      server = spawn(process.execPath, ["server.mjs"], {
        env: { ...env, EDGE_WEB_DATA: directory },
        cwd: import.meta.dirname,
        stdio: ["ignore", "pipe", "inherit"],
      });
      await Promise.race([
        once(server.stdout, "data"),
        once(server, "exit").then(() => {
          throw Error("Web startup failed");
        }),
      ]);
    }
    try {
      await start(env.EDGE_WEB_DATA);
      const run = (...args) =>
        execFileSync(process.execPath, args, {
          cwd: import.meta.dirname,
          env,
          encoding: "utf8",
        }).trim();
      function client() {
        let cookie = "";
        return async (path, data, status = 200, headers = {}) => {
          const answer = await new Promise((resolve, reject) => {
            const r = request(
              {
                hostname: "127.0.0.1",
                port,
                path: "/api/" + path,
                method: data ? "POST" : "GET",
                headers: {
                  Host: "journal.example.test",
                  Origin: origin,
                  "X-Edge": "journal",
                  "Content-Type": "application/json",
                  Cookie: cookie,
                  ...headers,
                },
              },
              (res) => {
                let body = "";
                res.on("data", (chunk) => (body += chunk));
                res.on("end", () =>
                  resolve({
                    body,
                    status: res.statusCode,
                    headers: res.headers,
                  }),
                );
              },
            );
            r.on("error", reject);
            r.end(data ? JSON.stringify(data) : undefined);
          });
          assert.equal(answer.status, status, path);
          assert.match(answer.headers["strict-transport-security"], /max-age/);
          if (answer.headers["set-cookie"]) {
            const raw = answer.headers["set-cookie"][0];
            assert.match(
              raw,
              /^__Host-edgeweb=.*HttpOnly; Path=\/; SameSite=Strict;.*Secure/,
            );
            cookie = raw.split(";")[0];
          }
          return JSON.parse(answer.body);
        };
      }
      const a = client(),
        b = client();
      await a("state", null, 403, { Origin: "https://other.example.test" });
      const profile = {
        email: "fake@example.test",
        username: "user_1",
        password: randomUUID(),
        currency: "INR",
      };
      await a("register", profile, 403);
      const state = await a("register", {
        ...profile,
        invitation: run("beta.mjs", "invite").split("\n")[1],
      });
      assert.equal(state.hosted, true);
      assert.equal(state.configured, false);
      assert.equal(state.trades.length, 0);
      assert.equal(state.plan, undefined);
      await a("checkout", {}, 404);
      await a("coach", { input: "test" }, 403);
      const first = state.user.active;
      const other = await b("login", profile);
      const second = await a("create", {
        kind: "Paper",
        currency: "USD",
        name: "Play",
      });
      assert.notEqual(second.user.active, first);
      assert.equal((await b("state")).user.active, first);
      assert.notEqual((await b("revision")).revision, other.revision);
      await b("save", {
        book: first,
        version: 0,
        rows: [
          {
            symbol: "WEB",
            entry: 8,
            exit: 10,
            size: 1,
            opened: "2025-01-01T10:10",
            closed: "2025-01-01T11:10",
            side: "Long",
          },
        ],
      });
      assert.equal((await a("state")).trades.length, 0);
      const shared = await a("switch", { book: first });
      assert.equal(shared.trades[0].symbol, "WEB");
      await a(
        "save",
        { book: first, version: 0, remove: shared.trades[0].id },
        409,
      );
      const db = new DatabaseSync(join(env.EDGE_WEB_DATA, file));
      db.exec("UPDATE activity SET seen=seen-15000");
      const before = db.prepare("SELECT SUM(seen) AS n FROM activity").get().n;
      await b("revision");
      assert.equal(
        db.prepare("SELECT SUM(seen) AS n FROM activity").get().n,
        before,
      );
      await a("signout-others", {});
      assert.equal((await b("revision")).user, null);
      await a("feed", {
        book: first,
        version: shared.books.find((x) => x.id === first).version,
        enabled: true,
      });
      const peer = client();
      const peerProfile = {
        email: "second@example.test",
        username: "user_2",
        password: randomUUID(),
        currency: "USD",
      };
      const peerState = await peer("register", {
        ...peerProfile,
        invitation: run("beta.mjs", "invite").split("\n")[1],
      });
      await peer("logout", {});
      run("beta.mjs", "invite");
      const backup = run("backup.mjs", "snapshot").slice("Verified ".length);
      const restore = join(dir, "rescue");
      run("backup.mjs", "restore", backup, restore);
      const copy = new DatabaseSync(join(restore, file), { readOnly: true });
      verify(copy);
      for (const table of ["sessions", "activity", "device", "beta_invites"])
        assert.equal(
          copy.prepare("SELECT count(*) n FROM " + table).get().n,
          0,
        );
      assert.equal(
        copy
          .prepare("SELECT COUNT(*) n FROM books WHERE feed IS NOT NULL")
          .get().n,
        0,
      );
      assert.equal(copy.prepare("SELECT COUNT(*) n FROM trades").get().n, 1);
      assert.equal(db.prepare("SELECT COUNT(*) n FROM sessions").get().n, 1);
      copy.close();
      db.close();

      // Reopen the original database before switching to the independent restore.
      await start(env.EDGE_WEB_DATA);
      assert.deepEqual((await a("state")).trades, shared.trades);
      assert.equal((await b("state")).user, null);

      await start(restore);
      assert.equal(
        (await a("state")).user,
        null,
        "restore must require sign-in",
      );
      const recovered = await a("login", profile);
      assert.equal(recovered.books.length, 2);
      assert.deepEqual(
        (await a("switch", { book: first })).trades,
        shared.trades,
      );
      const paper = await a("switch", { book: second.user.active });
      assert.deepEqual(paper.trades, []);
      const separate = await peer("login", peerProfile);
      assert.equal(separate.user.active, peerState.user.active);
      assert.equal(separate.books.length, 1);
      assert.deepEqual(separate.trades, []);
      await peer("switch", { book: first }, 403);

      // A restored journal must also accept new trades and persist them on disk.
      await a("save", {
        book: paper.user.active,
        version: paper.books.find((book) => book.id === paper.user.active)
          .version,
        rows: [
          {
            symbol: "RESTORED",
            side: "Long",
            size: 1,
            entry: 10,
            exit: 8,
            opened: "2025-02-01T10:10",
            closed: "2025-02-01T11:10",
          },
        ],
      });
      await start(restore);
      assert.deepEqual(
        (await a("state")).trades.map((t) => t.symbol),
        ["RESTORED"],
      );
      assert.deepEqual((await peer("state")).trades, []);
      const original = new DatabaseSync(join(env.EDGE_WEB_DATA, file), {
        readOnly: true,
      });
      try {
        assert.equal(
          original.prepare("SELECT COUNT(*) n FROM trades").get().n,
          1,
        );
      } finally {
        original.close();
      }
    } finally {
      await stop();
    }
  },
);

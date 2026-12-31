import {service} from "./src/macro-feed.mjs";
import { profileImage } from "./src/avatar.mjs";
import { targetValue } from "./src/awards.mjs";
import {
  closedWeeks,
  weekStart,
  validateProfile,
  coachContext,
} from "./src/insights.mjs";
import { wallClock } from "./src/model.mjs";
import { openWeb } from "./storage.mjs";
import { webBrief, ask, configured } from "./web-coach.mjs";
import { newRule, evaluate, feeMissing } from "./src/review.mjs";
import { fingerprint, pnl } from "./src/model.mjs";
import { createServer } from "node:http";
import { readFileSync } from "node:fs";
import {
  randomUUID as uid,
  randomBytes,
  scrypt,
  timingSafeEqual,
  createHash,
} from "node:crypto";
import { promisify } from "node:util";
import { normalize, fields, currencies } from "./src/model.mjs";
process.chdir(import.meta.dirname);
process.umask(0o077);
const port = Number(process.env.PORT || 47920);
const hosted = !!process.env.EDGE_WEB_ORIGIN;
const origin = process.env.EDGE_WEB_ORIGIN || "http://localhost:" + port;
const base = new URL(origin);
if (
  base.origin !== origin ||
  (hosted && base.protocol !== "https:") ||
  (process.env.NODE_ENV === "production" && !hosted) ||
  port === 47864
)
  throw Error("Use a separate web port and exact HTTPS origin for hosting.");
const beta = true;
const db = openWeb({ initialize: true });
db.exec("PRAGMA journal_mode=WAL;");
db.exec(`PRAGMA foreign_keys=ON;PRAGMA busy_timeout=4000;
CREATE TABLE IF NOT EXISTS users(id TEXT PRIMARY KEY,username TEXT UNIQUE COLLATE NOCASE,email TEXT UNIQUE COLLATE NOCASE,display TEXT,hash TEXT,recovery TEXT,theme TEXT,active TEXT);
CREATE TABLE IF NOT EXISTS sessions(token TEXT PRIMARY KEY,user TEXT REFERENCES users ON DELETE CASCADE,expires INTEGER);
CREATE TABLE IF NOT EXISTS books(id TEXT PRIMARY KEY,owner TEXT REFERENCES users ON DELETE CASCADE,name TEXT COLLATE NOCASE,kind TEXT,currency TEXT,settings TEXT,version INTEGER DEFAULT 0,feed TEXT UNIQUE,UNIQUE(owner,name));
CREATE TABLE IF NOT EXISTS trades(id TEXT PRIMARY KEY,book TEXT REFERENCES books ON DELETE CASCADE,created TEXT,body TEXT);
CREATE INDEX IF NOT EXISTS trades_by_book ON trades(book);
CREATE TABLE IF NOT EXISTS docs(id TEXT PRIMARY KEY,book TEXT REFERENCES books ON DELETE CASCADE,kind TEXT,body TEXT);
CREATE TABLE IF NOT EXISTS spaces(id TEXT PRIMARY KEY,owner TEXT REFERENCES users ON DELETE CASCADE,name TEXT,invite TEXT UNIQUE);
CREATE TABLE IF NOT EXISTS members(space TEXT REFERENCES spaces ON DELETE CASCADE,user TEXT REFERENCES users ON DELETE CASCADE,PRIMARY KEY(space,user));
CREATE TABLE IF NOT EXISTS posts(id TEXT PRIMARY KEY,space TEXT REFERENCES spaces ON DELETE CASCADE,author TEXT REFERENCES users ON DELETE CASCADE,created TEXT,body TEXT);`);
const run = (q, ...a) => db.prepare(q).run(...a),
  one = (q, ...a) => db.prepare(q).get(...a),
  all = (q, ...a) => db.prepare(q).all(...a);
const token = () => randomBytes(32).toString("base64url");
const digest = (v) => createHash("sha256").update(String(v)).digest("hex");
const check = (ok, msg = "Invalid request", status = 400) => {
  if (!ok) throw Object.assign(Error(msg), { status });
};
const str = (v, max = 80, required = true) => {
  check(
    typeof v === "string" && v.trim().length <= max && (!required || v.trim()),
    "Check the required fields and character limits.",
  );
  return v.trim();
};
function tx(fn) {
  db.exec("BEGIN IMMEDIATE");
  try {
    const result = fn();
    db.exec("COMMIT");
    return result;
  } catch (e) {
    db.exec("ROLLBACK");
    throw e;
  }
}
db.exec(`CREATE TABLE IF NOT EXISTS rules(book TEXT REFERENCES books ON DELETE CASCADE,version INTEGER,body TEXT,PRIMARY KEY(book,version));
CREATE TABLE IF NOT EXISTS imports(book TEXT REFERENCES books ON DELETE CASCADE,body TEXT);`);
db.exec(`CREATE TABLE IF NOT EXISTS beta_invites(id TEXT PRIMARY KEY,hash TEXT UNIQUE,expires INTEGER);
CREATE TABLE IF NOT EXISTS activity(token TEXT PRIMARY KEY REFERENCES sessions(token) ON DELETE CASCADE,seen INTEGER);`);
db.exec(`CREATE TABLE IF NOT EXISTS avatars(
  user TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  image TEXT NOT NULL, revision TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS coaching(book TEXT PRIMARY KEY REFERENCES books(id) ON DELETE CASCADE,body TEXT);
CREATE TABLE IF NOT EXISTS monthly_goals(book TEXT REFERENCES books(id) ON DELETE CASCADE, month TEXT, amount REAL NOT NULL, PRIMARY KEY(book, month));
CREATE TABLE IF NOT EXISTS digests(book TEXT PRIMARY KEY REFERENCES books(id) ON DELETE CASCADE,version INTEGER,week TEXT,body TEXT,seen TEXT);`);
db.exec(`CREATE TABLE IF NOT EXISTS device(
 token TEXT PRIMARY KEY REFERENCES sessions ON DELETE CASCADE,book TEXT REFERENCES books ON DELETE SET NULL,
 label TEXT,created INTEGER);
 CREATE TABLE IF NOT EXISTS consent(user TEXT PRIMARY KEY REFERENCES users ON DELETE CASCADE);
 PRAGMA user_version=1;`);
function revision(id, sid) {
  return digest(
    JSON.stringify([
      one("SELECT display,username,email,theme FROM users WHERE id=?", id),
      one("SELECT revision FROM avatars WHERE user=?", id),
      one("SELECT book FROM device WHERE token=?", sid),
      all("SELECT id,version FROM books WHERE owner=? ORDER BY id", id),
      all(
        "SELECT m.space, (SELECT COUNT(*) FROM members n WHERE n.space=m.space) AS n, (SELECT COUNT(*) FROM posts p WHERE p.space=m.space) AS posts, (SELECT id FROM posts p WHERE p.space=m.space ORDER BY rowid DESC LIMIT 1) AS last FROM members m WHERE m.user=? ORDER BY m.space",
        id,
      ),
      all(
        "SELECT b.id,d.seen FROM books b JOIN digests d ON b.id=d.book WHERE b.owner=?",
        id,
      ),
      all(
        "SELECT d.created,s.expires FROM device d JOIN sessions s ON d.token=s.token WHERE s.user=? ORDER BY d.created",
        id,
      ),
      !!one("SELECT 1 FROM consent WHERE user=?", id),
    ]),
  );
}
const mayAsk = (id) =>
  configured && !!one("SELECT 1 FROM consent WHERE user=?", id);
const rulesFor = (book) =>
  all("SELECT body FROM rules WHERE book=? ORDER BY version DESC", book).map(
    (x) => JSON.parse(x.body),
  );
const derive = promisify(scrypt);
let jobs = 0;
async function hash(p, salt = token()) {
  check(
    typeof p === "string" && p.length <= 256 && p.length >= 12,
    "Use 12 to 256 characters for your password.",
  );
  check(jobs < 3, "Please wait and try again.", 429);
  jobs++;
  try {
    return (
      salt +
      "." +
      (
        await derive(p, salt, 64, {
          N: 131072,
          r: 8,
          p: 1,
          maxmem: 192 * 1024 * 1024,
        })
      ).toString("hex")
    );
  } finally {
    jobs--;
  }
}
async function verify(u, p) {
  const x = await hash(p, u?.hash.split(".")[0]);
  check(
    u && timingSafeEqual(Buffer.from(u.hash), Buffer.from(x)),
    "Incorrect username or password.",
    401,
  );
  check(
    one("SELECT id FROM users WHERE id=? AND hash=?", u.id, u.hash),
    "Sign in again.",
    401,
  );
}
const attempts = new Map();
function limit(key, count = 15) {
  let a = attempts.get(key);
  if (!a || Date.now() > a.until) {
    a = { n: 0, until: Date.now() + 300000 };
    attempts.set(key, a);
  }
  check(++a.n <= count, "Please retry in five minutes.", 429);
}
setInterval(() => {
  for (const [k, v] of attempts) if (v.until < Date.now()) attempts.delete(k);
  run("DELETE FROM sessions WHERE expires<?", Date.now());
  if (beta) {
    run("DELETE FROM beta_invites WHERE expires<=?", Date.now());
    run(
      "DELETE FROM sessions WHERE token IN (SELECT token FROM activity WHERE seen<=?)",
      Date.now() - 30 * 60000,
    );
  }
}, 300000).unref();
const cookieName =
  base.protocol === "https:" ? "__Host-edgeweb" : "edgeweb" + port;
const cookie = (r, value, ttl) =>
  r.setHeader(
    "Set-Cookie",
    cookieName +
      "=" +
      value +
      "; HttpOnly; Path=/; SameSite=Strict; Max-Age=" +
      ttl +
      (base.protocol === "https:" ? "; Secure" : ""),
  );
function sign(r, id, agent = "") {
  const value = token();
  run(
    "INSERT INTO sessions VALUES (?,?,?)",
    digest(value),
    id,
    Date.now() + 86400000,
  );
  if (beta) run("INSERT INTO activity VALUES(?,?)", digest(value), Date.now());
  const platform = /iPhone|iPad/.test(agent)
    ? "iOS"
    : /Android/.test(agent)
      ? "Android"
      : /Macintosh/.test(agent)
        ? "Mac"
        : /Windows/.test(agent)
          ? "Windows"
          : /Linux/.test(agent)
            ? "Linux"
            : "Browser";
  const browser = /Edg\//.test(agent)
    ? "Edge"
    : /Firefox/.test(agent)
      ? "Firefox"
      : /Chrome/.test(agent)
        ? "Chrome"
        : /Safari/.test(agent)
          ? "Safari"
          : "Web";
  run(
    "INSERT INTO device VALUES(?,NULL,?,?)",
    digest(value),
    browser + " · " + platform,
    Date.now(),
  );
  cookie(r, value, 86400);
  return digest(value);
}
const identity = (x) => {
  const name = str(x.username, 32).toLowerCase(),
    email = str(x.email, 254).toLowerCase();
  check(
    /^[a-z0-9][a-z0-9_.-]{2,31}$/.test(name),
    "Use 3–32 letters, digits, dots, underscores or hyphens in your username.",
  );
  check(
    /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email),
    "Enter a valid email address.",
  );
  return [name, email, str(x.display || name, 60)];
};
const typesOfBook = [
  "Personal",
  "Demo",
  "Prop firm",
  "Funded",
  "Paper",
  "Backtest",
  "Other",
];
function bookData(x) {
  check(
    typesOfBook.includes(x.kind) && currencies.includes(x.currency),
    "Invalid journal type or currency.",
  );
  const settings = {
    zone: x.zone || Intl.DateTimeFormat().resolvedOptions().timeZone,
  };
  str(settings.zone, 80);
  try {
    new Intl.DateTimeFormat("en", { timeZone: settings.zone });
  } catch {
    throw Error("Choose a valid time zone.");
  }
  for (const k of [
    "balance",
    "dailyLimit",
    "target",
    "maxLoss",
    "threshold",
    "maxTrades",
    "riskBudget",
  ]) {
    const n = Number(x[k] || 0);
    check(
      Number.isFinite(n) && n >= 0 && n <= 1e12,
      "Limits and balance must be non-negative.",
    );
    settings[k] = n;
  }
  settings.hide = (Array.isArray(x.hide) ? x.hide : []).filter((k) =>
    ["Metrics", "Performance", "Coach", "Activity", "Trades"].includes(k),
  );
  return [str(x.name, 48), x.kind, x.currency, JSON.stringify(settings)];
}
const member = (u, id) =>
  check(
    one("SELECT 1 FROM members WHERE user=? AND space=?", u, id),
    "Space unavailable.",
    403,
  );
const markets=service(db,hosted);
function list(book) {
  return all("SELECT t.*,m.body AS snapshot FROM trades t LEFT JOIN macro_entries m ON t.id=m.trade WHERE t.book=? ORDER BY t.rowid", book).map(
    (t) => ({ ...JSON.parse(t.body), id: t.id, created: t.created, ...(t.snapshot ? {macro:JSON.parse(t.snapshot)} : {}) }),
  );
}
function profileFor(book) {
  return JSON.parse(
    one("SELECT body FROM coaching WHERE book=?", book)?.body ||
      '{"focus":"stops","target":90,"commitment":""}',
  );
}
function archive(book, trades) {
  const monday = weekStart(wallClock(book.zone));
  const old = one("SELECT * FROM digests WHERE book=?", book.id);
  if (old && old.week === monday && old.version === book.version)
    return { weeks: JSON.parse(old.body), seen: old.seen };
  const weeks = closedWeeks(trades || list(book.id), book.zone);
  run(
    "INSERT INTO digests(book,version,week,body) VALUES(?,?,?,?) ON CONFLICT(book) DO UPDATE SET version=excluded.version,week=excluded.week,body=excluded.body",
    book.id,
    book.version,
    monday,
    JSON.stringify(weeks),
  );
  return { weeks, seen: old?.seen || null };
}
function scheduledReports() {
  for (const { settings, ...b } of all(
    "SELECT id,version,settings FROM books",
  )) {
    try {
      const zone = JSON.parse(settings).zone;
      const old = one("SELECT version,week FROM digests WHERE book=?", b.id);
      if (
        !old ||
        old.week !== weekStart(wallClock(zone)) ||
        old.version !== b.version
      )
        archive({ ...b, zone });
    } catch {
      console.error("Weekly report deferred. Check database access.");
    }
  }
}
setInterval(scheduledReports, 15 * 60000).unref();
scheduledReports();
function view(id, sid) {
  const user = one(
    "SELECT id,username,email,display,theme,active FROM users WHERE id=?",
    id,
  );
  user.avatar = one("SELECT image FROM avatars WHERE user=?", id)?.image ?? null;
  const books = all(
    "SELECT id,name,kind,currency,settings,version,feed IS NOT NULL AS connected FROM books WHERE owner=? ORDER BY rowid",
    id,
  ).map(({ settings, ...x }) => ({
    zone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    ...x,
    ...JSON.parse(settings),
  }));
  user.active =
    one("SELECT book FROM device WHERE token=?", sid)?.book || user.active;
  const current = books.find((b) => b.id === user.active) || books[0];
  user.active = current.id;
  const trades = list(current.id);
  const report = archive(current, trades);
  const spaces = all(
    "SELECT s.id,s.name,s.owner FROM spaces s JOIN members m ON s.id=m.space WHERE m.user=?",
    id,
  ).map((s) => ({
    ...s,
    people: all(
      "SELECT u.id,u.username FROM members m JOIN users u ON u.id=m.user WHERE space=?",
      s.id,
    ),
    posts: all(
      "SELECT p.id,p.author,u.username,p.created,p.body FROM posts p JOIN users u ON u.id=p.author WHERE space=? ORDER BY p.rowid DESC LIMIT 200",
      s.id,
    ),
  }));
  return {
    user,
    books,
    spaces,
    beta,
    hosted,
    configured,
    devices: all(
      "SELECT d.label,d.created,s.expires,d.token=? AS current FROM device d JOIN sessions s ON d.token=s.token WHERE s.user=? AND s.expires>? ORDER BY current DESC,d.created DESC",
      sid,
      id,
      Date.now(),
    ),
    revision: revision(id, sid),
    coaching: profileFor(current.id),
    monthlyGoals: Object.fromEntries(
      all(
        "SELECT month,amount FROM monthly_goals WHERE book=?",
        current.id,
      ).map((x) => [x.month, x.amount]),
    ),
    ...report,
    rules: rulesFor(current.id),
    imports: all(
      "SELECT body FROM imports WHERE book=? ORDER BY rowid DESC",
      current.id,
    ).map((x) => JSON.parse(x.body)),
    ready: mayAsk(id),
    trades,
    docs: all(
      "SELECT * FROM docs WHERE book=? ORDER BY rowid DESC",
      current.id,
    ).map((d) => ({ ...JSON.parse(d.body), id: d.id, kind: d.kind })),
  };
}
function writeTrades(book, d) {
  let skipped = 0;
  if (d.remove) {
    check(
      run("DELETE FROM trades WHERE book=? AND id=?", book.id, d.remove)
        .changes,
      "Trade unavailable.",
    );
    return 0;
  }
  check(
    Array.isArray(d.rows) && d.rows.length > 0 && d.rows.length <= 20000,
    "Choose up to 20,000 trades.",
  );
  const key = (t) => digest(fingerprint(t));
  let net = 0,
    missing = 0,
    opened = 0,
    fees = 0;
  const zone = JSON.parse(book.settings).zone;
  const seen = new Set(
    d.importing
      ? list(book.id).flatMap((t) => [key(t), t.sourceKey].filter(Boolean))
      : [],
  );
  for (const item of d.rows) {
    const t = normalize(
      { ...item, currency: item.currency || book.currency },
      zone,
    );
    check(
      t.currency === book.currency,
      "Select a journal in " + t.currency + " to import these trades.",
    );
    if (d.importing) {
      t.sourceKey = key(t);
      if (seen.has(t.sourceKey)) {
        skipped++;
        continue;
      }
      seen.add(t.sourceKey);
      net += pnl(t) || 0;
      missing += Number(feeMissing(t));
      opened += Number(!t.closed);
      fees += t.fees;
    }
    if (item.id && !d.importing) {
      const old = one(
        "SELECT body FROM trades WHERE book=? AND id=?",
        book.id,
        item.id,
      );
      check(old, "Trade unavailable.");
      const prior = JSON.parse(old.body);
      if (prior.sourceKey) t.sourceKey = prior.sourceKey;
    }
    if (item.image) {
      check(
        typeof item.image === "string" &&
          /^data:image\/(png|jpeg|webp);base64,[a-zA-Z0-9+/=]+$/.test(
            item.image,
          ) &&
          item.image.length < 3000000,
        "Use a PNG, JPEG or WebP image under 2 MB.",
      );
      t.image = item.image;
    }
    if (item.id && !d.importing)
      check(
        run(
          "UPDATE trades SET body=? WHERE id=? AND book=?",
          JSON.stringify(t),
          item.id,
          book.id,
        ).changes,
        "Trade unavailable.",
      );
    else
      run(
        "INSERT INTO trades VALUES(?,?,?,?)",
        uid(),
        book.id,
        new Date().toISOString(),
        JSON.stringify(t),
      );
  }
  if (d.importing) {
    const statement =
      d.statement == null || d.statement === "" ? null : Number(d.statement);
    check(
      statement === null || Math.abs(net - statement) < 0.005,
      "Statement differs from import. Check duplicates and fees.",
    );
    run(
      "INSERT INTO imports VALUES(?,?)",
      book.id,
      JSON.stringify({
        date: new Date().toISOString(),
        source: String(d.source || "API").slice(0, 255),
        added: d.rows.length - skipped,
        skipped,
        missing,
        opened,
        fees,
        net,
        statement,
      }),
    );
  }
  try { markets.capture(book.id) } catch { console.warn("Market context deferred") }
  return skipped;
}
let pending = 0;
const types = {
  "/": "text/html",
  "/app.js": "text/javascript",
  "/app.css": "text/css",
  "/greeting.woff2": "font/woff2",
  "/inter.woff2": "font/woff2",
  "/TCC.png": "image/png",
};
const server = createServer(async (req, res) => {
  const send = (data, status = 200) => {
    res.writeHead(status, { "Content-Type": "application/json" });
    res.end(JSON.stringify(data));
  };
  res.setHeader("Cache-Control", "no-store");
  res.setHeader(
    "Permissions-Policy",
    "camera=(), microphone=(), geolocation=()",
  );
  res.setHeader("Cross-Origin-Resource-Policy", "same-origin");
  res.setHeader("X-Frame-Options", "DENY");
  if (base.protocol === "https:")
    res.setHeader("Strict-Transport-Security", "max-age=31536000");
  res.setHeader(
    "Content-Security-Policy",
    "default-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'; object-src 'none'; form-action 'self'; base-uri 'none'",
  );
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Referrer-Policy", "no-referrer");
  const path = req.url;
  try {
    check(
      req.headers.host === base.host &&
        (!req.headers.origin || req.headers.origin === origin),
      "Invalid origin.",
      403,
    );
    if (req.method === "GET" && Object.hasOwn(types, path)) {
      const file = readFileSync(
        "public" + (path === "/" ? "/index.html" : path),
      );
      res.writeHead(200, { "Content-Type": types[path] });
      return res.end(file);
    }
    if (req.method === "GET" && path === "/api/health")
      return send({ service: "edge-web", ok: !!one("SELECT 1") });
    check(path.startsWith("/api/"), "Unknown endpoint.", 404);
    const feed =
      path === "/api/import" && req.method === "POST" && !req.headers.origin;
    check(feed || req.headers["x-edge"] === "journal", "Access denied.", 403);
    check(
      (req.method === "GET" &&
        ["/api/state", "/api/revision"].includes(path)) ||
        (req.method === "POST" &&
          (feed || req.headers.origin === origin) &&
          req.headers["content-type"]?.startsWith("application/json")),
      "Invalid request.",
      403,
    );
    let raw = "",
      totalBytes = 0;
    const maxBytes = ["/api/save", "/api/import", "/api/doc"].includes(path)
      ? 12000000
      : path === "/api/avatar" ? 200000 : 64000;
    check(
      Number(req.headers["content-length"] || 0) <= maxBytes,
      "File too large.",
      413,
    );
    req.setEncoding("utf8");
    for await (const part of req) {
      totalBytes += Buffer.byteLength(part);
      raw += part;
      check(totalBytes <= maxBytes, "File too large.", 413);
    }
    const d = JSON.parse(raw || "{}");
    check(d && typeof d === "object" && !Array.isArray(d), "Invalid request.");
    if (feed) {
      limit("api", 180);
      const book = one(
        "SELECT * FROM books WHERE feed=?",
        digest((req.headers.authorization || "").replace(/^Bearer /, "")),
      );
      check(book, "Unauthorized.", 401);
      const skipped = tx(() => {
        const n = writeTrades(book, { rows: d.rows, importing: true });
        run("UPDATE books SET version=version+1 WHERE id=?", book.id);
        return n;
      });
      return send({ added: d.rows.length - skipped, skipped });
    }
    let sid = digest(
      (req.headers.cookie || "")
        .split(/; */)
        .find((x) => x.startsWith(cookieName + "="))
        ?.slice(cookieName.length + 1) || "",
    );
    const u = one(
      "SELECT u.* FROM users u JOIN sessions s ON u.id=s.user WHERE s.token=? AND s.expires>?",
      sid,
      Date.now(),
    );
    if (u)
      u.active =
        one("SELECT book FROM device WHERE token=?", sid)?.book || u.active;
    if (u && path === "/api/revision") {
      const row = one("SELECT seen FROM activity WHERE token=?", sid);
      if (!row || row.seen <= Date.now() - 1800000) return send({ user: null });
      return send({ user: u.id, revision: revision(u.id, sid) });
    }
    if (path === "/api/revision") return send({ user: null });
    if (beta && u) {
      const now = Date.now();
      if (
        !run(
          "UPDATE activity SET seen=? WHERE token=? AND seen>?",
          now,
          sid,
          now - 30 * 60000,
        ).changes
      ) {
        run("DELETE FROM sessions WHERE token=?", sid);
        cookie(res, "", 0);
        if (path === "/api/state") return send({ user: null, beta, hosted });
        if (
          ![
            "/api/login",
            "/api/register",
            "/api/recover",
            "/api/logout",
          ].includes(path)
        )
          check(false, "Your session expired.", 401);
      }
    }
    if (path === "/api/state")
      return send(u ? view(u.id, sid) : { user: null, beta, hosted });
    if (path === "/api/logout") {
      run("DELETE FROM sessions WHERE token=?", sid);
      cookie(res, "", 0);
      return send({ user: null, beta, hosted });
    }
    if (["/api/register", "/api/login", "/api/recover"].includes(path)) {
      limit("auth", 90);
      limit("name:" + str(d.username, 254).toLowerCase());
      if (path === "/api/register") {
        const invitation = beta
          ? digest(String(d.invitation || "").trim())
          : null;
        if (beta)
          check(
            one(
              "SELECT id FROM beta_invites WHERE hash=? AND expires>?",
              invitation,
              Date.now(),
            ),
            "A valid, unused beta invitation is required.",
            403,
          );
        const profile = identity(d),
          pw = await hash(d.password),
          code = token(),
          id = uid(),
          bid = uid();
        const book = bookData({
          name: d.name || d.kind || "Personal",
          currency: d.currency,
          zone: d.zone,
          kind: d.kind || "Personal",
        });
        tx(() => {
          if (beta)
            check(
              run(
                "DELETE FROM beta_invites WHERE hash=? AND expires>?",
                invitation,
                Date.now(),
              ).changes,
              "Invitation expired or already used.",
              403,
            );
          run(
            "INSERT INTO users VALUES(?,?,?,?,?,?,?,?)",
            id,
            ...profile,
            pw,
            digest(code),
            d.theme === "dark" ? "dark" : "light",
            bid,
          );
          run(
            "INSERT INTO books(id,owner,name,kind,currency,settings) VALUES(?,?,?,?,?,?)",
            bid,
            id,
            ...book,
          );
        });
        sid = sign(res, id, req.headers["user-agent"]);
        return send({ ...view(id, sid), recovery: code });
      }
      const who = one(
        "SELECT * FROM users WHERE username=? OR email=?",
        d.username.trim(),
        d.username.trim(),
      );
      if (path === "/api/recover") {
        check(
          who && who.recovery === digest(d.code),
          "Incorrect username or recovery code.",
        );
        const pw = await hash(d.password),
          code = token();
        tx(() => {
          check(
            run(
              "UPDATE users SET hash=?,recovery=? WHERE id=? AND recovery=?",
              pw,
              digest(code),
              who.id,
              who.recovery,
            ).changes,
            "Expired recovery code.",
          );
          run("DELETE FROM sessions WHERE user=?", who.id);
        });
        sid = sign(res, who.id, req.headers["user-agent"]);
        return send({ ...view(who.id, sid), recovery: code });
      }
      await verify(who, d.password);
      sid = sign(res, who.id, req.headers["user-agent"]);
      return send(view(who.id, sid));
    }
    check(u, "Session expired. Sign in again.", 401);
    const id = u.id;
    if (d.actor)
      check(d.actor === id, "Account changed. Reload before continuing.", 409);
    const book = one(
      "SELECT * FROM books WHERE id=? AND owner=?",
      d.book || u.active,
      id,
    );
    check(book, "Journal unavailable.", 403);
    const op = path.slice(5);
    if (op === "ai-consent") {
      check(
        configured && typeof d.enabled === "boolean",
        "Cloud coach unavailable.",
      );
      if (d.enabled) run("INSERT OR IGNORE INTO consent VALUES(?)", id);
      else run("DELETE FROM consent WHERE user=?", id);
      return send(view(id, sid));
    }
    if (op === "signout-others") {
      run("DELETE FROM sessions WHERE user=? AND token<>?", id, sid);
      return send(view(id, sid));
    }
    if (["checkout", "trial", "portal", "stripe", "kite-preview"].includes(op))
      check(false, "Unavailable in this edition.", 404);
    if (op === "read-week") {
      check(book.id === u.active, "Select the journal first.", 409);
      const report = archive({ ...book, ...JSON.parse(book.settings) });
      check(
        d.start && report.weeks[0]?.start === d.start,
        "Refresh to see your latest report.",
        409,
      );
      run("UPDATE digests SET seen=? WHERE book=?", d.start, book.id);
      return send(view(id, sid));
    }
    if (["macro","macro-brief"].includes(op)) {
      check(d.actor===id && d.book===u.active, "Reopen the active journal.",409);
      limit("macro:"+id,60);
      const ai=mayAsk(id) ? webBrief : null;
      if(op==="macro")await markets.refresh(d.force===true);
      const brief=op==="macro-brief"?await markets.summarize(ai):null;
      check(one("SELECT 1 FROM sessions WHERE token=? AND user=? AND expires>?",sid,id,Date.now()),"Session expired.",401);
      check(one("SELECT 1 FROM books WHERE id=? AND owner=?",book.id,id),"Journal unavailable.",409);
      if(op==="macro-brief")return send({brief});
      return send({...tx(()=>markets.dashboard(book.id,d.prefs)),ai:!!ai});
    }
    if (path === "/api/coach") {
      limit("coach:" + id, 40);
      check(
        typeof d.input === "string" && d.input.length <= 8000,
        "Please shorten the question.",
      );
      check(
        book.id === u.active,
        "Refresh before coaching a different journal.",
        409,
      );
      check(d.rules !== true, "Unsupported request.", 400);
      const context =
        coachContext(
          JSON.parse(book.settings),
          list(book.id),
          profileFor(book.id),
        ) + "\n";
      check(mayAsk(id), "Enable cloud coaching in Web access first.", 403);
      check(pending < 4, "Please retry shortly.", 429);
      let response;
      pending++;
      try {
        response = await ask(context + d.input);
      } catch {
        check(
          false,
          "AI review unavailable. Your calculated evidence is still available.",
          503,
        );
      } finally {
        pending--;
      }
      check(
        one(
          "SELECT 1 FROM sessions WHERE user=? AND token=? AND expires>?",
          id,
          sid,
          Date.now(),
        ),
        "Session expired.",
        401,
      );
      return send(response);
    }
    let extra = {};
    if (
      path === "/api/profile" ||
      path === "/api/delete-user" ||
      path === "/api/recovery"
    ) {
      limit("profile:" + id);
      await verify(u, d.password);
      if (path === "/api/delete-user") {
        run("DELETE FROM users WHERE id=?", id);
        cookie(res, "", 0);
        return send({ user: null, beta, hosted });
      }
      if (path === "/api/recovery") {
        extra.recovery = token();
        run(
          "UPDATE users SET recovery=? WHERE id=?",
          digest(extra.recovery),
          id,
        );
      } else {
        const pw = d.newPassword ? await hash(d.newPassword) : u.hash;
        check(
          run(
            "UPDATE users SET username=?,email=?,display=?,hash=? WHERE id=? AND hash=?",
            ...identity(d),
            pw,
            id,
            u.hash,
          ).changes,
          "Sign in again.",
        );
      }
      run("DELETE FROM sessions WHERE user=?", id);
      sid = sign(res, id, req.headers["user-agent"]);
      run("UPDATE device SET book=? WHERE token=?", u.active, sid);
    } else
      tx(() => {
        if (path === "/api/avatar") {
          if (d.pixels === null) run("DELETE FROM avatars WHERE user=?", id);
          else {
            const image = profileImage(d.pixels);
            check(image, "Choose a valid profile photo.");
            run(
              "INSERT INTO avatars(user,image,revision) VALUES(?,?,?) ON CONFLICT(user) DO UPDATE SET image=excluded.image,revision=excluded.revision",
              id, image, uid(),
            );
          }
        } else if (path === "/api/delete-book") {
          check(d.book === book.id, "Choose the journal to delete.");
          const target = one("SELECT name,version FROM books WHERE owner=? AND id=?", id, book.id);
          check(target && d.version === target.version, "Journal changed. Refresh and try again.", 409);
          check(d.name === target.name, "Enter the exact journal name.");
          const next = one(
            "SELECT id FROM books WHERE owner=? AND id<>? ORDER BY (id=?) DESC,rowid LIMIT 1",
            id, book.id, u.active,
          );
          check(next, "Keep at least one trading account.");
          run("UPDATE users SET active=? WHERE id=? AND active=?", next.id, id, book.id);
          run("UPDATE device SET book=? WHERE book=?", next.id, book.id);
          check(run("DELETE FROM books WHERE id=? AND owner=?", book.id, id).changes, "Journal unavailable.", 409);
        } else if (path === "/api/theme")
          run(
            "UPDATE users SET theme=? WHERE id=?",
            d.theme === "dark" ? "dark" : "light",
            id,
          );
        else if (path === "/api/switch")
          run("UPDATE device SET book=? WHERE token=?", book.id, sid);
        else if (path === "/api/create") {
          const bid = uid();
          run(
            "INSERT INTO books(id,owner,name,kind,currency,settings) VALUES (?,?,?,?,?,?)",
            bid,
            id,
            ...bookData(d),
          );
          run("UPDATE device SET book=? WHERE token=?", bid, sid);
        } else if (path === "/api/space") {
          const sid = d.space;
          if (d.action === "create") {
            const key = uid();
            extra.invite = token();
            run(
              "INSERT INTO spaces VALUES(?,?,?,?)",
              key,
              id,
              str(d.name),
              digest(extra.invite),
            );
            run("INSERT INTO members VALUES(?,?)", key, id);
          } else if (d.action === "join") {
            const group = one(
              "SELECT id FROM spaces WHERE invite=?",
              digest(str(d.code)),
            );
            check(group, "Invite is invalid or expired.");
            run("INSERT OR IGNORE INTO members VALUES(?,?)", group.id, id);
          } else {
            member(id, sid);
            const owner =
              one("SELECT owner FROM spaces WHERE id=?", sid).owner === id;
            if (d.action === "post")
              run(
                "INSERT INTO posts VALUES (?,?,?,?,?)",
                uid(),
                sid,
                id,
                new Date().toISOString(),
                str(d.body, 8000),
              );
            else if (d.action === "remove")
              run(
                "DELETE FROM posts WHERE space=? AND id=? AND (author=? OR ?=1)",
                sid,
                d.post,
                id,
                +owner,
              );
            else if (d.action === "leave" && !owner)
              run("DELETE FROM members WHERE space=? AND user=?", sid, id);
            else if (d.action === "kick" && owner && d.person !== id)
              run(
                "DELETE FROM members WHERE space=? AND user=?",
                sid,
                d.person,
              );
            else if (d.action === "rotate" && owner) {
              extra.invite = token();
              run(
                "UPDATE spaces SET invite=? WHERE id=?",
                digest(extra.invite),
                sid,
              );
            } else if (d.action === "delete" && owner)
              run("DELETE FROM spaces WHERE id=?", sid);
            else check(false, "Permission denied.", 403);
          }
        } else {
          check(
            d.book === u.active && d.version === book.version,
            "Journal changed. Reload and retry.",
            409,
          );
          if (op === "monthly-goal") {
            const month = wallClock(JSON.parse(book.settings).zone).slice(0, 7);
            check(
              d.month === month,
              "The journal month changed. Refresh and retry.",
              409,
            );
            const amount = targetValue(d.amount);
            if (amount === 0)
              run(
                "DELETE FROM monthly_goals WHERE book=? AND month=?",
                book.id,
                month,
              );
            else
              run(
                "INSERT INTO monthly_goals VALUES(?,?,?) ON CONFLICT(book,month) DO UPDATE SET amount=excluded.amount",
                book.id,
                month,
                amount,
              );
          } else if (op === "coaching") {
            const pref = validateProfile(d);
            run(
              "INSERT INTO coaching VALUES(?,?) ON CONFLICT(book) DO UPDATE SET body=excluded.body",
              book.id,
              JSON.stringify(pref),
            );
          } else if (op === "rule") {
            const rules = rulesFor(book.id),
              current = rules[0],
              trades = list(book.id);
            const update = () =>
              run(
                "UPDATE rules SET body=? WHERE book=? AND version=?",
                JSON.stringify(current),
                book.id,
                current.version,
              );
            if (d.action === "start") {
              if (current && !current.retired) {
                current.retired = new Date().toISOString();
                update();
              }
              const rule = newRule(d, trades, rules.length + 1);
              run(
                "INSERT INTO rules VALUES(?,?,?)",
                book.id,
                rule.version,
                JSON.stringify(rule),
              );
            } else {
              check(current && !current.retired, "Choose an active rule.");
              if (d.action === "retire")
                current.retired = new Date().toISOString();
              else if (d.action === "keep") {
                const complete = evaluate(current, trades).windows.filter(
                  (w) => w.n === 20,
                ).length;
                check(
                  complete >= 2 && complete > current.kept,
                  "Finish another comparison first.",
                );
                current.kept = complete;
              } else check(false);
              update();
            }
          } else if (path === "/api/save") extra.skipped = writeTrades(book, d);
          else if (path === "/api/book") {
            check(
              d.currency === book.currency,
              "Currency cannot change after creation.",
            );
            run(
              "UPDATE books SET name=?,kind=?,currency=?,settings=? WHERE id=?",
              ...bookData(d),
              book.id,
            );
          } else if (path === "/api/feed") {
            extra.key = d.enabled ? token() : null;
            run(
              "UPDATE books SET feed=? WHERE id=?",
              extra.key ? digest(extra.key) : null,
              book.id,
            );
          } else if (path === "/api/doc") {
            if (d.remove)
              check(
                run("DELETE FROM docs WHERE id=? AND book=?", d.remove, book.id)
                  .changes,
                "Entry unavailable.",
              );
            else {
              const { kind, id: docId, ...data } = d.doc;
              check(
                [
                  "note",
                  "strategy",
                  "report",
                  "template",
                  "event",
                ].includes(kind),
                "Unknown entry type.",
              );
              str(data.title, 120);
              const body = JSON.stringify(data);
              check(body.length < 6000000, "Entry too large.");
              if (docId)
                check(
                  run(
                    "UPDATE docs SET body=? WHERE id=? AND kind=? AND book=?",
                    body,
                    docId,
                    kind,
                    book.id,
                  ).changes,
                  "Entry unavailable.",
                );
              else
                run(
                  "INSERT INTO docs VALUES(?,?,?,?)",
                  uid(),
                  book.id,
                  kind,
                  body,
                );
            }
          } else check(false, "Unknown endpoint.", 404);
          run("UPDATE books SET version=version+1 WHERE id=?", book.id);
        }
      });
    send({ ...view(id, sid), ...extra });
  } catch (e) {
    const constraint = e.message.includes("UNIQUE constraint failed");
    send(
      {
        error: constraint
          ? "That username, email or journal name is already in use."
          : e.code || e instanceof TypeError || e instanceof SyntaxError
            ? "Could not process the request."
            : e.message,
      },
      e.status || 400,
    );
  }
});
server.listen(
  port,
  hosted && process.env.EDGE_WEB_CONTAINER === "1" ? "0.0.0.0" : "127.0.0.1",
  () => console.log("The Edge Journal · " + origin),
);

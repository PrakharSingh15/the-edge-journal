import { DatabaseSync, backup } from "node:sqlite";
import { join, resolve } from "node:path";
import { homedir } from "node:os";
import { mkdirSync, existsSync, chmodSync } from "node:fs";
process.umask(0o077);
const [mode, path, to] = process.argv.slice(2);
const folder =
  process.env.EDGE_DATA ||
  join(homedir(), "Library", "Application Support", "The Edge Journal");
const restore = mode === "restore";
if (!["restore", "snapshot"].includes(mode) || (restore && (!path || !to)))
  throw Error(
    "Use snapshot [destination directory] or restore <snapshot> <new directory>",
  );
const from = restore ? resolve(path) : join(folder, "edge.sqlite");
const out = restore ? resolve(to) : resolve(path || join(folder, "backups"));
if (restore && existsSync(out))
  throw Error(
    "Choose a new restore folder. Existing data will never be replaced.",
  );
const dest = join(
  out,
  restore
    ? "edge.sqlite"
    : "edge-" + new Date().toISOString().replace(/[:.]/g, "-") + ".sqlite",
);
if (existsSync(dest)) throw Error("File exists.");
mkdirSync(out, { recursive: true, mode: 0o700 });
const source = new DatabaseSync(from, { readOnly: true });
await backup(source, dest);
source.close();
chmodSync(dest, 0o600);
const db = new DatabaseSync(dest);
if (
  db.prepare("PRAGMA integrity_check").get().integrity_check !== "ok" ||
  db.prepare("PRAGMA foreign_key_check").all().length
)
  throw Error("Backup integrity check failed.");
db.exec("DELETE FROM sessions; UPDATE books SET feed=NULL;");
if (
  db
    .prepare(
      "SELECT name FROM sqlite_master WHERE type='table' AND name='access'",
    )
    .get()
)
  db.exec("UPDATE access SET mailhash=NULL,deadline=NULL;");
if (
  db
    .prepare(
      "SELECT 1 FROM sqlite_master WHERE type='table' AND name='beta_invites'",
    )
    .get()
)
  db.exec("DELETE FROM beta_invites;DELETE FROM activity;");
db.exec("VACUUM");
db.close();
console.log("Verified " + dest);

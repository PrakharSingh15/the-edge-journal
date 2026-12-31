import {
  existsSync,
  lstatSync,
  mkdirSync,
  realpathSync,
  readdirSync,
} from "node:fs";
import { homedir } from "node:os";
import { join, resolve, isAbsolute, dirname, basename } from "node:path";
import { DatabaseSync } from "node:sqlite";

process.umask(0o077);
export const file = "journal-web.sqlite";
export const appId = 0x45445731;
export function directory(path = process.env.EDGE_WEB_DATA) {
  if (!path || !isAbsolute(path))
    throw Error("Set EDGE_WEB_DATA to an absolute, dedicated web directory.");
  const parts = [];
  let root = resolve(path);
  while (!existsSync(root)) {
    parts.unshift(basename(root));
    root = dirname(root);
  }
  const result = join(realpathSync(root), ...parts);
  const personal = join(
    homedir(),
    "Library",
    "Application Support",
    "The Edge Journal",
  ).toLowerCase();
  if (
    result.toLowerCase().startsWith(personal) ||
    existsSync(join(result, "edge.sqlite"))
  )
    throw Error("Web storage must be independent from personal journals.");
  return result;
}
export function verify(db) {
  if (db.prepare("PRAGMA application_id").get().application_id !== appId)
    throw Error("Only Edge Web databases are supported.");
}
export function openWeb({ initialize = false } = {}) {
  const dir = directory();
  const path = join(dir, file);
  if (!existsSync(path)) {
    if (!initialize) throw Error("Start Edge Web first.");
    mkdirSync(dir, { recursive: true, mode: 0o700 });
    if (readdirSync(dir).length)
      throw Error("Choose an empty directory for Edge Web.");
  } else {
    const s = lstatSync(path);
    if (!s.isFile() || s.nlink !== 1)
      throw Error("Use a regular independent database.");
    const check = new DatabaseSync(path, { readOnly: true });
    try {
      verify(check);
    } finally {
      check.close();
    }
  }
  const db = new DatabaseSync(path);
  if (db.prepare("PRAGMA user_version").get().user_version > 1) {
    db.close();
    throw Error("A newer Edge Web version is required.");
  }
  db.exec(
    "PRAGMA busy_timeout=4000; PRAGMA foreign_keys=ON; PRAGMA application_id=" +
      appId,
  );
  return db;
}

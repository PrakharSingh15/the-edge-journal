import { DatabaseSync } from "node:sqlite";
import { randomBytes, createHash } from "node:crypto";
import { join, isAbsolute, resolve } from "node:path";
import { homedir } from "node:os";
process.umask(0o077);
const folder = process.env.EDGE_DATA;
if (
  !folder ||
  !isAbsolute(folder) ||
  resolve(folder) ===
    join(homedir(), "Library", "Application Support", "The Edge Journal")
)
  throw Error(
    "Set EDGE_DATA to your separate beta folder and start the beta server first.",
  );
const db = new DatabaseSync(join(folder, "edge.sqlite"), { open: false });
import { existsSync } from "node:fs";
if (!existsSync(join(folder, "edge.sqlite")))
  throw Error("Start the beta server first.");
db.open();
const action = process.argv[2];
if (
  !db
    .prepare(
      "SELECT 1 FROM sqlite_master WHERE type='table' AND name='beta_invites'",
    )
    .get()
)
  throw Error("Start the beta server first.");
if (action === "invite") {
  const code = randomBytes(24).toString("base64url"),
    id = randomBytes(8).toString("hex");
  db.prepare("INSERT INTO beta_invites VALUES(?,?,?)").run(
    id,
    createHash("sha256").update(code).digest("hex"),
    Date.now() + 48 * 3600000,
  );
  console.log(
    "Invitation ID " + id + " · Single use · Valid for 48 hours\n" + code,
  );
} else if (action === "revoke") {
  console.log(
    db.prepare("DELETE FROM beta_invites WHERE id=?").run(process.argv[3] || "")
      .changes
      ? "Invitation revoked."
      : "No pending invitation with that ID.",
  );
} else if (action === "list") {
  console.table(
    db
      .prepare("SELECT id,expires FROM beta_invites WHERE expires>?")
      .all(Date.now())
      .map((x) => ({ ...x, expires: new Date(x.expires).toISOString() })),
  );
} else throw Error("Use invite, list or revoke <id>.");
db.close();

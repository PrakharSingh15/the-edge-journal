import { openWeb } from "./storage.mjs";
import { randomBytes, createHash } from "node:crypto";
const db = openWeb();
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

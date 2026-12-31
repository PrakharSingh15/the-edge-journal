import { join } from "node:path";
import { homedir } from "node:os";
import { spawn, execFileSync } from "node:child_process";
import { once } from "node:events";
import { existsSync, writeFileSync, readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { openWeb } from "./storage.mjs";
process.chdir(import.meta.dirname);
const dir = join(
  homedir(),
  "Library",
  "Application Support",
  "Edge Web Preview",
);
const port = 47920;
const url = "http://localhost:" + port;
const invitation = join(dir, "First web invitation.txt");
const env = {
  PATH: process.env.PATH,
  HOME: homedir(),
  PORT: String(port),
  EDGE_WEB_DATA: dir,
};
process.env.EDGE_WEB_DATA = dir;
async function alive() {
  try {
    const r = await fetch(url + "/api/health", {
      signal: AbortSignal.timeout(2000),
      redirect: "error",
    });
    return (await r.json()).service === "edge-web";
  } catch {
    return false;
  }
}
if (!(await alive())) {
  const child = spawn(process.execPath, ["server.mjs"], {
    env,
    stdio: ["ignore", "pipe", "inherit"],
    detached: true,
  });
  await Promise.race([
    once(child.stdout, "data"),
    once(child, "exit").then(() => {
      throw Error("Preview could not start.");
    }),
  ]);
  child.stdout.destroy();
  child.unref();
}
if (!(await alive())) throw Error("Could not reach the web preview.");
const db = openWeb();
if (!db.prepare("SELECT 1 FROM users LIMIT 1").get()) {
  const previous = existsSync(invitation)
    ? readFileSync(invitation, "utf8").trim().split("\n").at(-1)
    : "";
  if (
    !previous ||
    !db
      .prepare("SELECT 1 FROM beta_invites WHERE hash=? AND expires>?")
      .get(createHash("sha256").update(previous).digest("hex"), Date.now())
  ) {
    const code = execFileSync(process.execPath, ["beta.mjs", "invite"], {
      env,
      encoding: "utf8",
    })
      .trim()
      .split("\n")[1];
    writeFileSync(
      invitation,
      "The Edge Journal · Local web preview\n\nChoose Create account in the browser. Paste the single-use invitation below. It expires in 48 hours. Reopen the preview launcher if it expires before signup.\n\n" +
        code +
        "\n",
      { mode: 0o600 },
    );
  }
  if (!process.argv.includes("--start-only"))
    execFileSync("/usr/bin/open", ["-t", invitation]);
}
db.close();
if (!process.argv.includes("--start-only"))
  execFileSync("/usr/bin/open", [url]);
console.log("Web preview ready at " + url);

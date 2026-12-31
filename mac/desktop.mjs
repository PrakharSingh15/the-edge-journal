import { spawn, spawnSync } from "node:child_process";
import { setTimeout as wait } from "node:timers/promises";
import { realpathSync } from "node:fs";
const port = Number(process.env.EDGE_LOCAL_PORT || 47864);
const mode = process.argv[2];
if (
  !Number.isInteger(port) ||
  port < 1024 ||
  port > 65535 ||
  process.env.EDGE_ORIGIN
)
  throw Error("Use the desktop launcher only for a local journal.");
const root = realpathSync(import.meta.dirname),
  url = "http://127.0.0.1:" + port;
function inspect(...args) {
  const r = spawnSync("/usr/sbin/lsof", args, { encoding: "utf8" });
  return r.stdout?.trim() || "";
}
function owner() {
  const pid = inspect("-nP", "-t", "-iTCP@127.0.0.1:" + port, "-sTCP:LISTEN");
  if (!pid) return null;
  if (
    !/^\d+$/.test(pid) ||
    !inspect("-a", "-p", pid, "-d", "cwd", "-Fn")
      .split("\n")
      .includes("n" + root)
  )
    throw Error(
      "Another application or another copy is using port " + port + ".",
    );
  return Number(pid);
}
async function ready() {
  try {
    const r = await fetch(url + "/api/health", {
      redirect: "error",
      signal: AbortSignal.timeout(750),
    });
    return r.ok && (await r.json()) === "edge-journal";
  } catch {
    return false;
  }
}
if (mode === "stop") {
  const pid = owner();
  if (!pid) console.log("The Edge Journal is already stopped.");
  else {
    if (!(await ready()) || owner() !== pid)
      throw Error("Could not verify the running journal. Left it running.");
    process.kill(pid, "SIGTERM");
    for (let i = 0; i < 40 && owner() === pid; i++) await wait(100);
    if (owner() === pid)
      throw Error(
        "The journal is still finishing a request. Try again shortly.",
      );
    console.log(
      "The Edge Journal has stopped. Your saved records stay on this Mac.",
    );
  }
} else if (mode === "open") {
  if (!owner()) {
    const child = spawn(
      process.execPath,
      ["--disable-warning=ExperimentalWarning", "server.mjs"],
      {
        cwd: root,
        env: { ...process.env, PORT: String(port) },
        detached: true,
        stdio: "ignore",
      },
    );
    child.unref();
  }
  let up = false;
  for (let i = 0; i < 80; i++) {
    if (await ready()) {
      up = true;
      break;
    }
    await wait(250);
  }
  if (!up || !owner())
    throw Error(
      "The journal did not start. Check Node 24 and port " + port + ".",
    );
  if (!process.env.EDGE_NO_OPEN) spawnSync("/usr/bin/open", [url]);
  console.log(
    "The Edge Journal is running at " +
      url +
      ". You can close Terminal. Use Stop The Edge Journal.command when finished.",
  );
} else throw Error("Choose open or stop.");

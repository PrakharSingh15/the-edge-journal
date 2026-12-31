import { chromium } from "playwright-core";
import { once } from "node:events";
import { spawn, execFileSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { join, resolve } from "node:path";
import { tmpdir } from "node:os";
import { randomUUID } from "node:crypto";
import assert from "node:assert/strict";
const cwd = import.meta.dirname;
const dir = mkdtempSync(join(tmpdir(), "edge-web-browser-"));
const env = { EDGE_WEB_DATA: dir, PORT: "47926", PATH: process.env.PATH };
const child = spawn(process.execPath, ["server.mjs"], {
  cwd,
  env,
  stdio: ["ignore", "pipe", "inherit"],
});
await once(child.stdout, "data");
const code = execFileSync(process.execPath, ["beta.mjs", "invite"], {
  cwd,
  env,
  encoding: "utf8",
})
  .trim()
  .split("\n")[1];
const browser = await chromium.launch({ channel: "chrome", headless: true });
const name = "prakhar",
  pw = randomUUID(),
  errors = [];
const url = "http://localhost:47926";
const page = async () => {
  const ctx = await browser.newContext({
    viewport: { width: 1350, height: 850 },
  });
  const p = await ctx.newPage();
  p.on("pageerror", (e) => {
    errors.push(e.message);
    console.log(e.message);
  });
  p.setDefaultTimeout(6000);
  await p.goto(url);
  return {
    p,
    click: async (name) =>
      p.getByRole("button", { name, exact: true }).last().click(),
    fill: async (label, text) =>
      p.getByLabel(label, { exact: true }).last().fill(text),
    snap: async (label) =>
      p.screenshot({
        animations: "disabled",
        path: join(process.env.EDGE_SHOTS || dir, "web-" + label + ".png"),
      }),
  };
};
let one;
try {
  one = await page();
  const { p, fill, click } = one;
  await p.clock.setFixedTime(new Date("2026-12-29T14:00:00"));
  await click("Create an account");
  await fill("Username", name);
  await fill("Email", "webreview@example.test");
  await fill("Private beta invitation", code);
  await fill("Password", pw);
  await click("Create account");
  await p.getByText("Save your recovery key").waitFor();
  assert.equal(await p.locator(".arrival").count(), 0);
  await click("Done");
  const greeting = p.locator(".arrival[open]");
  await greeting.waitFor();
  assert.match(await greeting.innerText(), /Good Afternoon,\s*Prakhar/);
  async function capture(which) {
    await p.waitForTimeout(1180);
    if (process.env.EDGE_SHOTS)
      await p.screenshot({
        path: join(process.env.EDGE_SHOTS, "arrival-" + which + ".png"),
      });
  }
  await capture("afternoon");
  async function checkTheme(dialog, dark) {
    assert.equal(await dialog.evaluate(el=>getComputedStyle(el).animationName),"arrival-exit");
    const styles = await dialog.evaluate(el=>{
      const logo=el.querySelector("img.arrival-mark");
      return [getComputedStyle(el).backgroundColor, getComputedStyle(el.querySelector("bdi")).color, logo.complete && logo.naturalWidth>0];
    });
    assert.deepEqual(styles, dark ? ["rgb(18, 18, 21)", "rgb(255, 137, 163)", true] : ["rgb(246, 246, 247)", "rgb(138, 12, 48)", true]);
  }
  await checkTheme(greeting,false);
  await greeting.waitFor({ state: "detached", timeout: 3200 });
  console.log(
    "Recovery completed first, greeting personalized and dismissed automatically",
  );
  await p.reload();
  await p.getByRole("heading", { name: "Dashboard", exact: true }).waitFor();
  assert.equal(await greeting.count(), 0);
  await click("Switch to dark theme");
  await click("Trade log");
  assert.equal(await greeting.count(), 0);
  console.log("Reload, theme change and navigation skipped greeting");
  const context = p.context();
  await p.close();
  const quick = await context.newPage();
  await quick.clock.setFixedTime(new Date("2026-12-29T14:00:07"));
  await quick.goto(url);
  await quick
    .getByRole("heading", { name: "Dashboard", exact: true })
    .waitFor();
  assert.equal(await quick.locator(".arrival").count(), 0);
  console.log("Quick reopen skipped greeting");
  await quick.close();
  const later = await context.newPage();
  await later.clock.setFixedTime(new Date("2026-12-29T14:00:39"));
  await later.goto(url);
  await later.locator(".arrival[open]").waitFor({ timeout: 4000 });
  await later.keyboard.press("Escape");
  await later.locator(".arrival").waitFor({ state: "detached" });
  console.log(
    "Close and reopen after 32 seconds (simulated clock), Escape passed",
  );
  for (const [hour, scene] of [
    [6, "morning"],
    [18, "evening"],
    [23, "night"],
  ]) {
    await later.getByRole("button", { name: "Sign out", exact: true }).click();
    await later.clock.setFixedTime(
      new Date("2026-12-30T" + String(hour).padStart(2, "0") + ":00:00"),
    );
    await later.getByLabel("Username or email").fill(name);
    await later.getByLabel("Password", { exact: true }).fill(pw);
    await later
      .getByRole("button", { name: "Sign in", exact: true })
      .last()
      .click();
    const dialog = later.locator(".arrival[open]");
    await dialog.waitFor({ timeout: 5000 });
    await later.setViewportSize({
      width: scene === "night" ? 375 : 1220,
      height: 798,
    });
    await later.waitForTimeout(1200);
    assert.match(
      await dialog.innerText(),
      hour === 6 ? /Good Morning,\s*Prakhar/ : /Good Evening,\s*Prakhar/,
    );
    await checkTheme(dialog,true);
    assert(
      await later.evaluate(() => document.fonts.check('350 84px "Edge Serif"')),
    );
    assert(await dialog.evaluate((el) => el.scrollWidth <= el.clientWidth));
    if (process.env.EDGE_SHOTS)
      await later.screenshot({
        path: join(process.env.EDGE_SHOTS, "arrival-" + scene + ".png"),
      });
    await dialog.click();
    await dialog.waitFor({ state: "detached" });
    console.log("Explicit sign-in and click dismissal", scene);
  }
  await later.close();
  const real = await context.newPage();
  await real.clock.install({ time: new Date() });
  await real.emulateMedia({ reducedMotion: "reduce" });
  await real.goto(url);
  await real.getByRole("heading", { name: "Dashboard", exact: true }).waitFor();
  await real.close();
  console.log("Waiting 31 real seconds");
  await new Promise((r) => setTimeout(r, 31000));
  const back = await context.newPage();
  await back.emulateMedia({ reducedMotion: "reduce" });
  await back.goto(url);
  const welcome = back.locator(".arrival[open]");
  await welcome.waitFor({ timeout: 4000 });
  assert.equal(
    await welcome.evaluate((el) => el.getAnimations({ subtree: true }).length),
    0,
  );
  await welcome.waitFor({ state: "detached" });
  console.log("Real close and reopen, reduced motion passed");
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
  child.kill();
  await once(child, "exit");
  rmSync(dir, { recursive: true, force: true });
}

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
const env = { EDGE_WEB_DATA: dir, PORT: "47923", PATH: process.env.PATH };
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
const name = "webreview",
  pw = randomUUID(),
  errors = [];
const url = "http://localhost:47923";
const page = async () => {
  const p = await browser.newPage({ viewport: { width: 1350, height: 850 } });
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
let one, two;
try {
  one = await page();
  const { p, click, fill, snap } = one;
  await p.getByText("Welcome back").waitFor();
  await p.evaluate(() => document.fonts.ready);
  await snap("signin");
  await click("Create an account");
  await fill("Username", name);
  await fill("Email", "webreview@example.test");
  await fill("Private beta invitation", code);
  await fill("Password", pw);
  await click("Create account");
  await click("Done");
  await click("Continue to journal");
  await p.getByRole("heading", { name: "Dashboard", exact: true }).waitFor();
  assert.equal(await p.locator(".railnav button").count(), 14);
  assert.equal(await p.getByRole("button", { name: /Replay & test/i }).count(), 0);
  await snap("home");
  console.log("Empty profile registered");
  const profile = p.locator(".profile-link");
  await profile.click();
  const deletions = p.locator(".remove-journal");
  assert.equal(await deletions.count(), 0);
  await click("Privacy & security");
  assert.equal(await p.getByText(/Delete journal/).count(), 0);
  await click("Profile");
  const picker = p.locator('.photo-editor input[type="file"]');
  await picker.setInputFiles({ name: "bad.jpg", mimeType: "image/jpeg", buffer: Buffer.from("bad") });
  await p.getByText("This image could not be read.").waitFor();
  await picker.setInputFiles(join(cwd, "public/TCC.png"));
  await click("Save photo");
  await p.waitForFunction(() => document.querySelector(".profile-link img")?.naturalWidth === 192);
  await p.reload();
  await p.waitForFunction(() => document.querySelector(".profile-link img")?.naturalWidth === 192);
  await profile.click();
  await click("New journal");
  await fill("Journal name", "My Funded");
  await p.getByLabel("Account type", { exact: true }).selectOption("Funded");
  await click("Create journal");
  await p.locator(".switcher").filter({ hasText: "My Funded" }).click();
  await p.locator("dialog .accountrow").filter({ hasText: "Personal" }).click();
  await p.locator(".switcher").filter({ hasText: "Personal" }).waitFor();
  await profile.click();
  assert.equal(await deletions.count(), 2);
  await snap("accounts");
  await click("Delete journal My Funded");
  await fill("Confirm journal name", "Personal");
  assert(await p.locator(".confirm-remove").isDisabled());
  await click("Cancel");
  assert.equal(await deletions.count(), 2);
  await p.locator(".switcher").click();
  await p.locator("dialog").getByRole("button", { name: "Delete journal My Funded" }).click();
  await fill("Confirm journal name", "My Funded");
  await snap("confirm");
  await click("Delete journal");
  await p.getByText("Trading account deleted", { exact: true }).waitFor();
  assert.equal(await deletions.count(), 0);
  assert.match(await p.locator(".switcher").innerText(), /Personal/);
  await p.reload();
  await profile.click();
  assert.equal(await deletions.count(), 0);
  await p.setViewportSize({ width: 375, height: 812 });
  await snap("profile-mobile");
  assert(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await p.setViewportSize({ width: 1350, height: 850 });
  p.once("dialog", dialog => dialog.accept());
  await click("Remove photo");
  await p.locator(".profile-link img").waitFor({ state: "detached" });
  await click("Dashboard");
  console.log("Profile photo, persistence, removal, inactive journal deletion and final journal guard passed");
  two = await page();
  await two.fill("Username or email", name);
  await two.fill("Password", pw);
  await two.click("Sign in");
  await two.click("Continue to journal");
  await two.click("Trade log");
  await click("Add trade");
  for (const [k, v] of Object.entries({
    Symbol: "CLOUDQA",
    "Entry price": "100",
    "Exit price": "98",
    "Quantity (units)": "5",
    "Total fees": "1",
    "Initial stop": "97",
  }))
    await fill(k, v);
  await p.getByText("Risk, execution & psychology", { exact: true }).click();
  await fill("High during trade", "105");
  await fill("Low during trade", "96");
  await click("Save trade");
  await p.getByText("Trade saved", { exact: true }).waitFor();
  await two.p
    .locator("tbody tr")
    .filter({ hasText: "CLOUDQA" })
    .first()
    .waitFor({ timeout: 18000 });
  console.log("Independent browser received saved trade");
  assert.match(await two.p.locator("tbody").innerText(), /11\.00/);
  await two.p.reload();
  await two.click("Trade log");
  await two.p
    .locator("tbody tr")
    .filter({ hasText: "CLOUDQA" })
    .first()
    .waitFor();
  await click("Trade log");
  await p.locator("tbody tr").filter({ hasText: "CLOUDQA" }).first().click();
  await p.getByText("Share summary", { exact: true }).waitFor();
  await p.getByRole("heading", { name: "Exit review", exact: true }).waitFor();
  assert.match(await p.locator("dialog[open]").innerText(), /24\.00/);
  console.log("Trade details and recorded exit extremes passed");
  assert.equal(await p.getByText("Replay trade", { exact: true }).count(), 0);
  await p.keyboard.press("Escape");
  await click("Web access");
  await p.getByText("Other browser", { exact: true }).waitFor();
  await snap("access");
  await click("Sign out other devices");
  await two.p.reload();
  await two.p.getByText("Welcome back").waitFor();
  console.log("Device revocation verified");
  for (const name of [
    "Dashboard",
    "Calendar",
    "Reports",
    "Weekly reports",
    "20-Trade Review",
    "AI Coach",
    "Achievements",
    "Playbooks",
    "Notebook",
    "Risk & goals",
    "Spaces",
  ]) {
    await click(name);
    await p.getByRole("heading", { name, exact: true }).first().waitFor();
    if (name === "Achievements")
      await p.getByLabel("Celebrate new awards on this device").uncheck();
    if (name === "AI Coach") {
      await click("How much did I pay in fees?");
      await p.getByText("Calculated evidence").first().waitFor();
    }
  }
  assert.equal(await p.locator(".railnav").getByText("Settings").count(), 0);
  await p.locator(".profile-link").click();
  await p.getByRole("heading", { name: "Settings", exact: true }).waitFor();
  console.log("All views rendered and calculated coach replied");
  await click("Dashboard");
  // Combine multiple trades and include a gross gain turned into a loss by fees.
  for (const [day, exit, fees, symbol] of [
    ["03", "130", "2", "UP"],
    ["03", "92", "1", "OFFSET"],
    ["04", "101", "8", "COST"],
    ["05", "102", "2", "FLAT"],
  ]) {
    await click("Add trade");
    await fill("Symbol", symbol);
    await fill("Opened", "2025-02-" + day + "T10:00");
    await fill("Closed", "2025-02-" + day + "T11:00");
    await fill("Entry price", "100");
    await fill("Exit price", exit);
    await fill("Quantity (units)", "1");
    await fill("Total fees", fees);
    await click("Save trade");
    await p.locator("dialog[open]").waitFor({ state: "hidden" });
  }
  await p
    .getByText("Trade saved", { exact: true })
    .waitFor({ state: "hidden" });
  await click("Daily");
  const bars = p.locator(".chart .curve rect");
  await bars.nth(3).waitFor();
  for (const theme of ["light", "dark"]) {
    if (theme === "dark") await click("Switch to dark theme");
    await p.locator('html[data-theme="' + theme + '"]').waitFor();
    const results = await bars.evaluateAll((items) =>
      items.map((el) => [
        getComputedStyle(el).fill,
        el.getAttribute("aria-label").split(" · ")[1],
      ]),
    );
    const [profit, loss, flat] =
      theme === "light"
        ? ["rgb(0, 130, 97)", "rgb(204, 56, 87)", "rgb(118, 111, 120)"]
        : ["rgb(87, 217, 171)", "rgb(255, 130, 149)", "rgb(170, 165, 176)"];
    console.log(theme, results);
    assert.deepEqual(results, [
      [profit, "+$19.00"],
      [loss, "−$7.00"],
      [flat, "$0.00"],
      [loss, "−$11.00"],
    ]);
    if (process.env.EDGE_SHOTS)
      await p.locator(".panel.chart").screenshot({
        animations: "disabled",
        path: join(process.env.EDGE_SHOTS, "daily-" + theme + ".png"),
      });
  }
  await click("Cumulative");
  await p.locator(".chart .curve polyline").waitFor();
  assert.equal(await bars.count(), 0);
  await p.setViewportSize({ width: 390, height: 844 });
  await snap("mobile");
  await p.setViewportSize({ width: 360, height: 780 });
  assert(
    await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
  );
  assert.deepEqual(errors, []);
  console.log("PASS");
} catch (e) {
  if (two) console.log((await two.p.locator("body").innerText()).slice(-1100));
  if (one)
    console.log((await one.p.locator("body").innerText()).substring(0, 350));
  throw e;
} finally {
  await browser.close();
  child.kill();
  await once(child, "exit");
  rmSync(dir, { recursive: true, force: true });
}

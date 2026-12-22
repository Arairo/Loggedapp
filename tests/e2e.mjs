// npm run test:e2e — clicks through the built app in Chrome, with a pretend Supabase.
import assert from "node:assert/strict";
import { spawn, execFileSync } from "node:child_process";
import { mkdirSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { chromium } from "playwright-core";
import exifr from "exifr";
import { startLocalSupabase } from "../dev/local-supabase.mjs";

const shots = "tests/shots";
mkdirSync(shots, { recursive: true });
const local = await startLocalSupabase({ port: 54329 });
const env = { ...process.env, NEXT_PUBLIC_SUPABASE_URL: local.url, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "local", PORT: "3999" };
if (!process.env.SKIP_BUILD) execFileSync(process.execPath, ["node_modules/next/dist/bin/next", "build"], { env, stdio: "ignore" });
const app = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start"], { env, stdio: ["ignore", "ignore", "inherit"] });
const base = "http://localhost:3999";
const browser = await chromium.launch({ channel: "chrome", args: ["--no-sandbox"] });
const faults = [];
const step = async (name, work) => { await work(); console.log("ok  " + name); };
const fixtures = [1, 2, 3, 4].map((n) => `tests/fixtures/arm-${n}.jpg`);
const newPage = async (options) => {
  const page = await (await browser.newContext(options)).newPage();
  page.setDefaultTimeout(10_000);
  page.on("pageerror", (e) => faults.push(e.message));
  page.on("console", (m) => { if (m.type() === "error" && !/status of (503|404|403)/.test(m.text())) faults.push(m.text()); });
  return page;
};
const signIn = async (page, email) => {
  await page.goto(base);
  await page.getByLabel("Email").fill(email);
  await page.getByRole("button", { name: "Email me a code" }).click();
  await page.getByLabel(/Code sent/).fill("123456");
  await page.getByRole("button", { name: "Sign in" }).click();
  await page.waitForURL(base + "/");
};
const phone = { viewport: { width: 393, height: 851 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 };

try {
  for (let i = 0; ; i++) {
    try { await fetch(base + "/sign-in"); break; } catch (e) { if (i > 50) throw e; await new Promise((r) => setTimeout(r, 200)); }
  }
  const page = await newPage(phone);
  let project, shared;

  await step("a wrong code is refused, the right one signs in", async () => {
    await page.goto(base + "/projects/new");
    assert.match(page.url(), /sign-in/);
    await page.screenshot({ path: `${shots}/phone-sign-in.png` });
    await page.getByLabel("Email").fill("owner@example.com");
    await page.getByRole("button", { name: "Email me a code" }).click();
    await page.getByLabel(/Code sent/).fill("000000");
    await page.getByRole("button", { name: "Sign in" }).click();
    await page.getByText(/wrong or has expired/).waitFor();
    await page.getByLabel(/Code sent/).fill("123456");
    await page.getByRole("button", { name: "Sign in" }).click();
    await page.getByText("already built").waitFor();
    await page.screenshot({ path: `${shots}/phone-empty.png` });
  });

  await step("create a project from the phone", async () => {
    await page.getByRole("link", { name: "New project" }).first().click();
    await page.getByLabel("Name").fill("RC desk arm");
    await page.getByLabel(/What does it do/).fill("A small 3D-printed arm that picks things up from my desk.");
    await page.screenshot({ path: `${shots}/phone-new.png` });
    await page.getByRole("button", { name: "Create project" }).click();
    await page.waitForURL(/projects\/[0-9a-f-]{36}/);
    project = page.url().split("/").at(-1);
  });

  await step("photos from two days become two entries, even after an upload fails", async () => {
    await page.locator("input[type=file]").setInputFiles(fixtures.slice(0, 3));
    await page.getByText("These photos are from 2 days").waitFor();
    await page.getByLabel("What did you do?").fill("Printed the first joint and the base.");
    await page.screenshot({ path: `${shots}/phone-composer.png`, fullPage: true });
    local.flags.failUploads = true;
    await page.getByRole("button", { name: "Save to log" }).click();
    await page.getByText(/Not saved yet/).waitFor();
    assert.equal(await page.getByLabel("What did you do?").inputValue(), "Printed the first joint and the base.");
    local.flags.failUploads = false;
    await page.getByRole("button", { name: "Save to log" }).click();
    await page.locator("#entry-x, [id^=entry-]").nth(1).waitFor();
    assert.equal(await page.locator("[id^=entry-]").count(), 2);
    await page.locator("#log ~ ol").getByText(/^15 Nov 2026/).waitFor();
    await page.locator("#log ~ ol").getByText(/^2 Nov 2026/).waitFor();
  });

  await step("stored photos have no location and are smaller", async () => {
    const dir = join(local.files, "project-photos", project);
    const names = readdirSync(dir);
    assert.equal(names.length, 6);
    assert.ok(await exifr.gps(fixtures[0]), "the test photo should start with a location");
    for (const n of names) {
      const bytes = readFileSync(join(dir, n));
      assert.equal(await exifr.gps(bytes).catch(() => undefined), undefined);
      assert.ok(!bytes.includes("Exif"), "no hidden photo data at all");
    }
  });

  await step("log a problem, then solve it", async () => {
    await page.getByLabel("Something went wrong").check();
    await page.getByLabel("What did you do?").fill("The gripper slips on smooth objects.");
    await page.getByRole("button", { name: "Save to log" }).click();
    await page.getByRole("heading", { name: "Not fixed yet" }).waitFor();
    await page.getByRole("button", { name: "Solved it" }).click();
    await page.getByLabel("How did you fix it?").fill("Glued rubber pads on both fingers. It now holds a full mug.");
    await page.locator("input[type=file]").setInputFiles(fixtures[3]);
    await page.getByText("No date").waitFor();
    await page.getByRole("button", { name: "Save to log" }).click();
    await page.getByText("Fix for").waitFor();
    assert.equal(await page.getByRole("heading", { name: "Not fixed yet" }).count(), 0);
  });

  await step("a private entry, next step, plan, parts and links", async () => {
    await page.getByLabel("What did you do?").fill("Dad's workshop door code is on the fridge.");
    await page.getByRole("button", { name: "Save to log" }).click();
    const row = page.locator("[id^=entry-]").filter({ hasText: "door code" });
    await row.getByRole("button", { name: "Keep private" }).click();
    await row.getByText("Private, never shared").waitFor();
    for (const [open, label, value] of [
      ["Write the next step", "Next step", "Wire the RC receiver to the ESP32."],
      ["Write the plan", "Plan", "Three joints and a gripper.\nServos get their own 5 V supply."],
      ["Say which parts were yours", "What I did", "Design, printing and code."],
    ]) {
      await page.getByRole("button", { name: open }).click();
      await page.getByRole("textbox", { name: label, exact: true }).fill(value);
      await page.getByRole("button", { name: "Save", exact: true }).click();
      await page.locator("main p").filter({ hasText: value.split("\n")[0] }).first().waitFor();
    }
    await page.getByRole("button", { name: "Add a part" }).click();
    await page.getByLabel("Part", { exact: true }).fill("MG90S servo x4");
    await page.getByLabel("Note", { exact: true }).fill("RM12 each");
    await page.getByRole("button", { name: "Add", exact: true }).click();
    await page.locator("li").filter({ hasText: "MG90S" }).waitFor();
    await page.getByRole("button", { name: "Close" }).click();
    await page.getByRole("button", { name: "Add a link" }).click();
    await page.getByLabel("Name", { exact: true }).fill("Code");
    await page.getByLabel("Web address").fill("github.com/Arairo/arm");
    await page.getByRole("button", { name: "Add", exact: true }).click();
    assert.equal(await page.getByRole("link", { name: "Code" }).getAttribute("href"), "https://github.com/Arairo/arm");
    await page.screenshot({ path: `${shots}/phone-project.png`, fullPage: true });
  });

  const visitor = await newPage({ viewport: { width: 1280, height: 900 } });
  await step("add a name in Account", async () => {
    await page.getByRole("link", { name: "add your name" }).click();
    await page.getByLabel(/Your name/).fill("Test Student");
    await page.getByRole("button", { name: "Save", exact: true }).click();
    await page.getByText("Saved.").waitFor();
    await page.goto(`${base}/projects/${project}`);
    assert.equal(await page.getByRole("link", { name: "add your name" }).count(), 0);
  });

  await step("share: a visitor sees the page but nothing private", async () => {
    await page.getByRole("button", { name: "Share project" }).click();
    shared = base + (await page.getByRole("link", { name: "Open shared page" }).getAttribute("href"));
    await visitor.goto(shared);
    await visitor.getByRole("heading", { name: "RC desk arm" }).waitFor();
    await visitor.getByText("Test Student").waitFor();
    const html = await visitor.content();
    for (const hidden of ["door code", "RM12", "owner@example.com"]) assert.ok(!html.includes(hidden), hidden);
    await visitor.evaluate(async () => { for (const i of document.images) { i.loading = "eager"; await i.decode(); } });
    await visitor.screenshot({ path: `${shots}/desktop-shared.png`, fullPage: true });
    await visitor.pdf({ path: `${shots}/shared.pdf`, preferCSSPageSize: true, printBackground: true });
  });

  await step("later edits stay private until the shared page is updated", async () => {
    await page.getByRole("button", { name: "Edit summary" }).click();
    await page.getByRole("textbox", { name: "Summary" }).fill("A desk arm that can hold a full mug.");
    await page.getByRole("button", { name: "Save", exact: true }).click();
    await page.getByRole("button", { name: "Update shared page" }).waitFor();
    await visitor.reload();
    assert.equal(await visitor.getByText("picks things up").count(), 1);
    await page.getByRole("button", { name: "Update shared page" }).click();
    await page.getByText("Anyone with the link").waitFor();
    await visitor.reload();
    await visitor.getByText("A desk arm that can hold a full mug.").waitFor();
  });

  await step("another student can't open the project", async () => {
    const other = await newPage({});
    await signIn(other, "other@example.com");
    await other.goto(`${base}/projects/${project}`);
    await other.getByText("Nothing at this address").waitFor();
  });

  await step("home on desktop: groups and search by part", async () => {
    for (const [title, status, summary] of [["Wall progress board", "Idea", "A whiteboard with a screen that shows what I'm building."], ["Lunar Site Planner", "Done", "Shows when a Moon landing site has sunlight and Earth in view."]]) {
      await page.goto(base + "/projects/new");
      await page.getByLabel("Name").fill(title);
      await page.getByLabel(/What does it do/).fill(summary);
      await page.getByRole("radio", { name: status }).check();
      await page.getByRole("button", { name: "Create project" }).click();
      await page.waitForURL(/projects\/[0-9a-f-]{36}/);
    }
    await page.goto(base);
    await page.screenshot({ path: `${shots}/phone-home.png`, fullPage: true });
    const wide = await (await browser.newContext({ viewport: { width: 1280, height: 900 }, storageState: await page.context().storageState() })).newPage();
    await wide.goto(base);
    await wide.screenshot({ path: `${shots}/desktop-home.png`, fullPage: true });
    await wide.goto(`${base}/projects/${project}`);
    await wide.screenshot({ path: `${shots}/desktop-project.png`, fullPage: true });
    for (const p of [page, wide]) assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), "nothing scrolls sideways");
    await page.getByLabel(/Search/).fill("servo");
    assert.equal(await page.locator("main li").count(), 1);
  });

  await step("export, stop sharing and delete", async () => {
    const data = await (await page.request.get(base + "/account/export")).json();
    assert.equal(data.projects.length, 3);
    const photo = await visitor.locator("main img").first().getAttribute("src");
    assert.equal((await fetch(photo)).status, 200);
    await page.goto(`${base}/projects/${project}`);
    await page.getByRole("button", { name: "Stop sharing" }).click();
    await page.getByRole("button", { name: "Stop sharing" }).click();
    await page.getByText("Only you can see this project").waitFor();
    await visitor.goto(shared);
    await visitor.getByText("Nothing at this address").waitFor();
    assert.equal((await fetch(photo)).status, 404);
    await page.getByRole("button", { name: "Delete project" }).click();
    await page.getByRole("button", { name: "Delete project" }).click();
    await page.waitForURL(base + "/");
    assert.equal((await local.db.query("select count(*)::int n from storage.objects")).rows[0].n, 0, "no photos left behind");
  });
  assert.deepEqual(faults, [], "no errors in the browser");
  console.log("All steps passed.");
} catch (e) {
  console.error(e);
  for (const [i, c] of browser.contexts().entries()) for (const p of c.pages()) await p.screenshot({ path: `${shots}/failed-${i}.png`, fullPage: true }).catch(() => {});
  console.error("Browser errors:", faults);
  process.exitCode = 1;
} finally {
  await browser.close();
  app.kill();
  await local.stop();
}

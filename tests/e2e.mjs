// npm run test:e2e — clicks through the built app in Chrome, with a pretend Supabase.
import assert from "node:assert/strict";
import { spawn, execFileSync } from "node:child_process";
import { mkdirSync, readFileSync, readdirSync, rmSync } from "node:fs";
import { join } from "node:path";
import { chromium } from "playwright-core";
import exifr from "exifr";
import { strFromU8, unzipSync } from "fflate";
import { startLocalSupabase } from "../dev/local-supabase.mjs";

const shots = "tests/shots";
mkdirSync(shots, { recursive: true });
const local = await startLocalSupabase({ port: 54329 });
const env = { ...process.env, NEXT_PUBLIC_SUPABASE_URL: local.url, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "local", PORT: "3999" };
if (!process.env.SKIP_BUILD) execFileSync(process.execPath, ["node_modules/next/dist/bin/next", "build"], { env, stdio: "ignore" });
rmSync(".next/cache/fetch-cache", { recursive: true, force: true }); // an answer saved by an earlier run, such as "Google is off"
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
  page.on("console", (m) => { if (m.type() === "error" && !/status of (503|404|403|400)|ERR_INTERNET_DISCONNECTED|ERR_FAILED/.test(m.text())) faults.push(m.text()); });
  return page;
};
const signIn = async (page, email) => {
  await page.goto(base);
  await page.getByRole("link", { name: "Sign in" }).click();
  await page.getByRole("button", { name: "Continue with email" }).click();
  await page.getByLabel("Your email").fill(email);
  await page.getByRole("button", { name: "Send me a sign-in email" }).click();
  await page.getByLabel("Code from the email").fill("123456");
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await page.waitForURL(base + "/welcome");
  await page.getByRole("button", { name: "Save and start" }).click();
  await page.waitForURL(base + "/");
};
/** Types the sentence the sheet asks for, after checking a wrong one does nothing. */
const confirmDelete = async (page, button) => {
  const sheet = page.getByRole("dialog").last(), press = sheet.getByRole("button", { name: button });
  const words = await sheet.locator("label b").innerText(), box = sheet.getByRole("textbox");
  await box.fill("yes");
  assert.ok(await press.isDisabled(), "a wrong sentence doesn't delete");
  await box.fill(` ${words.toUpperCase()}. `); // capitals, spaces and a full stop don't matter
  await press.click();
};
const phone = { viewport: { width: 393, height: 851 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 };

try {
  for (let i = 0; ; i++) {
    try { await fetch(base + "/sign-in"); break; } catch (e) { if (i > 50) throw e; await new Promise((r) => setTimeout(r, 200)); }
  }
  const page = await newPage(phone);
  let project, shared;

  const shot = (name, full = true) => page.screenshot({ path: `${shots}/${name}.png`, fullPage: full });
  const go = (path) => page.goto(base + path);
  const newProject = async (title, stage) => {
    await go("/projects/new");
    await page.getByLabel("What are you building?").fill(title);
    await page.getByRole("radio", { name: stage }).check();
    await page.getByRole("button", { name: "Create project" }).click();
  };
  const save = () => page.getByRole("button", { name: "Save", exact: true }).click();
  const entries = page.locator("[id^=entry-]");

  await step("the front page opens without signing in, and goes nowhere else", async () => {
    const answer = await fetch(base, { redirect: "manual" });
    assert.equal(answer.status, 200, "no redirect to sign-in");
    const words = await answer.text();
    assert.match(words, /href="\/privacy"/);
    assert.match(words, /What Logged asks for/);
    assert.match(words.split("</head>")[0], /<meta name="google-site-verification" content="ucAhYW1rZiQo0EbxMgCki1i8SlvnOJWP_2WxRKZ7vD8"/);
    const wide = await newPage({ viewport: { width: 1280, height: 900 } });
    for (const [p, size] of [[page, "phone"], [wide, "laptop"]]) for (const scheme of ["light", "dark"]) {
      await p.emulateMedia({ colorScheme: scheme });
      await p.goto(base);
      await p.waitForTimeout(1000);
      await p.screenshot({ path: `${shots}/00-front-${size}-${scheme}.png`, fullPage: true });
      assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `front page scrolls sideways on ${size}`);
    }
    await page.emulateMedia({ colorScheme: "light" });
    await wide.context().close();
  });

  await step("a wrong code is refused, the right one signs in", async () => {
    await go("/guide");
    await page.getByText("Know where you left off").click();
    await page.getByText(/Logged asks what.s next/).waitFor();
    await shot("23-guide");
    await go("/projects/new");
    assert.match(page.url(), /sign-in/);
    await page.waitForTimeout(1000);
    await shot("01-sign-in");
    await page.getByRole("button", { name: "Continue with email" }).click();
    await shot("01-sign-in-email");
    await page.getByLabel("Your email").fill("owner@example.com");
    await page.getByRole("button", { name: "Send me a sign-in email" }).click();
    assert.equal(await page.getByLabel("Code from the email").inputValue(), "", "the code box starts empty");
    await shot("01-sign-in-code");
    await page.getByLabel("Code from the email").fill("000000");
    await page.getByRole("button", { name: "Sign in", exact: true }).click();
    await page.getByText(/wrong or has expired/).waitFor();
    await page.getByLabel("Code from the email").fill("123456");
    await page.getByRole("button", { name: "Sign in", exact: true }).click();
    await page.getByRole("heading", { name: "Set up your account" }).waitFor();
    await shot("02-setup");
    await page.getByRole("button", { name: "Save and start" }).click();
    await page.waitForURL(base + "/projects/new"); // where they were heading before signing in
  });

  await step("the app opens on home, with a short opening and an intro you can skip", async () => {
    // Opening the app again starts a new session.
    await page.evaluate(() => sessionStorage.clear());
    await page.goto(base, { waitUntil: "commit" });
    await page.locator(".opening").waitFor();
    await page.waitForTimeout(350);
    await shot("60-opening", false);
    const intro = page.getByRole("dialog", { name: "A quick look at Logged" });
    await intro.waitFor();
    assert.ok(!(await page.locator(".opening").isVisible()), "the opening has gone");
    await page.waitForTimeout(300);
    await shot("61-intro-1", false);
    await intro.getByRole("button", { name: "Next" }).click();
    await page.waitForTimeout(300);
    await shot("61-intro-2", false);
    await intro.getByRole("button", { name: "Next" }).click();
    await page.waitForTimeout(300);
    await shot("61-intro-3", false);
    await intro.getByRole("button", { name: "Look around first" }).click();
    await page.getByRole("heading", { name: "Your projects" }).waitFor();
    await page.getByRole("navigation", { name: "Go to" }).getByRole("link", { name: "Projects" }).waitFor();
    await shot("02-first-time");
    await page.emulateMedia({ colorScheme: "dark" });
    await shot("02-first-time-dark");
    await page.emulateMedia({ colorScheme: "light" });
    await page.reload();
    await page.getByRole("heading", { name: "Your projects" }).waitFor();
    await page.waitForTimeout(500);
    assert.equal(await page.getByRole("dialog").count(), 0, "the intro shows once");
    assert.ok(!(await page.locator(".opening").isVisible()), "the opening plays once each time the app is opened");
  });

  await step("start a project from the empty home page", async () => {
    await page.getByRole("link", { name: /Start your first project/ }).click();
    await page.getByLabel("What are you building?").fill("RC desk arm");
    await shot("03-new-project");
    await page.getByRole("button", { name: "Create project" }).click();
    await page.waitForURL(/projects\/[0-9a-f-]{36}/);
    project = page.url().split("/").at(-1);
    await page.getByText("Your first photo goes here").waitFor();
    await shot("04-just-started");
    await page.getByLabel("What will you do first?").fill("Print the base");
    await page.getByRole("button", { name: "Save next step" }).click();
    await page.getByRole("button", { name: "Done: Print the base" }).waitFor();
    // The first steps tick themselves off. Two are done, and the one still missing comes next.
    await go("/");
    const first = page.getByRole("region", { name: "First steps" });
    await first.getByText("2 of 4").waitFor();
    await shot("24-first-steps");
    assert.match(await first.getByRole("link", { name: "Add to log" }).getAttribute("href"), new RegExp(project));
    await go(`/projects/${project}`);
  });

  await step("photos from two days become two entries, even after an upload fails", async () => {
    await page.getByRole("navigation", { name: "Go to" }).getByRole("link", { name: "Add to log" }).click();
    await page.getByLabel("What happened?").waitFor();
    assert.ok(await page.getByRole("button", { name: "Save", exact: true }).isDisabled(), "nothing to save yet");
    await shot("14-add");
    await page.getByLabel("Choose photos").setInputFiles(fixtures.slice(0, 3));
    await page.getByText("These photos are from 2 days").waitFor();
    await page.getByLabel("What happened?").fill("Printed the first joint and the base.");
    await shot("15-add-filled");
    local.flags.failUploads = true;
    await save();
    await page.getByText(/Not saved yet/).waitFor();
    assert.equal(await page.getByLabel("What happened?").inputValue(), "Printed the first joint and the base.");
    local.flags.failUploads = false;
    // The photos arrive but every answer gets lost, as on bad Wi-Fi.
    local.flags.loseReplies = true;
    await save();
    await page.getByText(/Not saved yet/).waitFor();
    local.flags.loseReplies = false;
    await save();
    await page.getByRole("dialog", { name: "Saved" }).waitFor();
    await shot("16-saved", false);
    await page.getByRole("button", { name: "Print the base" }).last().click();
    await page.getByLabel(/What.s next/).fill("Wire the RC receiver to the ESP32");
    await shot("16-whats-next", false);
    await page.getByRole("button", { name: "Save next step" }).click();
    await page.getByRole("button", { name: "Done: Wire the RC receiver to the ESP32" }).waitFor();
    assert.equal(await entries.count(), 2);
    await entries.getByText(/15 November/).waitFor();
    await entries.getByText(/2 November/).waitFor();
    assert.equal((await local.db.query("select name from steps where done")).rows[0].name, "Print the base");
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

  await step("your photos are kept by the phone, and refused to anyone else", async () => {
    const src = await page.locator("main img").first().getAttribute("src");
    assert.match(src, /^\/photo\//);
    const mine = await page.request.get(base + src);
    assert.equal(mine.status(), 200);
    assert.match(mine.headers()["cache-control"], /private.*immutable/);
    assert.equal((await fetch(base + src)).status, 404, "signed out");
  });

  await step("log a problem, then solve it, then undo a mistake", async () => {
    await page.getByRole("navigation", { name: "Go to" }).getByRole("link", { name: "Add to log" }).click();
    await page.getByRole("button", { name: "Something went wrong" }).click();
    await page.getByLabel("What went wrong?").fill("The gripper slips on smooth objects.");
    await save();
    await page.getByRole("button", { name: "Not yet, keep it next" }).click();
    await page.getByRole("link", { name: "I fixed it" }).click();
    await page.getByText("Went wrong:").waitFor();
    await page.getByLabel("What did you do?").fill("Glued rubber pads on both fingers. It now holds a full mug.");
    await page.getByLabel("Choose photos").setInputFiles(fixtures[3]);
    await page.getByRole("button", { name: "Remove photo" }).waitFor();
    await save();
    await page.getByRole("button", { name: "Not yet, keep it next" }).click();
    await page.getByText("For: The gripper slips").waitFor();
    assert.equal(await page.getByRole("link", { name: "I fixed it" }).count(), 0);
    assert.equal((await local.db.query("select count(*)::int n from entries e join entries p on p.id = e.solves_id where e.happened_on < p.happened_on")).rows[0].n, 0, "a photo with no date never puts the fix before the problem");
    const before = await entries.count();
    await page.getByRole("navigation", { name: "Go to" }).getByRole("link", { name: "Add to log" }).click();
    await page.getByLabel("What happened?").fill("Wrong project, oops.");
    await save();
    await page.getByRole("button", { name: "Undo this entry" }).click();
    await page.getByText("Take this entry out again?").waitFor();
    await page.getByRole("button", { name: "Undo this entry" }).click();
    await page.getByRole("dialog").waitFor({ state: "detached" });
    assert.equal(await entries.count(), before);
  });

  await step("write down a choice and why, without losing any of it", async () => {
    const add = () => page.getByRole("navigation", { name: "Go to" }).getByRole("link", { name: "Add to log" }).click();
    await add();
    await page.getByRole("button", { name: "I made a choice" }).click();
    assert.ok(await page.getByRole("button", { name: "Save", exact: true }).isDisabled());
    await page.getByLabel("What did you choose?").fill("PETG for the arm");
    await page.getByLabel("Why?").fill("PLA went soft next to the motor.");
    await page.getByLabel("What else did you think about?").fill("Aluminium, but I can't cut it at home.");
    await shot("51-choice", false);
    await page.goBack(); // by accident
    await page.getByRole("heading", { name: "RC desk arm" }).waitFor();
    await add();
    await page.waitForFunction(() => [...document.querySelectorAll("textarea")].map((t) => t.value).includes("PLA went soft next to the motor."));
    // Not a choice after all: the reasons move into the note.
    await page.getByRole("button", { name: "I made a choice" }).click();
    assert.equal(await page.getByLabel("What happened?").inputValue(), "PETG for the arm\nPLA went soft next to the motor.\nAluminium, but I can't cut it at home.");
    await page.getByLabel("What happened?").fill("PETG for the arm");
    await page.getByRole("button", { name: "I made a choice" }).click();
    await page.getByLabel("Why?").fill("PLA went soft next to the motor.");
    await page.getByLabel("What else did you think about?").fill("Aluminium.");
    await save();
    await page.getByRole("button", { name: "Not yet, keep it next" }).click();
    const row = page.locator("li[id^=entry-]", { hasText: "Made a choice" });
    await row.getByText("Why: PLA went soft").waitFor();
    await row.getByRole("button", { name: /Change entry/ }).click();
    await page.getByRole("button", { name: /^Words and date/ }).click();
    await page.getByLabel("What else did you think about?").fill("Aluminium, but I can't cut it at home.");
    await save();
    await page.getByRole("dialog").waitFor({ state: "detached" });
    await row.getByText("Also thought about: Aluminium, but I can't cut it at home.").waitFor();
    await add();
    await page.waitForTimeout(300);
    assert.equal(await page.getByLabel("What happened?").inputValue(), "", "nothing left over from the last one");
    await go(`/projects/${project}`);
  });

  await step("log something from an older day, and catch up on several at once", async () => {
    const q = async (sql) => (await local.db.query(sql, [project])).rows;
    const day = (n) => { const d = new Date(); d.setDate(d.getDate() - n); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
    const start = (await q("select count(*)::int n from entries where project_id = $1"))[0].n;
    // One older day. The date is in sight before anything is typed.
    await go(`/add?project=${project}`);
    await page.getByRole("button", { name: "Today", pressed: true }).waitFor();
    await page.getByRole("button", { name: "Yesterday" }).click();
    await page.getByLabel("Date", { exact: true }).fill(day(9));
    await page.getByLabel("What happened?").fill("Bought the motors.");
    await shot("62-older-day");
    await save();
    await page.getByRole("dialog", { name: "Saved" }).waitFor();
    assert.equal(await page.getByText("Did you finish this one?").count(), 0, "it doesn't ask what's next about an old day");
    await page.waitForTimeout(600);
    await shot("63-older-saved", false);
    assert.equal((await q("select happened_on::text d from entries where project_id = $1 and body = 'Bought the motors.'"))[0].d, day(9));
    // Several at once: photos fall into days, WhatsApp names give a date, and a day can have no photos.
    await page.getByRole("button", { name: "Add past days" }).click();
    await page.waitForURL(/\/add\/past/);
    await page.getByRole("button", { name: "Add a day without photos" }).waitFor();
    await shot("64-past-empty");
    const chat = { name: `IMG-${day(20).replaceAll("-", "")}-WA0003.jpg`, mimeType: "image/jpeg", buffer: readFileSync(fixtures[3]) };
    await page.getByLabel("Choose photos").setInputFiles(chat);
    await page.getByText("Worked out from the file").waitFor();
    await page.getByLabel("Choose more photos").setInputFiles(fixtures.slice(0, 3));
    await page.locator("main ol > li").nth(2).waitFor();
    await page.getByRole("button", { name: "Add a day without photos" }).click();
    const cards = page.locator("main ol > li");
    assert.equal(await cards.count(), 4);
    await cards.nth(0).getByRole("textbox", { name: /What happened/ }).fill("First joint printed.");
    await cards.nth(3).getByRole("textbox", { name: /What happened/ }).fill("Sketched the gripper at home.");
    await page.getByRole("button", { name: "Save 4 days" }).click();
    await page.getByText("Pick the date first.").waitFor(); // never guesses a day for you
    await shot("65-past-days");
    // Leaving by accident keeps it all.
    await page.goBack();
    await page.getByRole("heading", { name: "RC desk arm" }).waitFor();
    await page.goForward();
    await cards.nth(3).waitFor();
    await cards.nth(3).getByLabel("Pick the date").fill(day(30));
    // The signal drops half way. What was saved isn't saved twice.
    let calls = 0;
    await page.route(/\/add\/past/, (r) => r.request().method() === "POST" && ++calls === 3 ? r.abort() : r.continue());
    await page.getByRole("button", { name: "Save 4 days" }).click();
    await page.getByText(/Not all saved yet/).waitFor();
    assert.equal(await cards.count(), 2);
    await page.unroute(/\/add\/past/);
    await page.getByRole("button", { name: "Save 2 days" }).click();
    await page.getByRole("dialog", { name: "Saved 4 entries" }).waitFor();
    await page.waitForTimeout(600);
    await shot("66-past-saved", false);
    assert.equal((await q("select count(*)::int n from entries where project_id = $1"))[0].n, start + 5);
    assert.equal((await q("select happened_on::text d from entries where project_id = $1 and body like 'Sketched the gripper%'"))[0].d, day(30));
    await page.getByRole("button", { name: "Undo these 4 entries" }).click();
    await page.getByText("Take these entries out again?").waitFor();
    await page.waitForTimeout(800);
    await page.getByRole("button", { name: "Undo these 4 entries" }).click();
    await page.getByRole("dialog").waitFor({ state: "detached" });
    assert.equal((await q("select count(*)::int n from entries where project_id = $1"))[0].n, start + 1);
    await local.db.query("delete from entries where project_id = $1 and body = 'Bought the motors.'", [project]);
    // Words survive closing the app. Photos picked on the ordinary page move across with the note.
    await go(`/add?project=${project}`);
    await page.getByLabel("Choose photos").setInputFiles(fixtures.slice(0, 3));
    await page.getByLabel("What happened?").fill("Two days of printing.");
    await page.getByRole("button", { name: "Write something for each day" }).click();
    await cards.nth(1).waitFor();
    assert.equal(await cards.nth(0).getByRole("textbox", { name: /What happened/ }).inputValue(), "Two days of printing.");
    await page.reload();
    await cards.nth(0).waitFor();
    assert.equal(await cards.nth(0).getByRole("textbox", { name: /What happened/ }).inputValue(), "Two days of printing.");
    await cards.nth(0).getByRole("button", { name: "Leave this day out" }).click();
    await page.waitForTimeout(800);
    await cards.nth(0).getByRole("button", { name: "Leave this day out" }).click();
    await cards.nth(0).waitFor({ state: "detached" });
    await go(`/projects/${project}`);
  });

  await step("change the cover, and add, replace and remove photos", async () => {
    await go(`/projects/${project}`);
    const q = async (sql) => (await local.db.query(sql, [project])).rows;
    const stored = () => readdirSync(join(local.files, "project-photos", project)).length;
    const coverNow = async () => (await q("select cover_media_id c from projects where id = $1"))[0].c;
    const before = { files: stored(), photos: (await q("select id from media where project_id = $1")).length, cover: await coverNow() };
    await shot("40-project");
    await page.getByRole("button", { name: "Change cover" }).click();
    await shot("41-cover", false);
    await page.getByRole("button", { name: /Use photo \d as the cover/, pressed: false }).last().click();
    await page.getByRole("dialog").waitFor({ state: "detached" });
    const chosen = await coverNow();
    assert.notEqual(chosen, before.cover);
    // Replace that same photo: it stays the cover, in the same place, and the old files are gone.
    const sheetOf = async (id) => {
      const entry = (await q(`select entry_id e from media where project_id = $1 and id = '${id}'`))[0].e;
      await page.locator(`#entry-${entry}`).getByRole("button", { name: /Change entry/ }).click();
      await page.getByRole("dialog", { name: "Change entry" }).getByRole("button", { name: /^Photos/ }).click();
      return page.getByRole("dialog", { name: "Photos and videos" });
    };
    let sheet = await sheetOf(chosen);
    await shot("42-entry-photos", false);
    const row = sheet.getByRole("listitem").filter({ hasText: "Cover photo" });
    await row.getByLabel(/Replace/).setInputFiles(fixtures[2]);
    await page.waitForFunction(() => !document.body.innerText.match(/Getting it ready|Saving/));
    for (let i = 0; i < 50 && (await coverNow()) === chosen; i++) await page.waitForTimeout(100);
    const swapped = await coverNow();
    assert.ok(swapped && swapped !== chosen, "the new photo took over as the cover");
    await page.waitForTimeout(400);
    assert.equal(stored(), before.files, "the old photo's files are gone");
    // Add one more, then remove the cover. Another photo takes over.
    await sheet.getByLabel("Add photos").setInputFiles(fixtures[3]);
    await page.waitForFunction((n) => document.querySelectorAll("dialog li").length > n, await sheet.getByRole("listitem").count()).catch(() => {});
    assert.equal(stored(), before.files + 2);
    await sheet.getByText("Saved", { exact: true }).first().waitFor();
    await shot("42-entry-photos-saved", false);
    await row.getByRole("button", { name: "Remove" }).click();
    await row.getByRole("button", { name: "Remove" }).click();
    for (let i = 0; i < 50 && stored() !== before.files; i++) await page.waitForTimeout(100);
    assert.equal(stored(), before.files);
    const after = await coverNow();
    assert.ok(after && after !== swapped, "a cover is never lost while there are photos");
    await sheet.getByRole("button", { name: "Done" }).click();
    // A brand new cover also lands in the log.
    const count = await entries.count();
    await page.getByRole("button", { name: "Change cover" }).click();
    await page.getByLabel("Add a new photo").setInputFiles(fixtures[3]);
    await page.getByRole("dialog").waitFor({ state: "detached" });
    await page.waitForFunction((n) => document.querySelectorAll("[id^=entry-]").length === n, count + 1);
    // The big middle spot is the way home, wherever you are.
    await page.getByRole("navigation", { name: "Go to" }).getByRole("link", { name: "Projects" }).click();
    await page.waitForURL(base + "/");
    await shot("43-home", false);
    await go(`/projects/${project}`);
  });

  await step("a long phone video is made small and loses its hidden location, then plays", async () => {
    const dir = join(local.files, "project-photos", project);
    const clip = "tests/fixtures/clip.mp4";
    assert.ok(readFileSync(clip).includes("+03.1390"), "the test video should start with a location");
    // Before 0005_videos.sql has been run, videos aren't offered and nothing breaks.
    await local.db.exec("alter table public.media rename column seconds to later");
    await go(`/add?project=${project}`);
    await page.getByLabel("Take a photo").waitFor({ state: "attached" });
    assert.equal(await page.getByLabel("Take a video").count(), 0);
    await go(`/projects/${project}`);
    await entries.first().waitFor();
    await local.db.exec("alter table public.media rename column later to seconds");
    await go(`/add?project=${project}`);
    await page.getByLabel("Take a video").waitFor({ state: "attached" });
    await shot("44-add-video");
    await page.getByLabel(/Choose photos/).setInputFiles(clip);
    await page.getByRole("button", { name: "Remove video" }).waitFor({ timeout: 120000 });
    await page.getByText("Videos keep the first 30 seconds").waitFor();
    await shot("45-video-picked");
    await page.getByLabel("What happened?").fill("First full test on the desk.");
    await save();
    await page.getByRole("dialog", { name: "Saved" }).waitFor({ timeout: 30000 });
    await page.getByRole("button", { name: "Not yet, keep it next" }).click();
    const name = readdirSync(dir).find((n) => n.endsWith(".mp4"));
    const bytes = readFileSync(join(dir, name));
    assert.ok(!bytes.includes("+03.1390") && !bytes.includes("\u00a9xyz", 0, "latin1"), "no hidden location");
    assert.ok(bytes.length < 9e6, `${bytes.length} bytes`);
    const video = page.locator("main ol video");
    assert.equal(await video.getAttribute("preload"), "none");
    const played = await video.evaluate(async (v) => { v.muted = true; await v.play(); await new Promise((r) => setTimeout(r, 500)); v.pause(); return { t: v.currentTime, d: v.duration, w: v.videoWidth, h: v.videoHeight }; });
    assert.ok(played.t > 0 && Math.abs(played.d - 30) < 0.3, JSON.stringify(played));
    assert.deepEqual([played.w, played.h], [720, 960], "upright, and 720 across");
    assert.equal((await fetch(`${base}/photo/${project}/${name}`, { redirect: "manual" })).status, 404, "signed out");
    await video.scrollIntoViewIfNeeded();
    await shot("46-video-in-log", false);
  });

  await step("an Only me entry, the plan, parts, leftovers and links", async () => {
    await page.getByRole("navigation", { name: "Go to" }).getByRole("link", { name: "Add to log" }).click();
    await page.getByLabel("What happened?").fill("Dad's workshop door code is on the fridge.");
    await page.getByRole("button", { name: "Only me" }).click();
    await save();
    await page.getByRole("button", { name: "Not yet, keep it next" }).click();
    await entries.filter({ hasText: "door code" }).getByText("Only me").waitFor();
    await page.getByRole("dialog").waitFor({ state: "detached" });
    await shot("09-project");

    await page.getByRole("link", { name: "Plan", exact: true }).click();
    await page.getByRole("button", { name: "Write it What it should do" }).click();
    await page.getByRole("textbox", { name: "What it should do" }).fill("Pick small things up from my desk by remote control.");
    await save();
    await page.locator("main p").filter({ hasText: "Pick small things" }).waitFor();
    for (const name of ["Test it with a full mug", "Paint it orange"]) {
      await page.getByLabel("Add a step").fill(name);
      await page.getByRole("button", { name: "Add", exact: true }).click();
      await page.getByRole("checkbox", { name }).waitFor();
    }
    await page.getByRole("checkbox", { name: "Paint it orange" }).click();
    await page.getByText("2 of 4 built").waitFor();
    await page.waitForTimeout(400);
    await shot("11-plan");

    await page.getByRole("link", { name: "Parts and links" }).click();
    await page.getByRole("button", { name: "Add a part" }).click();
    await page.getByLabel("Part", { exact: true }).fill("MG90S servo");
    await page.getByLabel("How many").fill("4");
    await page.getByLabel(/Shop, price or spec/).fill("RM12 each");
    await page.getByRole("button", { name: "Save part" }).click();
    await page.getByRole("button", { name: /MG90S servo/ }).waitFor();
    await page.getByRole("button", { name: "Add a part" }).click();
    await page.getByLabel("Part", { exact: true }).fill("Bigger battery");
    await page.getByText("Still to buy").click();
    await page.getByRole("button", { name: "Save part" }).click();
    await page.getByRole("button", { name: /Bigger battery.*Still to buy/ }).waitFor();
    await page.getByRole("button", { name: "Add where the leftovers are" }).click();
    await page.getByRole("textbox", { name: "Where the leftovers are" }).fill("Blue box, second shelf");
    await page.getByLabel("Add a photo").setInputFiles(fixtures[3]);
    await page.getByRole("button", { name: "Remove photo" }).waitFor();
    await save();
    await page.getByRole("img", { name: "Where the leftovers are" }).waitFor();
    await page.getByRole("button", { name: "Add a link" }).click();
    await page.getByLabel("Name", { exact: true }).fill("Code");
    await page.getByLabel("Web address").fill("github.com/Arairo/arm");
    await page.getByRole("button", { name: "Save link" }).click();
    assert.equal(await page.getByRole("link", { name: "Code" }).getAttribute("href"), "https://github.com/Arairo/arm");
    await page.getByRole("dialog").waitFor({ state: "detached" });
    await shot("12-parts");

    await page.getByRole("button", { name: "Edit", exact: true }).click();
    await page.getByLabel(/What I did/).fill("Design, printing and code.");
    await page.waitForTimeout(300);
    await shot("44-edit", false);
    await save();
    await page.getByRole("dialog").waitFor({ state: "detached" });
    await page.getByRole("status").filter({ hasText: "Saved" }).first().waitFor({ state: "attached" });
    assert.equal(page.url(), `${base}/projects/${project}/parts`, "you stay where you were");
  });

  const visitor = await newPage({ viewport: { width: 1280, height: 900 } });
  await step("add a name, check the preview, then share it", async () => {
    await go("/account");
    await page.getByRole("button", { name: "Add name" }).click();
    await page.getByLabel("Your name").fill("Test Student");
    await page.getByLabel(/Course/).fill("Mechanical, UNITEN");
    await save();
    await page.getByText("Test Student").waitFor();
    await go(`/projects/${project}`);
    await page.getByRole("button", { name: "Share", exact: true }).click();
    await page.getByText("1 entry stays hidden").waitFor();
    await page.waitForTimeout(300);
    await shot("17-share", false);
    await page.getByRole("link", { name: "Look" }).click();
    await page.getByText("This is what people will see").waitFor();
    assert.equal(await page.getByText("door code").count(), 0);
    await page.goBack();
    await page.getByRole("button", { name: "Share", exact: true }).click();
    await page.getByRole("button", { name: "Make the link" }).click();
    shared = base + (await page.getByRole("link", { name: "Open", exact: true }).getAttribute("href"));
    await visitor.goto(shared);
    await visitor.getByRole("heading", { name: "RC desk arm" }).waitFor();
    await visitor.getByText("Test Student").waitFor();
    await visitor.getByRole("heading", { name: "Why it\u2019s built this way" }).waitFor();
    await visitor.getByText("Why: PLA went soft next to the motor.").first().waitFor();
    const html = await visitor.content();
    for (const hidden of ["door code", "RM12", "owner@example.com", "Blue box", "Paint it orange", "Bigger battery"]) assert.ok(!html.includes(hidden), hidden);
    await visitor.evaluate(async () => { for (const i of document.images) { i.loading = "eager"; await i.decode(); } });
    await visitor.screenshot({ path: `${shots}/18-shared-laptop.png`, fullPage: true });
    await visitor.pdf({ path: `${shots}/shared.pdf`, preferCSSPageSize: true, printBackground: true });
    await visitor.setViewportSize({ width: 393, height: 851 });
    await visitor.screenshot({ path: `${shots}/18-shared-phone.png`, fullPage: true });
  });

  await step("later edits stay private until the shared page is updated", async () => {
    await go(`/projects/${project}`);
    await page.getByRole("button", { name: "Edit", exact: true }).click();
    await page.getByLabel("What it should do").fill("A desk arm that can hold a full mug.");
    await save();
    await page.getByRole("dialog").waitFor({ state: "detached" });
    await visitor.reload();
    assert.equal(await visitor.getByText("Pick small things").count(), 1);
    await page.getByRole("button", { name: "Share", exact: true }).click();
    await page.getByRole("button", { name: "Update the shared page" }).click();
    await page.getByText("Later changes stay private").waitFor();
    await visitor.reload();
    await visitor.getByText("A desk arm that can hold a full mug.").waitFor();
  });

  await step("another student can't open the project or its photos", async () => {
    const other = await newPage({});
    await signIn(other, "other@example.com");
    for (const path of ["", "/plan", "/parts", "/preview"]) {
      await other.goto(`${base}/projects/${project}${path}`);
      await other.getByText("Nothing at this address").waitFor();
    }
    const photo = readdirSync(join(local.files, "project-photos", project))[0];
    assert.equal((await other.request.get(`${base}/photo/${project}/${photo}`)).status(), 404);
    await other.goto(`${base}/search?q=gripper`);
    await other.getByText("Nothing matches").waitFor();
  });

  await step("Google signs you in and carries on to the page you wanted", async () => {
    const fresh = await newPage({});
    await fresh.goto(`${base}/year/2026`);
    await fresh.getByRole("button", { name: "Continue with Google" }).click();
    await fresh.getByRole("button", { name: "Save and start" }).click();
    await fresh.waitForURL(`${base}/year/2026`);
    await fresh.goto(`${base}/auth/confirm?error=access_denied&error_code=signup_disabled`);
    await fresh.getByText(/New accounts aren.t open yet/).waitFor();
    await fresh.context().addCookies([{ name: "logged-next", value: "//evil.example", url: base }]);
    await fresh.goto(`${base}/auth/next`);
    assert.ok(fresh.url().startsWith(base + "/"), "never leaves Logged");
    await fresh.goto(`${base}/account`);
    await fresh.getByRole("button", { name: "Delete account" }).click();
    await confirmDelete(fresh, "Delete my account");
    await fresh.waitForURL(/sign-in/);
  });

  await step("a team: invite, join, write, hide, claim a step, clash, hand over, delete", async () => {
    const quick = await newPage({ viewport: { width: 1280, height: 900 } }), mate = await newPage(phone);
    // Owner makes a project with a hidden photo and an open one.
    await quick.goto(base + "/sign-in");
    await quick.getByRole("button", { name: "Continue with email" }).click();
    await quick.getByLabel("Your email").fill("lead@example.com");
    await quick.getByRole("button", { name: "Send me a sign-in email" }).click();
    await quick.getByLabel("Code from the email").fill("123456");
    await quick.getByRole("button", { name: "Sign in", exact: true }).click();
    await quick.getByLabel(/Your name/).fill("Aina");
    await quick.getByRole("button", { name: "Save and start" }).click();
    await quick.getByRole("button", { name: "Skip" }).waitFor();
    await quick.waitForTimeout(300);
    await quick.screenshot({ path: `${shots}/61-intro-laptop.png` });
    await quick.getByRole("button", { name: "Skip" }).click();
    await quick.screenshot({ path: `${shots}/02-first-time-laptop.png` });
    await quick.getByRole("link", { name: /Start your first project/ }).click();
    await quick.getByLabel("What are you building?").fill("Team rover");
    await quick.getByRole("button", { name: "Create project" }).click();
    await quick.waitForURL(/projects\/[0-9a-f-]{36}/);
    const id = quick.url().split("/").at(-1), at = `${base}/projects/${id}`;
    await quick.getByRole("link", { name: "Add past days" }).waitFor();
    await quick.waitForTimeout(400);
    await quick.screenshot({ path: `${shots}/67-new-project-laptop.png` });
    const log = async (p, words, { photo, onlyMe } = {}) => {
      await p.goto(`${base}/add?project=${id}`);
      await p.getByLabel("What happened?").fill(words);
      if (photo) { await p.getByLabel("Choose photos").setInputFiles(photo); await p.getByRole("button", { name: "Remove photo" }).waitFor(); }
      if (onlyMe) await p.getByRole("button", { name: "Only me" }).click();
      await p.getByRole("button", { name: "Save", exact: true }).click();
      await p.getByRole("dialog").waitFor();
      await p.goto(at);
    };
    await log(quick, "Frame is welded.", { photo: fixtures[0] });
    await log(quick, "Aina's private worry.", { photo: fixtures[3], onlyMe: true });
    assert.equal(await quick.getByText("You, ").count(), 0, "no names while you work alone");
    await quick.getByRole("button", { name: "Invite", exact: true }).click();
    await quick.getByRole("button", { name: "Send an invite link" }).click();
    const link = await quick.getByLabel("Invite link").inputValue();
    assert.match(link, /\/join\/[\w-]{43}$/);

    // A chat app's preview, or anyone signed out, learns nothing from the link.
    const peek = await (await fetch(link)).text();
    assert.ok(!peek.includes("Team rover") && !peek.includes("Aina"));

    await mate.goto(link);
    await mate.getByRole("heading", { name: /invited to a project/ }).waitFor();
    await mate.screenshot({ path: `${shots}/30-invited.png` });
    await mate.getByRole("button", { name: "Continue with email" }).click();
    await mate.getByLabel("Your email").fill("mate@example.com");
    await mate.getByRole("button", { name: "Send me a sign-in email" }).click();
    await mate.getByLabel("Code from the email").fill("123456");
    await mate.getByRole("button", { name: "Sign in", exact: true }).click();
    await mate.getByRole("button", { name: "Save and start" }).click(); // skips the name
    await mate.getByRole("heading", { name: "Join Team rover?" }).waitFor();
    await mate.getByLabel(/Your name/).fill("Ben");
    await mate.screenshot({ path: `${shots}/31-join.png`, fullPage: true });
    await mate.getByRole("button", { name: "Join", exact: true }).click();
    await mate.getByText("You\u2019re in.").waitFor();
    await mate.getByText("Frame is welded.").waitFor();
    assert.equal(await mate.getByText("private worry").count(), 0);
    for (const name of ["Share", "Edit"]) assert.equal(await mate.getByRole("button", { name, exact: true }).or(mate.getByRole("link", { name, exact: true })).count(), 0);

    // The hidden photo is refused by its exact address.
    const hidden = (await local.db.query("select m.path from media m join entries e on e.id = m.entry_id where e.is_private and e.project_id = $1", [id])).rows[0].path;
    assert.equal((await mate.request.get(`${base}/photo/${hidden}`)).status(), 404);
    assert.equal((await quick.request.get(`${base}/photo/${hidden}`)).status(), 200);
    await mate.goto(`${base}/search?q=worry`);
    await mate.getByText("Nothing matches").waitFor();

    await log(mate, "Motors fitted.", { photo: fixtures[1] });
    await quick.goto(at);
    await quick.locator("[id^=entry-]", { hasText: "Motors fitted." }).getByText("Ben, ").waitFor();
    await quick.locator("[id^=entry-]", { hasText: "Motors fitted." }).getByText("New", { exact: true }).waitFor();

    // Claim a step. The other person sees who has it.
    await mate.goto(`${at}/plan`);
    await mate.getByLabel("Add a step").fill("Wire the lights");
    await mate.getByRole("button", { name: "Add", exact: true }).click();
    await mate.getByRole("button", { name: /Wire the lights.*options/ }).click();
    await mate.getByRole("button", { name: "I'll do this" }).click();
    await mate.getByText("You're doing this").waitFor();
    await quick.goto(`${at}/plan`);
    await quick.getByText("Ben is doing this").waitFor();
    await quick.screenshot({ path: `${shots}/32-team-plan.png` });

    // Two people change the notes at once: the second is told, not overwritten.
    await quick.getByRole("button", { name: "Write it Notes" }).click();
    await mate.getByRole("button", { name: "Write it Notes" }).click();
    await mate.getByRole("textbox", { name: "Notes" }).fill("Ben's notes");
    await mate.getByRole("button", { name: "Save", exact: true }).click();
    await mate.locator("main p").filter({ hasText: "Ben's notes" }).waitFor();
    await quick.getByRole("textbox", { name: "Notes" }).fill("Aina's notes");
    await quick.getByRole("button", { name: "Save", exact: true }).click();
    await quick.getByText(/A teammate changed this/).waitFor();

    await quick.goto(base);
    await quick.getByText("With Ben").waitFor();
    await mate.goto(at);
    await mate.screenshot({ path: `${shots}/33-team-phone.png` });

    // The owner can't delete their account and take the team's work with them.
    await quick.goto(`${base}/account`);
    await quick.getByRole("button", { name: "Delete account" }).click();
    await confirmDelete(quick, "Delete my account");
    await quick.getByText(/Team rover has a team in it/).waitFor();
    assert.equal((await quick.request.get(`${base}/photo/${hidden}`)).status(), 200, "refusing leaves every photo alone");
    await quick.goto(at);
    await quick.getByRole("button", { name: "Team", exact: true }).click();
    await quick.getByRole("button", { name: "Change Ben" }).click();
    await quick.waitForTimeout(300);
    await quick.screenshot({ path: `${shots}/34-team-sheet.png` });
    await quick.getByRole("button", { name: "Make owner" }).click();
    await quick.getByRole("button", { name: "Make owner" }).click();
    await quick.getByRole("button", { name: "Leave this project" }).waitFor();
    // Now a member: Select offers their own project, and says why the team's can't go.
    await quick.goto(`${base}/projects/new`);
    await quick.getByLabel("What are you building?").fill("Side thing");
    await quick.getByRole("button", { name: "Create project" }).click();
    await quick.waitForURL(/projects\/[0-9a-f-]{36}/);
    await quick.goto(base);
    await quick.getByRole("button", { name: "Select", exact: true }).first().click();
    await quick.getByRole("button", { name: "Select Side thing" }).waitFor();
    await quick.getByText("Only its owner can delete this").waitFor();
    await quick.waitForTimeout(400);
    await quick.screenshot({ path: `${shots}/35-select-team.png` });
    await quick.goto(`${base}/account`);
    await quick.getByRole("button", { name: "Delete account" }).click();
    await quick.getByRole("radio", { name: /Leave it with the team/ }).waitFor();
    await confirmDelete(quick, "Delete my account");
    await quick.waitForURL(/sign-in/);
    await mate.goto(at);
    await mate.locator("[id^=entry-]", { hasText: "Frame is welded." }).getByText("Former teammate").waitFor();
    assert.equal(await mate.locator("[id^=entry-] img").first().evaluate(async (i) => { await i.decode(); return i.naturalWidth > 0; }), true);
    assert.equal((await local.db.query("select count(*)::int n from storage.objects where name like $1", [hidden.slice(0, -4) + "%"])).rows[0].n, 0, "their Only me photo is gone");
    await mate.goto(link);
    await mate.getByText("This invite doesn\u2019t work").waitFor(); // handing over stops old links
    await mate.goto(at);
    await mate.getByRole("button", { name: "Edit", exact: true }).click();
    await mate.getByRole("button", { name: "Delete project" }).click();
    await confirmDelete(mate, "Delete project");
    await mate.waitForURL(base + "/?deleted=1");
    await mate.getByRole("link", { name: "Recently deleted" }).waitFor(); // it was their only project
    await mate.goto(`${base}/account`);
    await mate.getByRole("button", { name: "Delete account" }).click();
    await confirmDelete(mate, "Delete my account");
    await mate.waitForURL(/sign-in/);
    await mate.getByRole("link", { name: "Privacy" }).click();
    await mate.getByRole("link", { name: "Baca dalam Bahasa Melayu" }).click();
    await mate.getByRole("heading", { name: "Privasi" }).waitFor();
  });

  await step("ideas, paused and finished projects", async () => {
    await newProject("Wall clock", "Just an idea");
    await page.getByRole("button", { name: "Start building" }).waitFor();
    await shot("13-idea");
    await page.getByRole("link", { name: /Add a sketch/ }).click();
    await page.getByLabel("Choose photos").setInputFiles(fixtures[3]);
    await page.getByRole("button", { name: "Remove photo" }).waitFor();
    await save();
    await page.getByRole("img", { name: "Wall clock, cover photo" }).waitFor();
    await page.getByRole("button", { name: "Start building" }).waitFor(); // a sketch doesn't start it
    await newProject("Plant waterer", "Just an idea");
    await page.getByRole("button", { name: "Start building" }).waitFor();
    await newProject("Survey drone", "Building it");
    await page.getByRole("button", { name: /Building since/ }).click();
    await page.getByRole("button", { name: "Paused" }).click();
    await page.getByRole("button", { name: /Paused, last touched/ }).waitFor();
    await newProject("Bench lamp", "Already finished");
    await page.waitForURL(/\/add\/past/); // a finished project starts with its photos
    await page.getByLabel("Choose photos").setInputFiles(fixtures.slice(0, 2));
    await page.getByRole("button", { name: "Remove photo" }).nth(1).waitFor();
    await page.getByRole("button", { name: "Save 1 day" }).click();
    await page.getByRole("button", { name: "Done", exact: true }).click();
    await page.getByRole("button", { name: /Stage.*Done/ }).waitFor();
    // A finished project asks how it went. It can wait, and it asks by itself when you press Done.
    await page.getByRole("button", { name: /How did it go/ }).waitFor();
    const stage = async (name) => { await page.getByRole("button", { name: /^Stage/ }).click(); await page.getByRole("dialog").getByRole("button", { name }).click(); };
    await stage(/^Building/);
    await page.getByRole("button", { name: /Stage.*Building/ }).waitFor();
    await stage(/^Done/);
    await page.getByRole("dialog", { name: "Finished. How did it go?" }).waitFor();
    await page.getByLabel(/Did it work/).fill("Yes, it ran for 6 hours.");
    await page.getByLabel(/What would you do differently/).fill("Use a bigger heat sink.");
    await page.waitForTimeout(300);
    await shot("52-finish", false);
    await save();
    await page.getByRole("dialog").waitFor({ state: "detached" });
    await page.getByText("Did it work? Yes, it ran for 6 hours.").waitFor();
    await shot("53-how-it-went");
    await stage(/^Building/);
    await page.getByRole("button", { name: /Stage.*Building/ }).waitFor();
    await stage(/^Done/);
    await page.getByRole("button", { name: /Stage.*Done/ }).waitFor();
    assert.equal(await page.getByRole("dialog").count(), 0, "answered already, so it doesn't ask again");
    // Before 0007_choices.sql has been run, neither is offered and the rest works.
    const names = (a, b) => local.db.exec(`alter table public.entries rename column why${a} to why${b}; alter table public.projects rename column result${a} to result${b}; alter table public.projects rename column lesson${a} to lesson${b}`);
    await names("", "_later");
    await page.reload();
    await page.getByRole("heading", { name: "Bench lamp" }).waitFor();
    assert.equal(await page.getByText("How it went").count() + await page.getByText("How did it go").count(), 0);
    await page.getByRole("navigation", { name: "Go to" }).getByRole("link", { name: "Add to log" }).click();
    await page.getByRole("button", { name: "Something went wrong" }).waitFor();
    assert.equal(await page.getByRole("button", { name: "I made a choice" }).count(), 0);
    await go("/search?q=lamp");
    await page.getByRole("link", { name: "Bench lamp" }).first().waitFor();
    await names("_later", "");
  });

  await step("the phone shows one group at a time, and home is always one tap away", async () => {
    await go("/");
    const group = (name) => page.getByRole("group", { name: "Show" }).getByRole("button", { name });
    await page.getByRole("link", { name: /RC desk arm/ }).waitFor();
    assert.equal(await page.getByRole("link", { name: /Bench lamp/ }).count(), 0);
    await group("Done").click();
    await page.getByRole("link", { name: /Bench lamp/ }).click();
    await page.getByRole("heading", { name: "Bench lamp" }).waitFor();
    await page.goBack();
    await page.getByRole("link", { name: /Bench lamp/ }).waitFor(); // still on Done
    await page.getByRole("link", { name: /Bench lamp/ }).click();
    await page.getByRole("heading", { name: "Bench lamp" }).waitFor();
    await page.getByRole("link", { name: "Projects", exact: true }).click();
    await page.waitForURL(base + "/");
  });

  await step("the last project you touched is the big one, and a list is one tap away", async () => {
    assert.equal(await page.locator(".block-L").count(), 1);
    assert.equal(await page.getByRole("button", { name: "Change sizes" }).count(), 0);
    await page.getByRole("button", { name: "Show as a list" }).click();
    await page.reload();
    await page.getByRole("button", { name: "Show as blocks" }).click();
  });

  await step("a double tap never deletes or gives away anything", async () => {
    const count = async () => (await local.db.query("select (select count(*) from auth.users)::int u, (select count(*) from projects)::int p, (select count(*) from entries)::int e, (select count(*) from media)::int m, (select count(*) from steps)::int s, (select count(*) from parts)::int a, (select count(*) from links)::int l, (select count(*) from projects where shared is not null)::int o")).rows[0];
    const before = await count();
    /** Taps the same spot twice, as fast and as slow as a thumb does. */
    const twice = async (find, open) => {
      for (const gap of [40, 150, 300, 450]) {
        await open();
        const target = find();
        await target.scrollIntoViewIfNeeded();
        await page.waitForTimeout(800);
        const box = await target.boundingBox();
        const [x, y] = [box.x + box.width / 2, box.y + box.height / 2];
        await page.touchscreen.tap(x, y);
        await page.waitForTimeout(gap);
        await page.touchscreen.tap(x, y);
        await page.waitForTimeout(500);
        assert.deepEqual(await count(), before, `${target} after ${gap} ms`);
      }
    };
    const button = (name) => () => page.getByRole("button", { name, exact: true }).first();
    await twice(button("Delete account"), () => go("/account"));
    await twice(button("Stop sharing"), () => go("/account"));
    await twice(button("Delete entry"), async () => { await go(`/projects/${project}`); await page.getByRole("button", { name: /Change entry/ }).first().click(); });
    await twice(button("Remove"), async () => { await go(`/projects/${project}`); await page.locator("li[id^=entry-]", { has: page.locator("img") }).first().getByRole("button", { name: /Change entry/ }).click(); await page.getByRole("button", { name: /^Photos/ }).click(); });
    await twice(button("Delete project"), async () => { await go(`/projects/${project}`); await page.getByRole("button", { name: "Edit", exact: true }).click(); });
    await twice(button("Remove this step"), async () => { await go(`/projects/${project}/plan`); await page.getByRole("button", { name: /, options/ }).first().click(); });
    await twice(button("Remove part"), async () => { await go(`/projects/${project}/parts`); await page.getByRole("listitem").getByRole("button").first().click(); });
    await twice(button("Remove link"), async () => { await go(`/projects/${project}/parts`); await page.getByRole("button", { name: "Change link Code" }).click(); });
  });

  await step("a lost signal never loses your words, and Saved is only said when it's true", async () => {
    const offline = (off) => page.context().setOffline(off);
    const sheet = page.getByRole("dialog");
    const kept = async (sql) => (await local.db.query(sql, [project])).rows[0].v;
    const savedAt = (name) => page.getByRole("region", { name }).or(page.locator("section", { has: page.getByRole("heading", { name, exact: true }) })).getByRole("status").filter({ hasText: "Saved" });
    await go(`/projects/${project}/plan`);
    // Typed words
    await page.getByRole("button", { name: /Notes$/ }).click();
    const notes = page.getByRole("textbox", { name: "Notes" });
    await notes.fill("The servo needs its own 5 V line.");
    await offline(true);
    await save();
    await sheet.getByText("Not saved yet. Check your connection and try again.").waitFor();
    await page.waitForTimeout(200);
    await shot("45-not-saved", false);
    assert.equal(await notes.inputValue(), "The servo needs its own 5 V line.");
    assert.equal(await savedAt("Notes").count(), 0);
    // Closing asks first, and keeps the words if you change your mind.
    await sheet.getByRole("button", { name: "Close" }).click();
    await sheet.getByText("It isn\u2019t saved yet.").waitFor();
    await shot("46-keep", false);
    await sheet.getByRole("button", { name: "Keep editing" }).click();
    assert.equal(await notes.inputValue(), "The servo needs its own 5 V line.");
    await offline(false);
    await sheet.getByRole("button", { name: "Try again" }).click();
    await sheet.waitFor({ state: "detached" });
    await savedAt("Notes").waitFor({ state: "attached" });
    await shot("47-saved", false);
    assert.equal(await kept("select plan v from projects where id = $1"), "The servo needs its own 5 V line.");
    // A tick
    const tick = page.getByRole("checkbox").last(), was = await tick.getAttribute("aria-checked");
    await offline(true);
    await tick.click();
    await page.getByRole("button", { name: "Try again" }).waitFor();
    assert.equal(await tick.getAttribute("aria-checked"), was, "the tick goes back, because it wasn't kept");
    await offline(false);
    await page.getByRole("button", { name: "Try again" }).click();
    await savedAt("Steps").waitFor({ state: "attached" });
    await page.waitForFunction((v) => [...document.querySelectorAll("[role=checkbox]")].at(-1).ariaChecked !== v, was);
    await tick.click();
    await page.waitForFunction((v) => [...document.querySelectorAll("[role=checkbox]")].at(-1).ariaChecked === v, was);
    // The next step, a new project and a deletion, all with no signal
    await go("/projects/new");
    await page.getByLabel("What are you building?").fill("Tide clock");
    await offline(true);
    await page.getByRole("button", { name: "Create project" }).click();
    await page.getByText("What you wrote is still here.").waitFor();
    assert.equal(await page.getByLabel("What are you building?").inputValue(), "Tide clock");
    await offline(false);
    await go(`/projects/${project}/parts`);
    await page.getByRole("button", { name: "Change link Code" }).click();
    await sheet.getByRole("button", { name: "Remove link" }).click();
    await offline(true);
    await sheet.getByRole("button", { name: "Remove link" }).click();
    await sheet.getByText(/didn't go through/).waitFor();
    await offline(false);
    await sheet.getByRole("button", { name: "Keep it" }).click();
    await sheet.getByRole("button", { name: "Close" }).click(); // nothing typed, so nothing to ask
    await sheet.waitFor({ state: "detached" });
    // Something a teammate or another tab already removed is not "Saved".
    await page.getByRole("button", { name: "Change link Code" }).click();
    const gone = (await local.db.query("delete from links where project_id = $1 returning label, url", [project])).rows[0];
    await sheet.getByLabel("Name", { exact: true }).fill("Codes");
    await sheet.getByRole("button", { name: "Save link" }).click();
    await sheet.getByText(/changed or removed somewhere else/).waitFor();
    await local.db.query("insert into links (project_id, label, url) values ($1, $2, $3)", [project, gone.label, gone.url]);
    await sheet.getByRole("button", { name: "Close" }).click();
    await sheet.getByRole("button", { name: "Throw it away" }).click();
    await sheet.waitFor({ state: "detached" });
  });

  await step("an unfinished note and its photos wait in their own project", async () => {
    await go("/");
    await page.getByRole("link", { name: /RC desk arm/ }).first().click();
    await page.getByRole("heading", { name: "RC desk arm" }).waitFor();
    const add = () => page.getByRole("navigation", { name: "Go to" }).getByRole("link", { name: "Add to log" }).click();
    await add();
    await page.getByLabel("What happened?").fill("Half a thought");
    await page.getByLabel("Choose photos").setInputFiles(fixtures[0]);
    await page.getByRole("button", { name: "Remove photo" }).waitFor();
    await page.goBack(); // the phone's Back button, by accident
    await page.getByRole("heading", { name: "RC desk arm" }).waitFor();
    await add();
    await page.getByRole("button", { name: "Remove photo" }).waitFor();
    assert.equal(await page.getByLabel("What happened?").inputValue(), "Half a thought");
    // Another project doesn't get this one's words.
    const other = (await local.db.query("select id from projects where title = 'Survey drone'")).rows[0].id;
    await go(`/add?project=${other}`);
    await page.waitForTimeout(300);
    assert.equal(await page.getByLabel("What happened?").inputValue(), "");
    // Picked the wrong project? The words go with you.
    await go(`/add?project=${project}`);
    await page.waitForFunction(() => document.querySelector("textarea").value === "Half a thought");
    await page.getByRole("button", { name: "Change project" }).click();
    await page.getByRole("dialog").getByRole("button", { name: /Survey drone/ }).click();
    assert.equal(await page.getByLabel("What happened?").inputValue(), "Half a thought");
    await page.getByLabel("What happened?").fill("");
    await go(`/add?project=${project}`);
    await page.waitForTimeout(300);
    assert.equal(await page.getByLabel("What happened?").inputValue(), "");
    await go("/");
  });

  await step("dark mode is kept, and the laptop side list can be hidden", async () => {
    const wide = await (await browser.newContext({ viewport: { width: 1280, height: 900 }, storageState: await page.context().storageState() })).newPage();
    const paper = () => wide.evaluate(() => getComputedStyle(document.documentElement).backgroundColor);
    await wide.goto(base);
    assert.equal(await paper(), "rgb(255, 255, 255)");
    await wide.getByRole("button", { name: "Use dark colours" }).click();
    await wide.reload();
    assert.equal(await paper(), "rgb(27, 32, 30)");
    await wide.getByRole("link", { name: /RC desk arm/ }).click();
    const side = wide.getByRole("complementary", { name: "Projects" });
    await side.getByRole("link", { name: /Bench lamp/ }).click();
    await wide.getByRole("heading", { name: "Bench lamp" }).waitFor();
    await wide.getByRole("button", { name: "Hide projects" }).click();
    await side.waitFor({ state: "detached" });
    await wide.reload();
    assert.equal(await side.count(), 0);
    await wide.getByRole("button", { name: "Show projects" }).click();
    await side.getByRole("link", { name: "All projects" }).click();
    await wide.waitForURL(base + "/");
    await wide.context().close();
  });

  await step("home, search by part, and My year, on phone and laptop", async () => {
    const wide = await (await browser.newContext({ viewport: { width: 1280, height: 900 }, storageState: await page.context().storageState() })).newPage();
    for (const [path, name] of [["/", "05-home"], ["/search?q=servo", "07-search"], ["/year/2026", "08-my-year"], ["/account", "19-account"], [`/projects/${project}`, "21-project"], ["/add", "add"], [`/projects/${project}/plan`, "plan"], [`/projects/${project}/parts`, "parts"]]) {
      for (const [p, size] of [[page, "phone"], [wide, "laptop"]]) {
        await p.goto(base + path);
        await p.locator("h1").first().waitFor();
        await p.evaluate(async () => { for (const i of document.images) { i.loading = "eager"; await i.decode().catch(() => {}); } });
        await p.waitForTimeout(200);
        await p.screenshot({ path: `${shots}/${name}-${size}.png`, fullPage: true });
        assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${path} scrolls sideways on ${size}`);
      }
    }
    await go("/search");
    await page.getByLabel("Search your projects").fill("servo");
    await page.getByText("Found in 1 project").waitFor();
    await page.getByLabel("Search your projects").fill("blue box");
    await page.getByRole("link", { name: /Leftovers: Blue box/ }).waitFor();
    await go("/year/2026");
    await page.getByText(/You finished 1 project and fixed 1 problem/).waitFor();
    const picture = page.waitForEvent("download");
    await page.getByRole("button", { name: "Save as a picture" }).click();
    await (await picture).saveAs(`${shots}/year.png`);
  });

  await step("select several projects and delete them", async () => {
    await go("/");
    assert.equal(await page.getByRole("region", { name: "First steps" }).count(), 0, "gone once you know your way round");
    for (const name of ["Old rig one", "Old rig two"]) await newProject(name, "Just an idea").then(() => page.getByRole("button", { name: "Start building" }).waitFor());
    const before = (await local.db.query("select count(*)::int n from public.projects")).rows[0].n;
    await go("/?show=idea");
    await page.getByRole("button", { name: "Select", exact: true }).click();
    const bar = page.getByRole("group", { name: "Selected projects" });
    assert.ok(await bar.getByRole("button", { name: "Delete" }).isDisabled());
    await page.getByRole("button", { name: "Select Old rig one" }).click();
    await page.getByRole("button", { name: "Select Wall clock" }).click();
    await page.getByRole("button", { name: "Select Old rig two" }).click();
    await page.getByRole("button", { name: "Select Wall clock" }).click(); // changed my mind
    await bar.getByText("2 selected").waitFor();
    await shot("25-select", false);
    await bar.getByRole("button", { name: "Delete" }).click();
    await page.getByText("I want to delete 2 projects").waitFor();
    await shot("26-delete", false);
    await confirmDelete(page, "Delete 2 projects");
    await page.getByText("2 projects are deleted.").waitFor();
    await page.waitForFunction(() => !document.querySelector("main").innerText.includes("Old rig"));
    assert.equal((await local.db.query("select count(*)::int n from public.projects where deleted_at is null")).rows[0].n, before - 2);
    await shot("49-deleted-note", false);
    // Changed my mind about one of them.
    await page.getByRole("link", { name: "Bring them back" }).click();
    await page.getByRole("heading", { name: "Recently deleted" }).waitFor();
    await page.getByText("30 days left").first().waitFor();
    await shot("50-recently-deleted", false);
    await page.context().setOffline(true);
    await page.getByRole("button", { name: "Bring it back Old rig one" }).click();
    await page.getByRole("button", { name: "Try again" }).waitFor();
    await page.context().setOffline(false);
    await page.getByRole("button", { name: "Try again" }).click();
    await page.getByText("Old rig one is back.").waitFor();
    await page.getByRole("link", { name: "Open it" }).click();
    await page.getByRole("heading", { name: "Old rig one" }).waitFor();
    await go("/deleted");
    await page.getByRole("button", { name: "Delete for good Old rig two" }).click();
    await confirmDelete(page, "Delete for good");
    await page.getByText("Old rig two is gone for good.").waitFor();
    await page.getByText("Nothing here.").waitFor();
    assert.equal((await local.db.query("select count(*)::int n from public.projects where title = 'Old rig two'")).rows[0].n, 0);
    await go("/?show=idea");
    assert.equal(await page.getByRole("link", { name: /Recently deleted/ }).count(), 0, "no link when there is nothing in it");
    // Before 0006_recently_deleted.sql has been run, deleting is for good, and it says so.
    await local.db.exec("alter function public.binned_projects() rename to later; grant delete on public.projects to authenticated");
    await go("/?show=idea");
    await page.getByRole("button", { name: "Select", exact: true }).click();
    await page.getByRole("button", { name: "Select Old rig one" }).click();
    await bar.getByRole("button", { name: "Delete" }).click();
    await page.getByRole("dialog").getByText("can\u2019t be undone").waitFor();
    await confirmDelete(page, "Delete project");
    await page.getByText("Old rig one is deleted.").waitFor();
    assert.equal(await page.getByRole("link", { name: /^Bring/ }).count(), 0);
    assert.equal((await local.db.query("select count(*)::int n from public.projects where title = 'Old rig one'")).rows[0].n, 0);
    await local.db.exec("alter function public.later() rename to binned_projects; revoke delete on public.projects from authenticated");
    await go("/?show=idea");
    await page.getByRole("button", { name: "Show as a list" }).click();
    await page.getByRole("button", { name: "Select", exact: true }).click();
    await page.getByRole("button", { name: "Select Wall clock" }).click();
    await shot("27-select-list", false);
    await bar.getByRole("button", { name: "Cancel" }).click();
    await page.getByRole("button", { name: "Show as blocks" }).click();
  });

  await step("download everything, photos included", async () => {
    await go("/account");
    const zip = page.waitForEvent("download");
    await page.getByRole("button", { name: "Download everything" }).click();
    const files = unzipSync(readFileSync(await (await zip).path()));
    const names = Object.keys(files);
    assert.equal(JSON.parse(strFromU8(files["projects.json"])).projects.length, 5);
    assert.equal(names.filter((n) => n.startsWith("RC desk arm")).length, 7, "five log photos, a video and the leftovers");
    assert.equal(names.filter((n) => n.endsWith(".mp4")).length, 1);
  });

  await step("stop sharing and delete a project", async () => {
    const photo = await visitor.locator("main img").first().getAttribute("src");
    const film = await visitor.locator("main video").getAttribute("src");
    assert.equal((await fetch(film)).headers.get("content-type"), "video/mp4", "the shared page has the video");
    assert.equal((await fetch(photo)).status, 200);
    await go(`/projects/${project}`);
    await page.getByRole("button", { name: "Share", exact: true }).click();
    await page.getByRole("button", { name: "Stop sharing" }).click();
    await page.getByRole("button", { name: "Stop sharing" }).click();
    await page.getByRole("button", { name: "Make the link" }).waitFor();
    await visitor.goto(shared);
    await visitor.getByText("Nothing at this address").waitFor();
    assert.equal((await fetch(photo)).status, 404);
    assert.equal((await fetch(film)).status, 404);
    await go(`/projects/${project}`);
    await page.getByRole("button", { name: "Edit", exact: true }).click();
    await page.getByRole("button", { name: "Delete project" }).click();
    await page.getByText("I want to delete RC desk arm", { exact: true }).waitFor();
    await confirmDelete(page, "Delete project");
    await page.waitForURL(base + "/?deleted=1");
    await page.getByText("The project is deleted.").waitFor();
    const files = async () => (await local.db.query("select count(*)::int n from storage.objects where name like $1", [project + "%"])).rows[0].n;
    const kept = await files();
    assert.ok(kept > 0, "its photos wait too");
    await go("/deleted");
    await page.getByRole("button", { name: "Bring it back RC desk arm" }).waitFor();
    assert.equal(await page.locator("main img").first().evaluate(async (i) => { await i.decode(); return i.naturalWidth > 0; }), true, "you can see which one it was");
    await go(`/projects/${project}`);
    await page.getByText("Nothing at this address").waitFor();
    await go("/deleted");
    await page.getByRole("button", { name: /^Bring it back/ }).click();
    await page.getByRole("link", { name: "Open it" }).click();
    await page.getByRole("heading", { name: "RC desk arm" }).waitFor();
    assert.ok(await entries.count() > 3, "the log came back with it");
    assert.equal(await files(), kept);
    // 30 days later it's cleared away the next time you open Logged.
    await page.getByRole("button", { name: "Edit", exact: true }).click();
    await page.getByRole("button", { name: "Delete project" }).click();
    await confirmDelete(page, "Delete project");
    await page.waitForURL(base + "/?deleted=1");
    await local.db.query("update public.projects set deleted_at = now() - interval '31 days' where id = $1", [project]);
    await go("/");
    for (let i = 0; i < 40 && await files(); i++) await page.waitForTimeout(150);
    assert.equal(await files(), 0, "no photos left behind");
    assert.equal((await local.db.query("select count(*)::int n from public.projects where id = $1", [project])).rows[0].n, 0);
    // One left in Recently deleted, for deleting the account to clear.
    await newProject("Last rig", "Just an idea");
    await page.getByRole("button", { name: "Edit", exact: true }).click();
    await page.getByRole("button", { name: "Delete project" }).click();
    await confirmDelete(page, "Delete project");
    await page.waitForURL(base + "/?deleted=1");
  });

  await step("delete the account, and only that account", async () => {
    await go("/account");
    await page.getByRole("button", { name: "Delete account" }).click();
    await page.waitForTimeout(700);
    await shot("48-delete-account", false);
    await confirmDelete(page, "Delete my account");
    await page.waitForURL(/sign-in/);
    await page.getByRole("heading", { name: "Your account is deleted" }).waitFor();
    assert.deepEqual((await local.db.query("select email from auth.users")).rows, [{ email: "other@example.com" }]);
    assert.equal((await local.db.query("select count(*)::int n from public.projects where title = 'Last rig'")).rows[0].n, 0);
    assert.equal((await local.db.query("select count(*)::int n from storage.objects")).rows[0].n, 0, "no photos left behind");
    await go("/");
    await page.getByText("What Logged asks for").waitFor();
    await go("/account");
    assert.match(page.url(), /sign-in/);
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

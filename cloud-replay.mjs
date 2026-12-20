import { chromium } from "playwright";
import { readFileSync, writeFileSync } from "node:fs";
import assert from "node:assert/strict";
import { minutes, verify } from "./logic.js";
const engine = process.env.ENGINE||"aws",
  short = process.env.MEETING === "IN1009",
  dir = short ? "film/new/" : "film/";
const url = process.argv[3] || "http://127.0.0.1:4201";
const transcript = readFileSync(dir + engine + ".txt", "utf8");
const draft = minutes(transcript);
if (!draft.trim()) throw Error("No automatic minutes were generated");
const findings = verify(transcript, draft);
const b = await chromium.launch({ channel: "chrome" });
const p = await b.newPage({ viewport: { width: 1440, height: 960 } });
p.setDefaultTimeout(90000);
const errors = [];
p.on("pageerror", (x) => errors.push(x.message));
const exact = (t) => p.getByText(t, { exact: true }).first();
const click = (t) => exact(t).click();
try {
  await p.goto(url);
  await click("Try a sample meeting");
  await p.locator("aside button").filter({ hasText: "Meetings" }).click();
  await click("New meeting");
  await p.getByRole("button", { name: "Upload a recording" }).click();
  await p.check("#consent");
  await p
    .locator("input[accept^=audio]")
    .first()
    .setInputFiles(engine === "smoke" ? "film/team.wav" : dir + "full.mp3");
  await p.waitForFunction(
    (seconds) =>
      [...document.querySelectorAll("audio")].some(
        (a) => Number.isFinite(a.duration) && a.duration >= seconds,
      ),
    engine === "smoke" ? 58 : short ? 1255 : 3524,
  );
  await p
    .locator("input[accept*=vtt]")
    .first()
    .setInputFiles(
      engine === "before" ? "film/before.txt" : dir + engine + ".txt",
    );
  await exact("Continue").waitFor();
  const field = p.getByPlaceholder("[00:00] Speaker: Meeting transcript");
  assert.equal(await field.inputValue(), transcript);
  if (transcript.includes("[Review audio]")) {
    await p.locator("summary").filter({ hasText: "passages to check" }).click();
    await p.getByLabel("Play evidence").first().click();
    await p.waitForFunction(() =>
      [...document.querySelectorAll("audio")].some((x) => !x.paused),
    );
    await p.screenshot({ path: dir + engine + "-review.png" });
    await p.getByLabel("Pause evidence").first().click();
    if (engine === "smoke") {
      await click("Confirm passage");
      assert((await field.inputValue()).length < transcript.length);
    }
  }
  await click("Continue");
  await p.fill("[name=name]", "AMI automatic " + engine);
  await click("Review minutes");
  await p.locator(".guided .paper").waitFor();
  let retained = 0,
    checks = 0;
  while ((await exact("Keep draft").count()) && retained < 100) {
    if (!retained) await p.screenshot({ path: dir + engine + "-context.png" });
    await click("Keep draft");
    retained++;
  }
  await exact("Submit for approval").waitFor();
  await p.screenshot({ path: dir + engine + "-minutes.png" });
  if (engine !== "smoke") {
    const panel = p.locator(".coverage");
    await panel.locator("summary").click();
    assert.equal(
      await panel.locator(".timeline button").count(),
      short ? 3 : 6,
    );
    await panel.locator(".timeline button").first().click();
    await panel.scrollIntoViewIfNeeded();
    await p.screenshot({ path: dir + engine + "-coverage.png" });
    if (process.env.CHECK_COVERAGE) {
      await click("Add as discussion note");
      await p.waitForFunction(
        () =>
          document.body.innerText.includes("Discussion [") ||
          document.body.innerText.includes("Keep draft"),
      );
      console.log("Added a timed discussion note");
      process.exitCode = 0;
      await b.close();
      process.exit();
    }
    await panel.locator("summary").click();
  }
  await click("Submit for approval");
  await click("Switch to president");
  while ((await exact("Continue review").count()) && checks < 100) {
    await click("Continue review");
    checks++;
  }
  await click("Approve revision");
  await click("Publish minutes");
  if (await exact("Add a task").count()) await click("Add a task");
  await p.fill("#job", "Audit the automatic transcript " + engine);
  await p.selectOption("#owner", "asha@example.org");
  await p.fill("#due", "2027-01-07");
  await click("Assign task");
  if (await exact("View handover").count()) await click("View handover");
  else {
    await p.locator("aside").getByText("More tools").click();
    await p.locator("aside").getByText("Handover", { exact: true }).click();
  }
  const report = await p.locator("pre").innerText();
  assert(report.includes("Audit the automatic transcript " + engine));
  assert.deepEqual(errors, []);
  const summary = {
    engine,
    draft,
    retained,
    checks,
    lines: transcript.split("\n").length,
    claims: findings.length,
    handover: true,
  };
  writeFileSync(
    dir + engine + "-workflow.json",
    JSON.stringify(summary, null, 2),
  );
  console.log(
    engine,
    summary.lines,
    summary.claims,
    retained,
    checks,
    "handover passed",
  );
} catch (e) {
  console.error(
    (
      await p
        .locator("main")
        .innerText()
        .catch(() => "")
    ).slice(-380),
  );
  throw e;
} finally {
  await b.close();
}

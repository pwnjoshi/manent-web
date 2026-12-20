import { chromium } from "playwright";
import { readFileSync, writeFileSync } from "node:fs";
import assert from "node:assert/strict";
import { minutes, verify } from "./logic.js";
const engine = process.env.RUN;
const meeting = process.env.MEETING;

const url = process.argv[3] || "http://127.0.0.1:4201";
const b = await chromium.launchPersistentContext("film/new/verified", {
  channel: "chrome",
  headless: true,
  viewport: { width: 1440, height: 960 },
});
const p = await b.newPage();
p.on("dialog", (d) => d.accept());
p.on("requestfailed", (r) =>
  console.log("request", r.url().slice(0, 100), r.failure()),
);
p.on("console", (m) => {
  if (m.type() === "error") console.log(m.text().slice(0, 190));
});
p.setDefaultTimeout(90000);
const errors = [];
p.on("pageerror", (x) => {
  console.log(x.message);
  errors.push(x.message);
});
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
    .setInputFiles(
      engine === "smoke"
        ? "film/new/team.wav"
        : "film/multi/" + meeting + ".mp3",
    );
  await p.waitForFunction(
    (seconds) =>
      [...document.querySelectorAll("audio")].some(
        (a) => Number.isFinite(a.duration) && a.duration >= seconds,
      ),
    engine === "smoke" ? 58 : 299,
  );
  console.log("Audio loaded");
  const start = Date.now();
  if (process.env.REPLAY) {
    await p
      .getByPlaceholder("[00:00] Speaker: Meeting transcript")
      .fill(readFileSync("film/multi/" + meeting + engine + ".txt", "utf8"));
  } else {
    await p.check("#precision");
    if (engine === "after") await p.selectOption("#speechMode", "fast");
    await p.check("#speakers");
    await p.fill("#voiceCount", "4");

    await click("Transcribe on device");
    console.log("Started");
    const timer = setInterval(async () => {
      console.log(
        await p
          .locator("progress")
          .evaluate((x) => x.parentElement.innerText)
          .catch(() => "loading"),
      );
    }, 30000);
    timer.unref();
    await exact("Transcribe on device").waitFor({ timeout: 10800000 });
    clearInterval(timer);
  }
  const field = p.getByPlaceholder("[00:00] Speaker: Meeting transcript");
  const transcript = await field.inputValue();
  if (!transcript) throw Error("No transcript");
  writeFileSync("film/multi/" + meeting + engine + ".txt", transcript);
  console.log("Transcribed", transcript.length, (Date.now() - start) / 1000);
  await p.screenshot({ path: "film/multi/" + meeting + engine + ".png" });
  if (engine === "dual" && !process.env.REPLAY)
    await p.getByText(/Both English passes completed/).waitFor();
  if (engine === "after" && !process.env.REPLAY) {
    await p.getByText(/Fast pass complete/).waitFor();
    const panel = p.locator(".voicecheck");
    await panel.locator("summary").click();
    await panel.locator("button").first().click();
    await p.waitForFunction(
      () => !document.querySelector(".voicecheck audio").paused,
    );
    await panel.locator("summary").click();
  }
  const draft = minutes(transcript),
    findings = verify(transcript, draft);
  console.log("DRAFT", draft.slice(0, 200));
  if (transcript.includes("[Review audio]")) {
    await p.locator("summary").filter({ hasText: "passages to check" }).click();
    await p.getByLabel("Play evidence").first().click();
    await p.waitForFunction(() =>
      [...document.querySelectorAll("audio")].some((x) => !x.paused),
    );
    await p.screenshot({
      path: "film/multi/" + meeting + engine + "-review.png",
    });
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
  if (await p.getByPlaceholder("What did the group decide?").count()) {
    const excerpt =
      transcript
        .split("\n")
        .find((x) => x.length > 55 && !x.includes("[Review audio]")) ||
      transcript.split("\n")[0];
    await p
      .getByPlaceholder("What did the group decide?")
      .fill("Discussion " + excerpt);
    await click("Review draft");
    await p
      .getByPlaceholder("What did the group decide?")
      .waitFor({ state: "hidden" });
    console.log("Secretary added discussion excerpt");
  }
  let retained = 0,
    checks = 0;
  while ((await exact("Keep draft").count()) && retained < 100) {
    if (!retained)
      await p.screenshot({
        path: "film/multi/" + meeting + engine + "-context.png",
      });
    await click("Keep draft");
    retained++;
  }
  await exact("Submit for approval").waitFor();
  await p.screenshot({
    path: "film/multi/" + meeting + engine + "-minutes.png",
  });
  if (await p.locator(".coverage summary").count()) {
    const panel = p.locator(".coverage");
    await panel.locator("summary").click();
    assert.equal(await panel.locator(".timeline button").count(), 1);
    await panel.locator(".timeline button").first().click();
    await panel.scrollIntoViewIfNeeded();
    await p.screenshot({
      path: "film/multi/" + meeting + engine + "-coverage.png",
    });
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
    "film/multi/" + meeting + engine + "-workflow.json",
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

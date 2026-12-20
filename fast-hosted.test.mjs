import { chromium } from "playwright";
import { readFileSync, writeFileSync } from "node:fs";
import assert from "node:assert/strict";
import { minutes, verify } from "./logic.js";
const engine = "smoke";

const url = process.argv[3] || "http://127.0.0.1:4201";
const b = await chromium.launchPersistentContext("film/new/hosted", {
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
      engine === "smoke" ? "film/new/team.wav" : "film/new/full.mp3",
    );
  await p.waitForFunction(
    (seconds) =>
      [...document.querySelectorAll("audio")].some(
        (a) => Number.isFinite(a.duration) && a.duration >= seconds,
      ),
    engine === "smoke" ? 58 : 1255,
  );
  console.log("Audio loaded");
  await p.check("#precision");
  await p.selectOption("#speechMode", "fast");
  await p.check("#speakers");
  await p.fill("#voiceCount", "4");
  const start = Date.now();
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
  const field = p.getByPlaceholder("[00:00] Speaker: Meeting transcript");
  const transcript = await field.inputValue();
  if (!transcript) throw Error("No transcript");

  await p
    .getByText("Fast pass complete.", { exact: false })
    .waitFor();
  assert(transcript.includes("Speaker "));
  const panel=p.locator(".voicecheck")
  await panel.locator("summary").click()
  await panel.locator("input").first().fill("Test participant")
  await panel.getByText("Apply names to transcript").click()
  assert((await field.inputValue()).includes("Test participant: "))
  assert.deepEqual(errors, []);
  await p.screenshot({ path: "film/multi/preview.png" });
  console.log(
    "Fast pass and verified name control",
    transcript.length,
    (Date.now() - start) / 1000,
  );
} finally {
  await b.close();
}

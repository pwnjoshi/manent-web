import assert from "node:assert/strict";
import { chromium } from "playwright";
const b = await chromium.launch({ channel: "chrome" });
try {
  const p = await b.newPage();
  p.setDefaultTimeout(14400000);
  p.on("pageerror", (e) => console.log(e.message));
  p.on("requestfailed", (r) => console.log(r.url().slice(0, 100), r.failure()));
  p.on("console", (m) => {
    if (m.type() === "error") console.log(m.text().slice(0, 150));
  });
  const click = (t) => p.getByText(t, { exact: true }).first().click();
  await p.goto(process.argv[2] || "http://127.0.0.1:4175");
  await click("Try a sample meeting");
  await p.locator("aside button").filter({ hasText: "Meetings" }).click();
  await click("New meeting");
  await p.getByRole("button", { name: "Upload a recording" }).click();
  await p.locator("#consent").check();
  await p
    .locator("input[accept^=audio]")
    .first()
    .setInputFiles("film/full.mp3");
  p.on("dialog", (d) => d.accept());
  await p.check("#speakers");
  await click("Transcribe on device");
  setInterval(
    async () =>
      console.log(
        await p
          .locator("progress")
          .first()
          .getAttribute("value", { timeout: 1000 })
          .catch(() => "waiting"),
      ),
    30000,
  ).unref();
  await p.getByText("Transcribe on device", { exact: true }).waitFor();
  const transcript = await p.locator("textarea").last().inputValue();

  (await import("node:fs")).writeFileSync("film/before.txt", transcript);
  console.log("Done", transcript.length);
} finally {
  await b.close();
}

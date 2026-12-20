import fs from "node:fs";
import { chromium } from "playwright";
import assert from "node:assert/strict";
import { script, example } from "./logic.js";
async function check(dir) {
  const b = await chromium.launch({
    channel: "chrome",
    args: [
      "--use-fake-device-for-media-stream",
      "--use-fake-ui-for-media-stream",
    ],
  });
  try {
    const p = await b.newPage();
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    p.setDefaultTimeout(25000);
    const click = (t) => p.getByText(t, { exact: true }).first().click();
    await p.goto("http://127.0.0.1:4201");
    await click("Get started");
    await p.fill("[name=email]", crypto.randomUUID() + "@example.org");
    await p.fill("[name=pass]", crypto.randomUUID());
    await click("Create account");
    await p.locator("[name=text]").first().fill("QA Club");
    await click("Create organization");
    await click("New meeting");

    p.on("dialog", (d) => d.accept());
    await p.getByRole("button", { name: "Upload a recording" }).click();
    await p.check("#consent");
    await p
      .locator("input[accept^=audio]")
      .first()
      .setInputFiles(dir + "full.mp3");
    await p.getByText(/Cloud transcription ·/).click();
    const start = Date.now();
    for (const phase of ["single", "selective"]) {
      const mark = Date.now();
      await click(
        phase === "single" ? "Transcribe in cloud" : "Check selected gaps",
      );
      await p.waitForFunction(
        (second) => {
          const msg =
            document.querySelector("details.hear [role=status]")?.innerText ||
            "";
          return second
            ? msg.includes("extra word candidates")
            : msg.includes("Continue free");
        },
        phase === "selective",
        { timeout: 900000 },
      );
      const field = p.getByPlaceholder("[00:00] Speaker: Meeting transcript");
      const text = await field.inputValue();
      assert(text.includes("Speaker "));
      fs.writeFileSync(dir + phase + ".txt", text);
      fs.writeFileSync(
        dir + phase + ".time",
        String((Date.now() - mark) / 1000),
      );
      console.log(
        dir,
        phase,
        (Date.now() - start) / 1000,
        await p.locator("details.hear").first().innerText(),
      );
      await p.screenshot({ path: dir + phase + "-ready.png" });
    }
    p.setDefaultTimeout(120000);
    await click("Continue");
    await p.fill("[name=name]", "Cloud test");
    await click("Review minutes");
    await p.locator(".guided .paper").waitFor();
    assert.deepEqual(errors, []);
    console.log(dir, "Cloud browser passed");
  } finally {
    await b.close();
  }
}
const tests = await Promise.allSettled(["film/new/", "film/"].map(check));
for (const result of tests)
  if (result.status === "rejected") throw result.reason;

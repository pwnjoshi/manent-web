import { chromium } from "playwright";
import assert from "node:assert/strict";
import { script, example } from "./logic.js";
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
  p.setDefaultTimeout(8000);
  const click = (t) => p.getByText(t, { exact: true }).first().click();
  await p.goto("http://127.0.0.1:4182");
  await click("Get started");
  await p.fill("[name=email]", crypto.randomUUID() + "@example.org");
  await p.fill("[name=pass]", crypto.randomUUID());
  await click("Create account");
  await p.locator("[name=text]").first().fill("QA Club");
  await click("Create organization");
  await click("New meeting");
  await p.getByRole("button", { name: "Record now" }).click();
  assert(await p.getByText("Record meeting", { exact: true }).isDisabled());
  await p.check("#consent");
  await click("Record meeting");
  await click("Pause");
  await click("Resume");
  await p.waitForTimeout(1200);
  await click("Stop");
  await p.locator("audio").waitFor({ state: "attached" });
  p.once("dialog", (d) => d.accept());
  await p.locator("input[accept^=audio]").setInputFiles("public/sample.mp3");
  await p.waitForFunction(() => document.querySelector("audio")?.duration > 20);
  await p.locator('textarea[placeholder*="Speaker"]').fill(script);
  await click("Continue");
  await p.fill("[name=name]", "Meeting archive");
  await click("Use my own draft minutes");
  await p.locator("textarea[name=draft]").fill(example);
  await click("Review minutes");
  await p.locator(".hit").first().click();
  await p.waitForTimeout(500);
  assert((await p.locator("audio").evaluate((a) => a.currentTime)) >= 14);
  await click("Use ₹18,000");
  await click("Edit minutes");
  assert(
    (await p.locator("textarea").first().inputValue()).includes("₹18,000"),
  );
  assert.deepEqual(errors, []);
  console.log(
    "Consent, synthetic microphone, pause and resume, file upload, private player seek and correction OK",
  );
} finally {
  await b.close();
}

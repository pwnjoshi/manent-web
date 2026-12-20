import fs from "node:fs";
const dir = process.env.MEETING === "IN1009" ? "film/new/" : "film/";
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
  await p.check("#awsDual");
  const start = Date.now();
  await click("Transcribe in cloud");
  for (let i = 0; i < 180; i++) {
    await p.waitForTimeout(5000);
    const msg = await p
      .locator("details.hear [role=status]")
      .first()
      .innerText();
    console.log(msg.slice(0, 140));
    if (msg.includes("ready")) break;
    if (!/processing|upload/i.test(msg)) throw Error("cloud failure");
  }
  const text = await p
    .getByPlaceholder("[00:00] Speaker: Meeting transcript")
    .inputValue();
  assert(text.includes("Speaker "));
  fs.writeFileSync(dir + "verified.txt", text);
  fs.writeFileSync(dir + "verified.time", String((Date.now() - start) / 1000));
  await p.screenshot({ path: dir + "verified-ready.png" });
  p.setDefaultTimeout(120000);
  await click("Continue");
  await p.fill("[name=name]", "Cloud test");
  await click("Review minutes");
  await p.locator(".guided .paper").waitFor();
  assert.deepEqual(errors, []);
  console.log("Cloud browser passed", text.length);
} finally {
  await b.close();
}

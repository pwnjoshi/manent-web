import { chromium } from "playwright";
import assert from "node:assert/strict";
import { script, example } from "./logic.js";
const b = await chromium.launch({ channel: "chrome" });
try {
  const p = await b.newPage({
    viewport: { width: 1440, height: 940 },
    reducedMotion: "reduce",
  });
  const errors = [];
  p.on("pageerror", (e) => {
    errors.push(e.message);
    console.log(e.message);
  });
  p.setDefaultTimeout(5500);
  const url = process.argv[2] || "http://127.0.0.1:4183";
  const click = (t) => p.getByText(t, { exact: true }).first().click();
  const shot = async (name) => {
    await p.waitForTimeout(180);
    await p.screenshot({ path: name + ".png" });
  };
  for (const w of [1440, 390]) {
    await p.setViewportSize({ width: w, height: w === 390 ? 844 : 940 });
    await p.goto(url, { waitUntil: "networkidle" });
    await shot("start" + w);
    await click("Try a sample meeting");
    await shot("check" + w);
    assert.equal(await p.evaluate(() => document.body.scrollWidth), w);
    await p.getByLabel("Play evidence").click();
    await p.waitForTimeout(500);
    const time = await p.locator(".clip audio").evaluate((a) => a.currentTime);
    assert(time >= 14 && time < 16);
    await click("Use ₹18,000");
    await click("Undo last review");
    await click("Keep draft");
    await click("Undo last review");
    await click("Use ₹18,000");
    for (const t of [
      "Submit for approval",
      "Switch to president",
      "Approve revision",
      "Publish minutes",
    ])
      await click(t);
    await p.fill("#due", "2027-01-07");
    await click("Assign task");
    await click("View handover");
    assert.match(await p.locator(".transfer").innerText(), /18,000/);
    console.log("Guided handover passed", w);
  }
  await p.setViewportSize({ width: 1360, height: 940 });
  await p.locator("aside").getByText("Home", { exact: true }).click();
  await click("New meeting");
  await shot("choose");
  await p.getByRole("button", { name: "Use a transcript" }).click();
  await p.check("#consent");
  await p.getByPlaceholder("[00:00] Speaker: Meeting transcript").fill(script);
  await click("Continue");
  await p.fill("[name=name]", "Campus QA");
  await p.locator("summary").filter({ hasText: "Use my own draft" }).click();
  await p.fill("[name=draft]", example);
  await click("Review minutes");
  await p.getByText("Use ₹18,000").waitFor();
  await click("Tools");
  await click("Transcript");
  await p.getByPlaceholder("Search the transcript").waitFor();
  console.log("Transcript creation and advanced tools passed");
  assert.deepEqual(errors, []);
} finally {
  await b.close();
}


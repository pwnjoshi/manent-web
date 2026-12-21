import { chromium } from "playwright";
import { mkdirSync } from "node:fs";
mkdirSync("film/cut", { recursive: true });
import assert from "node:assert/strict";
const browser = await chromium.launch({ channel: "chrome" });
try {
  for (const width of [1440, 390, 320]) {
    const p = await browser.newPage({
      viewport: { width, height: width === 1440 ? 900 : 820 },
      reducedMotion: "reduce",
      deviceScaleFactor: width === 1440 ? 1.5 : 1,
    });
    p.setDefaultTimeout(4000);
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    const click = (name) =>
      p.getByRole("button", { name, exact: true }).first().click();
    const shot = async (id) => {
      await p.waitForTimeout(280);
      const w = await p.evaluate(() => document.documentElement.scrollWidth);
      assert(w <= width, id + " overflow " + w);
      if (width !== 320)
        await p.screenshot({ path: "film/cut/" + width + "-" + id + ".png" });
    };
    await p.goto(process.argv[2] || "http://127.0.0.1:4191", {
      waitUntil: "networkidle",
    });
    await shot("home");
    await click("Check the decision");
    await shot("listen");
    await click("Read transcript");
    assert.match(await p.locator("dialog").innerText(), /committee approved/);
    await click(width === 390 ? "₹25,000" : "₹18,000");
    await shot("finding");
    await click("Use ₹18,000 and continue");
    await p.getByText("Submit for approval", { exact: true }).waitFor();
    await shot("draft");
    await click("Replay meeting");
    await shot("replay");
    await p.locator("dialog .turn").nth(2).click();
    await p.waitForTimeout(200);
    assert(
      await p.locator("dialog audio").evaluate((e) => e.currentTime >= 14),
    );
    await click("Return to my work");
    await click("Undo last review");
    await click("Use ₹18,000");
    for (const [name, id] of [
      ["Submit for approval", "submit"],
      ["Switch to president", "president"],
      ["Approve revision", "approved"],
      ["Publish minutes", "publish"],
    ]) {
      await click(name);
      await shot(id);
    }
    assert.equal(await p.inputValue("#due"), "2026-12-11");
    await shot("due");
    await click("Assign task");
    await shot("task");
    await click("View handover");
    await shot("handover");
    const text = await p.locator(".transfer").innerText();
    assert.match(text, /18,000/);
    assert.doesNotMatch(text, /25,000/);
    await p.getByText("Hear the decision · 00:14").click();
    await click("Play evidence");
    await p.waitForFunction(
      () => document.querySelector(".handoffTrace audio").currentTime >= 14,
    );
    await shot("proof");
    await click("View transcript");
    await p.getByPlaceholder("Search the transcript").waitFor();
    assert.deepEqual(errors, []);
    console.log(width, "passed", text.substring(0, 250));
    if (width === 1440) {
      await p.reload({ waitUntil: "networkidle" });
      await click("Try a sample meeting");
      await shot("review");
      await click("Keep draft");
      await click("Submit for approval");
      await click("Switch to president");
      await p.getByText("Review the flagged line").waitFor();
      await shot("objection");
      await click("Request changes");
      await p
        .locator(".guided textarea")
        .fill("Please check the amount at 00:14.");
      await click("Send request");
      await shot("returned");
      assert.deepEqual(errors, []);
    }
    await p.close();
  }
} finally {
  await browser.close();
}

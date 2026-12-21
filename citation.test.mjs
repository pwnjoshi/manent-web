import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch({ channel: "chrome" });
try {
  for (const width of [300, 390, 1440]) {
    const p = await browser.newPage({
      viewport: { width, height: 800 },
      hasTouch: true,
      isMobile: width < 800,
    });
    p.setDefaultTimeout(7000);
    const tap = (name) =>
      p.getByRole("button", { name, exact: true }).first().tap();
    await p.goto(process.argv[2], { waitUntil: "networkidle" });
    await tap("Try a sample meeting");
    for (const [text, time] of [
      ["25,000", 0],
      ["printed banners", 6],
      ["approved ₹18,000", 14],
    ]) {
      if (width < 850) await tap("Go to Vidur");
      else
        await p.locator("aside").getByRole("button", { name: "Vidur" }).tap();
      await tap("What was approved for marketing?");
      const reply = await p
        .locator(".assistant article pre")
        .first()
        .innerText();
      assert.match(reply, /18,000/);
      assert.match(reply, /under review/);
      const target = p
        .locator(".assistant .source")
        .filter({ hasText: text })
        .first();
      await target.getByRole("button", { name: "Open source" }).tap();
      const hit = p.locator(".quote.hit").first();
      assert((await hit.innerText()).includes(text));
      const a = await p.locator("#player").elementHandle();
      await hit.tap();
      await p.waitForFunction(
        ([a, t]) => !a.paused && a.currentTime >= t && a.currentTime < t + 2,
        [a, time],
      );
      console.log("PLAY", width, text, await a.evaluate((a) => a.currentTime));
      await tap("History");
      assert(await a.evaluate((a) => a.paused));
    }
    await p.close();
  }
} finally {
  await browser.close();
}

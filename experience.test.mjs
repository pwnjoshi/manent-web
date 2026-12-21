import { chromium } from "playwright";
import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";
mkdirSync("film/cut", { recursive: true });
const b = await chromium.launch({ channel: "chrome" });
try {
  for (let width of [1440, 390, 320, 1024]) {
    const p = await b.newPage({
      viewport: { width, height: 900 },
      deviceScaleFactor: width === 1440 ? 1.5 : 1,
      reducedMotion: "reduce",
    });
    p.setDefaultTimeout(4800);
    const errors = [];
    p.on("pageerror", (e) => errors.push(String(e)));
    await p.addInitScript(() => {
      window.heard = new Set();
      document.addEventListener(
        "play",
        (e) => window.heard.add(e.target),
        true,
      );
    });
    const shot = async (n) => {
      await p.waitForTimeout(150);
      if (width !== 320)
        await p.screenshot({ path: "film/cut/" + width + "-" + n + ".png" });
      assert(
        await p.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
        width + " overflow " + n,
      );
    };
    const button = (name) =>
      p.getByRole("button", { name, exact: true }).first();
    const click = async (name) => button(name).click();
    const silent = async (name) => {
      await p.waitForTimeout(100);
      assert(
        await p.evaluate(() => [...heard].every((x) => x.paused)),
        name + " kept playing",
      );
    };
    const menu = async () => {
      if (width <= 850) await click("Open navigation");
    };
    const nav = async (name) => {
      await menu();
      await p
        .locator("aside")
        .getByRole("button", { name: new RegExp("^" + name) })
        .first()
        .click();
    };
    await p.goto(process.argv[2] || "http://127.0.0.1:4192", {
      waitUntil: "networkidle",
    });
    await click("Check the decision");
    await p.waitForFunction(() =>
      [...heard].some((a) => !a.paused && a.currentTime >= 14),
    );
    await click("Review the draft myself");
    await silent("skip");
    await click("Play evidence");
    await p.waitForFunction(() => [...heard].some((a) => !a.paused));
    await click("Use ₹18,000");
    await silent("correction");
    const summary = p
      .locator("summary")
      .filter({ hasText: "Hear source" })
      .first();
    await summary.click();
    await click("Play evidence");
    await p.waitForTimeout(200);
    await summary.click();
    await silent("collapse");
    await click("Replay meeting");
    await p.waitForTimeout(200);
    await click("Close replay");
    await silent("replay");
    await menu();
    await shot("rail");
    const heights = await p
      .locator("aside > button.nav")
      .evaluateAll((els) => els.map((el) => el.offsetHeight));
    assert(
      heights.length >= 6 && heights.every((h) => h === 44),
      heights.toString(),
    );
    if (width <= 850) await click("Close navigation");
    await nav("Calendar");
    await shot("calendar");
    const labels = await p
      .locator(".days button:visible,.monthAgenda button:visible")
      .evaluateAll((es) =>
        es.map((e) => [
          e.textContent,
          e.scrollWidth <= e.clientWidth + 1 &&
            e.scrollHeight <= e.clientHeight + 1,
        ]),
      );
    assert(labels.length && labels.every((l) => l[1]), JSON.stringify(labels));
    await nav("Vidur");
    await click("What was approved for marketing?");
    await p.locator(".assistant .source").first().waitFor();
    console.log(
      width,
      (await p.locator(".assistant").innerText()).slice(180, 450),
    );
    await shot("vidur");
    await nav("Handover");
    const input = p.getByLabel("Search published minutes");
    await input.fill("nonsense-no-match");
    await p.getByText("No matching minutes.").waitFor();
    await input.fill("");
    await click("View transcript");
    await p.getByPlaceholder("Search the transcript").waitFor();
    await shot("source");
    await nav("Handover");
    const dl = p.waitForEvent("download");
    await click("Export DOCX");
    assert((await dl).suggestedFilename().endsWith(".docx"));
    await nav("Meetings");
    await shot("meetings");
    await nav("Home");
    await shot("workspace");
    assert.deepEqual(errors, []);
    console.log("PASS", width, heights);
    await p.close();
  }
} finally {
  await b.close();
}

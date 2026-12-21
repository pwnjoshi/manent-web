import { chromium } from "playwright";
import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";
const browser = await chromium.launch({ channel: "chrome" });
const dir = "film/cut/" + (process.argv[3] || "phone");
mkdirSync(dir, { recursive: true });
try {
  for (const width of [300, 390, 320, 360, 375, 412, 430]) {
    const p = await browser.newPage({
      viewport: { width, height: width < 350 ? 640 : 844 },
      isMobile: true,
      hasTouch: true,
      deviceScaleFactor: 2,
    });
    p.setDefaultTimeout(9000);
    const errors = [];
    p.on("pageerror", (e) => errors.push(String(e)));
    const tap = (name) =>
      p.getByRole("button", { name, exact: true }).first().tap();
    const nav = async (name) => {
      await tap("Open navigation");
      await p
        .locator("aside")
        .getByRole("button", { name: new RegExp("^" + name) })
        .first()
        .tap();
    };
    const check = async (label) => {
      const info = await p.evaluate(() => [
        innerWidth,
        document.documentElement.scrollWidth,
        [
          ...document.querySelectorAll(
            "main button,main select,main summary,dialog[open] button",
          ),
        ]
          .filter((e) => e.offsetWidth && e.offsetHeight < 43.9)
          .map((e) => [
            e.innerText.trim().slice(0, 16) || e.ariaLabel,
            e.offsetHeight,
          ])
          .slice(0, 6),
      ]);
      assert.equal(info[0], info[1], width + " " + label + " overflow");
      assert.deepEqual(
        info[2],
        [],
        width + " " + label + " short controls " + JSON.stringify(info[2]),
      );
      if ([300, 390].includes(width))
        await p.screenshot({ path: dir + "/" + width + label + ".png" });
    };
    await p.goto(process.argv[2], { waitUntil: "networkidle" });
    await check("home");
    await tap("Check the decision");
    await tap("Read transcript");
    await check("listen");
    await tap("₹18,000");
    await check("found");
    await tap("Use ₹18,000 and continue");
    await check("draft");
    await tap("Replay meeting");
    await check("replay");
    await tap("Return to my work");
    for (const [i, s] of [
      "Submit for approval",
      "Switch to president",
      "Approve revision",
      "Publish minutes",
      "Assign task",
      "View handover",
    ].entries()) {
      await tap(s);
      await check("step" + i);
    }
    await p.getByText("Hear the decision · 00:14").tap();
    await tap("Play evidence");
    const a = await p.locator(".handoffTrace audio").elementHandle();
    await p.waitForFunction((a) => !a.paused && a.currentTime > 14.1, a);
    await a.evaluate((a) => {
      window.t0 = performance.now();
      window.events = [];
      for (let n of ["pointerdown", "click", "pause"])
        document.addEventListener(
          n,
          (e) =>
            events.push([
              n,
              e.target.closest("button")?.ariaLabel ||
                e.target.textContent.slice(0, 12),
              Math.round(performance.now() - t0),
              a.paused,
            ]),
          true,
        );
      a.onpause = () =>
        events.push(["paused", Math.round(performance.now() - t0)]);
    });
    await tap("Open navigation");
    assert(await a.evaluate((a) => a.paused), "menu left evidence playing");
    await p.locator("aside").getByRole("button", { name: "Calendar" }).tap();
    await p.locator(".month").waitFor();
    const audio = await a.evaluate((a) => [
      a.paused,
      a.isConnected,
      a.currentTime,
      window.events,
    ]);
    console.log(width, "calendar", JSON.stringify(audio));
    assert(audio[0]);
    await check("calendar");
    await tap("Next month");
    await tap("Previous month");
    const agenda = p.locator(".monthAgenda button");
    assert((await agenda.count()) > 0);
    assert(
      await agenda.evaluateAll((es) =>
        es.every(
          (e) =>
            e.scrollWidth <= e.clientWidth + 1 &&
            e.scrollHeight <= e.clientHeight + 1,
        ),
      ),
    );
    await nav("Handover");
    await p.getByText("Hear the decision · 00:14").tap();
    await tap("Play evidence");
    const clip = await p.locator(".handoffTrace audio").elementHandle();
    await p.waitForFunction((a) => !a.paused && a.currentTime > 14.1, clip);
    await tap("Go to Calendar");
    await p.locator(".month").waitFor();
    assert(await clip.evaluate((a) => a.paused), "dock left evidence playing");
    await nav("Handover");
    await tap("View transcript");
    await p.getByPlaceholder("Search the transcript").waitFor();
    await check("tabs");
    console.log(
      width,
      "tabs",
      await p
        .locator(".tabs button")
        .evaluateAll((es) =>
          es
            .map((e) => [
              e.textContent,
              e.offsetHeight,
              e.getBoundingClientRect().right.toFixed(),
              getComputedStyle(e).fontSize,
            ])
            .join("|"),
        ),
    );
    const sections = p.locator(".meetingTabs button");
    assert.equal(await sections.count(), 6);
    assert(
      await sections.evaluateAll((es) =>
        es.every(
          (e) =>
            e.offsetHeight >= 44 &&
            e.offsetWidth >= 44 &&
            parseFloat(getComputedStyle(e).fontSize) >= 15 &&
            e.scrollWidth <= e.clientWidth + 1 &&
            e.getBoundingClientRect().right <= innerWidth,
        ),
      ),
    );
    for (const section of [
      "MinuteProof",
      "Transcript",
      "Minutes",
      "Tasks",
      "History",
      "Vidur",
    ]) {
      const button = sections.filter({ hasText: section });
      await button.tap();
      assert.equal(await button.getAttribute("aria-pressed"), "true");
      await check(section);
    }
    await tap("All workspace tools");
    await tap("Close navigation");
    assert.deepEqual(errors, []);
    await p.close();
    console.log("PASS", width);
  }
} finally {
  await browser.close();
}

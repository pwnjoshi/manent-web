import { chromium } from "playwright";
import assert from "node:assert/strict";
const b = await chromium.launch({ channel: "chrome" });
try {
  const p = await b.newPage({ viewport: { width: 1280, height: 900 } });
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  p.setDefaultTimeout(7000);
  await p.goto(process.argv[2] || "http://127.0.0.1:4180");
  const click = (s) => p.getByText(s, { exact: true }).first().click();
  await click("Try a sample meeting");
  await click("Tools");
  await click("Transcript");
  await p.getByPlaceholder("Search the transcript").fill("banners");
  assert.equal(await p.locator(".quote").count(), 1);
  await click("Minutes");
  const pending = p.waitForEvent("download");
  await click("DOCX");
  const doc = await pending;
  assert.equal(doc.suggestedFilename(), "minutes.docx");
  await p.locator("aside button").filter({ hasText: "Vidur" }).click();
  await click("What was approved for marketing?");
  assert.match(await p.locator(".assistant article pre").innerText(), /18,000/);
  await click("Prepare an agenda");
  assert.match(
    await p.locator(".assistant article pre").first().innerText(),
    /Draft agenda/,
  );
  for (const n of [
    "Home",
    "Calendar",
    "Decisions",
    "Tasks",
    "Library",
    "Approvals",
    "Inbox",
    "Settings",
    "Members",
    "Handover",
  ]) {
    if (
      !(await p
        .locator("aside button")
        .filter({ hasText: n })
        .first()
        .isVisible())
    )
      await click("More tools");
    await p.locator("aside button").filter({ hasText: n }).first().click();
    await p.locator("h2").first().waitFor();
    if (n === "Tasks") await click("Board");
    if (n === "Home") await p.screenshot({ path: "home.png" });
  }
  assert.deepEqual(errors, []);
  console.log(
    "Search, DOCX, source-backed answer, agenda and workspace routes OK",
  );
} finally {
  await b.close();
}

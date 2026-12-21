import { chromium } from "playwright";
const b = await chromium.launch({ channel: "chrome", headless: true });
try {
  const p = await b.newPage({ viewport: { width: 1360, height: 940 } });
  p.setDefaultTimeout(6000);
  p.on("pageerror", (e) => console.log(e.message));
  p.on("response", async (r) => {
    if (r.url().endsWith("/api"))
      console.log(
        "api",
        r.status(),
        r.ok() ? "" : (await r.text()).slice(0, 180),
      );
  });
  const url = process.argv[2] || "http://127.0.0.1:4174";
  await p.goto(url);
  await p.waitForTimeout(750);
  await p.screenshot({ path: "landing.png" });
  const click = (t) => p.getByText(t, { exact: true }).first().click();
  await click("Try a sample meeting");
  await p.screenshot({ path: "review.png" });
  await p.locator(".hit").first().click();
  await p.waitForTimeout(400);
  const time = await p
    .locator(".clip audio")
    .first()
    .evaluate((a) => a.currentTime);
  console.log("audio", time);
  if (time < 14 || time > 16) throw Error("Evidence playback at " + time);
  for (const t of [
    "Use ₹18,000",
    "Submit for approval",
    "Switch to president",
    "Approve revision",
    "Publish minutes",
  ])
    await click(t);
  await p.fill("#due", "2027-01-10");
  await click("Assign task");
  await click("View handover");
  if (!(await p.locator(".transfer").innerText()).includes("₹18,000"))
    throw Error("handover");
  console.log("handover ok");
  await p.setViewportSize({ width: 390, height: 844 });
  await p.goto(url);
  await click("Try a sample meeting");
  console.log(
    "mobile width",
    await p.evaluate(() => document.body.scrollWidth),
  );
  await p.screenshot({ path: "mobile.png" });
  await p.setViewportSize({ width: 1360, height: 940 });
  await p.goto(url);
  if (!process.argv[2]) {
    await click("Get started");
    await p.fill("[name=email]", crypto.randomUUID() + "@example.org");
    await p.fill("[name=pass]", crypto.randomUUID());
    await click("Create account");
    await p.locator("input").first().fill("Club");
    await click("Create organization");
    await click("New meeting");
    await p.getByRole("button", { name: "Schedule for later" }).click();
    await p.fill("[name=name]", "Test meeting");
    await click("Schedule meeting");
    await p.getByText("Test meeting", { exact: true }).waitFor();
    console.log("created meeting");
  }
} finally {
  await b.close();
}

import { chromium } from "playwright";
const b = await chromium.launch({ channel: "chrome" });
try {
  const p = await b.newPage({ reducedMotion: "reduce" });
  p.on("pageerror", (e) => console.log(e.message));
  for (const width of [1440, 390]) {
    await p.setViewportSize({ width, height: width === 390 ? 850 : 960 });
    await p.goto(process.argv[2] || "http://127.0.0.1:4176", {
      waitUntil: "networkidle",
    });
    await p.screenshot({ path: width + ".png", fullPage: true });
    await p.getByRole("button", { name: "Play evidence", exact: true }).click();
    await p.waitForTimeout(500);
    console.log(
      width,
      await p.locator(".audioNote audio").evaluate((a) => a.currentTime),
    );
  }
} finally {
  await b.close();
}

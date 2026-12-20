import { chromium } from "playwright";
import { spawn } from "node:child_process";
import { mkdirSync, readFileSync } from "node:fs";
import { once } from "node:events";
mkdirSync("film", { recursive: true });
const b = await chromium.launch({ channel: "chrome" });
try {
  const p = await b.newPage({
    viewport: { width: 1440, height: 1000 },
    reducedMotion: "reduce",
  });
  await p.goto("https://preview-3fym--manent.amplify.app", {
    waitUntil: "networkidle",
  });
  await p.evaluate(() => {
    const c = document.createElement("div");
    c.id = "marker";
    c.style.cssText =
      "position:fixed;top:0;left:0;transition:transform .35s;pointer-events:none;z-index:200;width:20px;height:20px;border:3px solid white;box-shadow:0 0 0 6px #7045dc42;background:#7349dd;border-radius:50%;transform:translate(-40px,-40px)";
    document.body.append(c);
  });
  const sizes = JSON.parse(
    readFileSync("film/times.json", "utf8").replace(/^\uFEFF/, ""),
  );
  const f = spawn(
    "ffmpeg",
    [
      "-y",
      "-loglevel",
      "error",
      "-f",
      "image2pipe",
      "-vcodec",
      "mjpeg",
      "-framerate",
      "10",
      "-i",
      "pipe:0",
      "-c:v",
      "libx264",
      "-preset",
      "veryfast",
      "-crf",
      "16",
      "-pix_fmt",
      "yuv420p",
      "film/raw.mp4",
    ],
    { stdio: ["pipe", "ignore", "inherit"] },
  );
  const end = once(f, "close");
  async function frames(n) {
    let frame;
    for (let i = 0; i < n; i++) {
      if (i < 12 || i % 8 === 0)
        frame = await p.screenshot({ type: "jpeg", quality: 93 });
      if (!f.stdin.write(frame)) await once(f.stdin, "drain");
    }
  }
  const by = (t) => p.getByText(t, { exact: true }).first();
  const scenes = [
    by("Try a sample meeting"),
    p.locator(".hit").first(),
    by("Use ₹18,000"),
    by("Submit for approval"),
    by("Switch to president"),
    by("Approve revision"),
    by("Publish minutes"),
    by("Assign task"),
    by("View handover"),
    null,
  ];
  try {
    for (let i = 0; i < scenes.length; i++) {
      const l = scenes[i],
        n = Math.round(sizes[i] * 10);
      if (i === 7) {
        await p.fill("#due", "2027-01-10");
        await p.selectOption("#owner", "asha@example.org");
      }
      if (i === 8 || i === 9)
        await p.evaluate(() =>
          window.scrollTo({ top: 0, behavior: "instant" }),
        );
      if (!l) {
        await frames(n);
        continue;
      }
      await l.scrollIntoViewIfNeeded();
      const r = await l.boundingBox();
      await frames(n - 11);
      await p.evaluate(
        ({ x, y }) =>
          (document.getElementById("marker").style.transform =
            "translate(" + x + "px," + y + "px)"),
        { x: r.x + r.width * 0.84 - 10, y: r.y + r.height * 0.6 - 10 },
      );
      await frames(8);
      await l.click();
      await frames(3);
      console.log("Captured", i);
    }
  } finally {
    f.stdin.end();
    await end;
  }
} finally {
  await b.close();
}

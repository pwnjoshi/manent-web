import { chromium } from "playwright";
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
const words = Array.from("ABCD")
  .flatMap((c) =>
    [
      ...readFileSync(
        "film/words/EN2006a." + c + ".words.xml",
        "latin1",
      ).matchAll(/<w .*?starttime="([\d.]+)"[^>]*>([^<]+)/g),
    ].map((x) => ({ c, t: Number(x[1]), w: x[2].replaceAll("&#39;", "'") })),
  )
  .sort((a, b) => a.t - b.t);
const turns = [];
for (const x of words) {
  let a = turns.at(-1);
  if (!a || a.c !== x.c || x.t - a.t > 12) turns.push({ ...x });
  else a.w += " " + x.w;
}
const transcript = turns
  .map(
    (x) =>
      "[" +
      new Date(x.t * 1000).toISOString().slice(11, 19) +
      "] " +
      x.c +
      ": " +
      x.w,
  )
  .join("\n");
assert.equal(new Set(words.map((x) => x.c)).size, 4);
console.log(words.length, turns.length, transcript.length);
const b = await chromium.launch({ channel: "chrome" });
try {
  const p = await b.newPage();
  p.on("pageerror", (e) => console.error(e.message));
  p.setDefaultTimeout(25000);
  const click = (t) => p.getByText(t, { exact: true }).first().click();
  await p.goto(process.argv[2] || "http://127.0.0.1:4191");
  await click("Try a sample meeting");
  await p.locator("aside button").filter({ hasText: "Meetings" }).click();
  await click("New meeting");
  await p.getByRole("button", { name: "Upload a recording" }).click();
  await p.check("#consent");
  await p
    .locator("input[accept^=audio]")
    .first()
    .setInputFiles("film/full.mp3");
  await p.waitForFunction(() =>
    [...document.querySelectorAll("audio")].some((a) => a.duration > 3524),
  );
  await p
    .locator("input[accept*=vtt]")
    .first()
    .setInputFiles({
      name: "minutes.txt",
      mimeType: "text/plain",
      buffer: Buffer.from(transcript),
    });
  console.log("Loaded media");
  await click("Continue");
  await p.fill("[name=name]", "AMI EN2006a");
  await click("Use my own draft minutes");
  await p.fill(
    "[name=draft]",
    "The group discussed absorption features in a spectrum.",
  );
  console.log("Imported transcript");
  await click("Review minutes");
  await p.locator(".paper").first().waitFor();
  for (let i = 0; i < 60; i++) {
    const button = p.getByText("Keep draft", { exact: true });
    if (!(await button.count())) break;
    await button.click();
  }
  console.log((await p.locator("main").innerText()).slice(0, 240));
  await click("Submit for approval");
  await click("Switch to president");
  for (
    let i = 0;
    i < 60 && (await p.getByText("Continue review", { exact: true }).count());
    i++
  )
    await click("Continue review");
  await click("Approve revision");
  await click("Publish minutes");
  await click("Add a task");
  await p.fill("#job", "Check annotations for absorption");
  await p.selectOption("#owner", "asha@example.org");
  await p.fill("#due", "2027-01-07");
  await click("Assign task");
  await click("View handover");
  assert.match(
    await p.locator("pre").innerText(),
    /Check annotations for absorption/,
  );
  console.log(
    "Full four-speaker AMI recording, reference transcript, officer review, publication, task and handover passed",
  );
} finally {
  await b.close();
}

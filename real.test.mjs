import assert from "node:assert/strict";
import { chromium } from "playwright";
const b = await chromium.launch({ channel: "chrome" });
try {
  const p = await b.newPage();
  p.setDefaultTimeout(240000);
  p.on("pageerror", (e) => console.log(e.message));
  p.on("requestfailed", (r) => console.log(r.url().slice(0, 100), r.failure()));
  p.on("console", (m) => {
    if (m.type() === "error") console.log(m.text().slice(0, 150));
  });
  const click = (t) => p.getByText(t, { exact: true }).first().click();
  await p.goto(process.argv[2] || "http://127.0.0.1:4175");
  await click("Try a sample meeting");
  await p.locator("aside button").filter({ hasText: "Meetings" }).click();
  await click("New meeting");
  await p.getByRole("button", { name: "Upload a recording" }).click();
  await p.locator("#consent").check();
  await p
    .locator("input[accept^=audio]")
    .first()
    .setInputFiles("film/team.wav");
  p.on("dialog", (d) => d.accept());
  await p.check("#speakers");
  await click("Transcribe on device");
  await p.getByText("Transcribe on device", { exact: true }).waitFor();
  const transcript = await p.locator("textarea").last().inputValue();
  console.log(transcript);
  (await import("node:fs")).writeFileSync("film/result.txt", transcript);
  if (!transcript.includes("Speaker")) throw Error("No speaker labels");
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
    "AMI excerpt, automatic transcription, officer review, publication, task and handover passed",
  );
} finally {
  await b.close();
}

import { chromium } from "playwright";
const b = await chromium.launch({ channel: "chrome" });
try {
  const p = await b.newPage();
  p.setDefaultTimeout(480000);
  p.on("pageerror", (e) => console.log(e.message));
  p.on("requestfailed", (r) => console.log(r.url().slice(0, 100), r.failure()));
  p.on("console", (m) => {
    if (m.type() === "error") console.log(m.text().slice(0, 150));
  });
  const click = (t) => p.getByText(t, { exact: true }).first().click();
  await p.goto("http://127.0.0.1:4194");
  await click("Try a sample meeting");
  await click("Vidur");
  await p.locator("input").first().fill("What was the marketing budget?");
  await click("Semantic search");
  await p.locator(".assistant article").first().waitFor();
  console.log((await p.locator("main").innerText()).slice(0, 440));
  await p.locator("aside button").filter({ hasText: "Meetings" }).click();
  await click("New meeting");
  await p.getByRole("button", { name: "Upload a recording" }).click();
  await p.locator("#consent").check();
  await p
    .locator("input[accept^=audio]")
    .first()
    .setInputFiles("public/sample.mp3");
  p.on("dialog", (d) => d.accept());
  await p.check("#speakers");
  await click("Transcribe on device");
  await p.getByText("Transcribe on device", { exact: true }).waitFor();
  const transcript = await p.locator("textarea").last().inputValue();
  console.log(transcript);
  if (!transcript.includes("Speaker")) throw Error("No speaker labels");
} finally {
  await b.close();
}



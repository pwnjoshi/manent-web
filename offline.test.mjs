import { chromium } from "playwright";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const b = await chromium.launch({ channel: "chrome" });
try {
  const p = await b.newPage();
  p.setDefaultTimeout(8000);
  await p.goto(process.argv[2] || "http://127.0.0.1:4181/", {
    waitUntil: "networkidle",
  });
  await p.evaluate(() => navigator.serviceWorker.ready.then(() => true));
  await p.reload({ waitUntil: "networkidle" });
  await p.context().setOffline(true);
  await p.reload();
  await p.getByText("Offline notes", { exact: true }).first().click();
  const notes = p.getByRole("textbox", { name: "Offline notes" });
  await notes.fill("confidential offline fixture");
  await p.locator("summary").click();
  const pass = p.locator("input[type=password]"),
    password = crypto.randomUUID();
  await pass.fill(password);
  const wait = p.waitForEvent("download");
  await p.getByText("Download encrypted file").click();
  const file = await (await wait).path();
  assert(!readFileSync(file).includes("confidential"));
  await notes.fill("");
  await pass.fill(password);
  await p.locator("input[type=file]").setInputFiles(file);
  await p.waitForFunction(
    () =>
      document.querySelector("textarea").value ===
      "confidential offline fixture",
  );
  console.log("Offline reload, file encryption and round trip OK");
} finally {
  await b.close();
}

import { chromium } from "playwright";
import { readFileSync, writeFileSync } from "node:fs";
import assert from "node:assert/strict";
import { minutes, verify } from "./logic.js";
const engine = "web";

const url = process.argv[3] || "http://127.0.0.1:4198";
const b=await chromium.launchPersistentContext("film/new/inspect3",{channel:"chrome",headless:true,viewport:{width:1440,height:960}});const p=await b.newPage()
p.on("dialog",d=>d.accept())
p.on("requestfailed",r=>console.log("request",r.url().slice(0,100),r.failure()))
p.on("console",m=>{if(m.type()==="error")console.log(m.text().slice(0,190))})
p.setDefaultTimeout(10000);
const errors = [];
p.on("pageerror", (x) => errors.push(x.message));
const exact = (t) => p.getByText(t, { exact: true }).first();
const click = (t) => exact(t).click();
try {
  await p.goto(url);
  await click("Try a sample meeting");
  await p.locator("aside button").filter({ hasText: "Meetings" }).click();
  await click("New meeting");
  await p.getByRole("button", { name: "Upload a recording" }).click();
  await p.check("#consent");
  await p
    .locator("input[accept^=audio]")
    .first()
    .setInputFiles(engine === "smoke" ? "film/new/team.wav" : "film/new/full.mp3");
await p.waitForTimeout(1600);console.log(await p.locator("audio").evaluateAll(els=>els.map(x=>x.duration))); console.log((await p.locator("main").innerText()).slice(-530));await p.locator("#precision").click();console.log("first",await p.locator("#precision").isChecked());await p.locator("#speakers").click();console.log("second");await p.fill("#voiceCount","4");console.log((await p.locator("main").innerText()).slice(-600));console.log(await exact("Transcribe on device").isEnabled())}finally{await b.close()}



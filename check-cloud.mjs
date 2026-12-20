import { createServerAdmin } from "@aws-amplifygen3/auth-js/server";
import { chromium } from "playwright";
const url = process.env.AMPLIFY_BACKEND_URL;
if (!url) throw Error("No backend URL");
const admin = createServerAdmin({ baseUrl: url + "/auth" });
const email = "preview-" + crypto.randomUUID() + "@example.invalid",
  password = "Test!" + crypto.randomUUID();
const { data, error } = await admin.createUser({
  email,
  password,
  name: "Manent QA",
});
if (error) throw Error(error.message);
const b = await chromium.launch({ channel: "chrome" });
try {
  const p = await b.newPage();
  p.setDefaultTimeout(17000);
  p.on("pageerror", (e) => console.log(e.message));
  p.on("response", async (r) => {
    if (!r.ok())
      console.log(r.status(), new URL(r.url()).pathname.slice(0, 60));
  });
  const click = (t) => p.getByText(t, { exact: true }).first().click();
  await p.goto(process.argv[2]);
  await click("Sign in");
  await p.fill("[name=email]", email);
  await p.fill("[name=pass]", password);
  await click("Sign in");
  await p.waitForTimeout(3500);
  console.log((await p.locator("body").innerText()).slice(0, 180));
  await p.locator("[name=text]").first().fill("Preview QA");
  await click("Create organization");
  await p.waitForTimeout(2500);
  console.log((await p.locator("body").innerText()).slice(0, 120));
  await click("New meeting");
  await p.fill("[name=name]", "Preview meeting");
  await click("Create meeting");
  await p.getByText("Preview meeting", { exact: true }).waitFor();
  console.log("Cloud account and meeting OK");
} finally {
  await b.close();
}

import { minutes } from "./logic.js";
import assert from "node:assert/strict";
import { chromium } from "playwright";
import { readFileSync } from "node:fs";
const browser = await chromium.launch({ channel: "chrome" });
const url = process.argv[2] || "http://127.0.0.1:4178";
async function account(label) {
  const p = await browser.newPage();
  await p.goto(url);
  const email = label + crypto.randomUUID() + "@example.invalid",
    password = "Qa!" + crypto.randomUUID();
  const api = (a) =>
    p.evaluate(
      async (a) =>
        await (
          await fetch("/api", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(a),
          })
        ).json(),
      a,
    );
  if (process.env.AMPLIFY_BACKEND_URL) {
    const { createServerAdmin } =
      await import("@aws-amplifygen3/auth-js/server");
    const admin = createServerAdmin({
      baseUrl: process.env.AMPLIFY_BACKEND_URL + "/auth",
    });
    const { error } = await admin.createUser({
      email,
      password,
      name: "Manent test " + label,
    });
    if (error) throw Error(error.message);
    await p.getByText("Sign in", { exact: true }).first().click();
    await p.fill("[name=email]", email);
    await p.fill("[name=pass]", password);
    await p.getByText("Sign in", { exact: true }).first().click();
    await p.locator("input[name=text]").first().waitFor();
  } else {
    assert.equal((await api({ op: "register", email, password })).who, email);
  }
  return { api, email, p };
}
try {
  const president = await account("chair"),
    sec = await account("secretary");
  const id = crypto.randomUUID();
  let o = (await president.api({ op: "newOrg", data: "Test campus" })).orgs[0];
  const act = async (user, op, data, meeting = id) => {
    const r = await user.api({ op, data, id: meeting, org: o.id, rev: o.rev });
    if (r.error) throw Error(op + " " + r.error);
    o = r.orgs[0];
  };
  await act(president, "invite", "Secretary", null);
  o = (await sec.api({ op: "join", data: o.invites[0].code })).orgs[0];
  assert.equal(o.members[sec.email], "Secretary");
  console.log("Membership OK");
  const full =
    process.env.MANENT_FULL_TEST === "1" &&
    /^http:\/\/127\.0\.0\.1:4178$/.test(url);
  const t = full
    ? readFileSync("film/after.txt", "utf8")
    : "[00:14] Meera: Approved ₹18,000 for marketing.";
  const sample = readFileSync(
    full ? "film/full.mp3" : "public/sample.mp3",
  ).toString("base64");
  const size = full ? 524288 : 64000;
  const parts = Math.ceil(sample.length / size);
  const input = {
    title: "Media test",
    id,
    stage: "Draft",
    date: "2026-12-12",
    t,
    draft: minutes(t),
    media: { type: "audio/mpeg", parts },
    agenda: "",
    participants: [president.email],
    private: true,
    consent: true,
  };
  await act(sec, "create", input);
  const media = { org: o.id, id };
  for (let part = 0; part < parts; part++) {
    const payload = sample.slice(size * part, size * (part + 1));
    const sent = await sec.api({ ...media, op: "putMedia", part, payload });
    assert(!sent.error, sent.error);
    const got = await president.api({ ...media, op: "getMedia", part });
    assert(!got.error, got.error);
    assert.equal(got.payload === payload, true);
  }
  assert.equal(o.meetings[0].t, t);
  console.log("Private media round trip OK", parts, t.length);
  await act(sec, "submit");
  const bad = await sec.api({ ...media, op: "approve", rev: o.rev });
  assert(bad.error);
  const missingNote = await president.api({
    ...media,
    op: "approve",
    rev: o.rev,
  });
  assert.match(missingNote.error, /Secretary verification required/);
  const verification = "Checked amount against chair confirmation at 00:14.";
  await act(sec, "attest", {
    verification,
    reviewId: o.meetings[0].reviewId,
    resolved: [],
  });
  await act(president, "approve");
  assert.equal(o.meetings[0].versions.at(-1).verification, verification);
  console.log("Blocked undocumented approval and retained the reviewer note");
  await act(president, "publish");
  await act(president, "assign", {
    owner: sec.email,
    title: "Schedule handover",
    due: "2027-01-04",
  });
  await act(sec, "task", o.meetings[0].tasks[0].id);
  assert(o.meetings[0].tasks[0].done);
  await act(president, "purge");
  const missing = await president.api({ ...media, op: "getMedia", part: 0 });
  assert(missing.error);
  assert.equal(o.meetings[0].versions[0].draft, input.draft);
  console.log("Approval separation, task and purge OK");
} finally {
  await browser.close();
}

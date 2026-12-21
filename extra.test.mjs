import { test } from "node:test";
import assert from "node:assert/strict";
import { fromProvider } from "./providers.mjs";
import { apply, create, view } from "./state.js";
import { mediaPermission, splitAudio } from "./media.js";
import { sample } from "./logic.js";
const env = {
  GOOGLE_CLIENT_ID: "fixture",
  GOOGLE_CLIENT_SECRET: "secret",
  ZOOM_CLIENT_ID: "fixture",
  ZOOM_CLIENT_SECRET: "secret",
  MANENT_ORIGIN: "https://example.org",
};
const respond = (data) => new Response(JSON.stringify(data));
test("Meet authorization and timestamp conversion", async () => {
  const params = {
    provider: "Google",
    verifier: "unit-test",
    state: "expected",
    meeting: "abc-defg-hij",
  };
  const auth = await fromProvider({ ...params, op: "connect" }, null, env);
  assert.equal(new URL(auth.url).searchParams.get("state"), "expected");
  const fixtures = [
    { access_token: "fixture" },
    {
      conferenceRecords: [
        { name: "conferenceRecords/c", startTime: "2026-12-01T10:03:00Z" },
      ],
    },
    { transcripts: [{ name: "conferenceRecords/c/transcripts/t" }] },
    {
      transcriptEntries: [
        { text: "Test", participant: "a", startTime: "2026-12-01T10:03:07Z" },
      ],
    },
  ];
  const result = await fromProvider(
    { ...params, op: "providerImport", code: "fixture" },
    async () => respond(fixtures.shift()),
    env,
  );
  assert.equal(result.transcript, "[00:00:07] Speaker 1: Test");
});
test("Zoom VTT import preserves speaker", async () => {
  const data = [
    respond({ access_token: "test" }),
    respond({
      recording_files: [
        { file_type: "TRANSCRIPT", download_url: "https://zoom.us/test" },
      ],
    }),
    new Response(
      "WEBVTT\n\n1\n00:00:10.100 --> 00:00:11.101\n<v Asha>Confirmed</v>",
    ),
  ];
  const result = await fromProvider(
    { provider: "Zoom", code: "fixture", meeting: "123456789" },
    async () => data.shift(),
    env,
  );
  assert.equal(result.transcript, "[00:00:10] Asha: Confirmed");
});
test("workspace membership alone does not grant access to audio", () => {
  const o = create("club", "p");
  o.members.s = "Secretary";
  o.members.m = "Member";
  const [m, parts] = splitAudio({
    ...sample()[0],
    audio: "data:audio/webm;codecs=opus;base64," + "A".repeat(524292),
  });
  assert.equal(parts.length, 2);
  apply(o, "s", { op: "create", data: m });
  const a = { op: "getMedia", id: m.id, part: 0 };
  assert.throws(() => mediaPermission(o, "m", a));
  assert.throws(() => mediaPermission(o, "stranger", a));
  mediaPermission(o, "p", a);
  assert.throws(() => mediaPermission(o, "p", { ...a, part: 2 }));
  m.created = "2020-01-01";
  assert.throws(() => mediaPermission(o, "p", a));
});
test("published record survives a private edit and is separate from the new draft", () => {
  const o = create("club", "p");
  o.members.s = "Secretary";
  o.members.m = "Member";
  const m = sample()[0],
    old = m.draft;
  apply(o, "s", { op: "create", data: m });
  for (const [who, op] of [
    ["s", "submit"],
    ["s", "attest"],
    ["p", "approve"],
    ["p", "publish"],
    ["s", "revise"],
  ])
    apply(o, who, {
      op,
      id: m.id,
      data:
        op === "attest"
          ? {
              verification: "Confirmed separately with the treasurer.",
              reviewId: m.reviewId,
              resolved: [old.split("\n")[0]],
            }
          : undefined,
    });
  apply(o, "s", {
    op: "save",
    id: m.id,
    data: { draft: "private changes", t: m.t },
  });
  const r = view(o, "m").meetings[0];
  assert.equal(r.draft, old);
  assert.equal(r.t, "");
  assert.equal(r.restricted, true);
});
import { verify, actions } from "./logic.js";
test("preserve unlabelled action statements", () =>
  assert.deepEqual(actions("[00:00:21] I will book the hall."), [
    "I will book the hall.",
  ]));
test("wrong owner has a source-backed correction", () => {
  const r = verify(
    "[00:03] Asha: I will call the vendor.",
    "Tara will call the vendor.",
  )[0];
  assert.equal(r.status, "Contradicted");
  assert.equal(r.fix, "Asha will call the vendor.");
});
test("Hindi amount mismatch links back to original", () => {
  assert.equal(
    verify(
      "समिति ने प्रचार के लिए ₹18,000 मंजूर किए।",
      "समिति ने प्रचार के लिए ₹25,000 मंजूर किए।",
    )[0].status,
    "Contradicted",
  );
});
test("retained claims stay reviewable, and changes can be undone", () => {
  const o = create("Club", "chair");
  o.members.sec = "Secretary";
  const m = sample()[0];
  apply(o, "sec", { op: "create", data: m });
  const id = m.id,
    claim = m.draft.split("\n")[0];
  apply(o, "sec", { id, op: "keep", data: claim });
  assert.deepEqual(m.kept, [claim]);
  apply(o, "sec", { id, op: "undo" });
  assert.deepEqual(m.kept, []);
  apply(o, "sec", { id, op: "correct", data: { claim, draft: "Updated" } });
  assert.equal(m.draft, "Updated");
  apply(o, "sec", { id, op: "undo" });
  assert(m.draft.includes(claim));
  apply(o, "sec", { id, op: "submit" });
  assert.throws(() => apply(o, "sec", { id, op: "undo" }));
});
test("starting a scheduled recording preserves the audience and meeting ID", () => {
  const o = create("club", "p");
  o.members.s = "Secretary";
  const m = {
    ...sample()[0],
    t: "",
    draft: "",
    sample: false,
    private: true,
    participants: ["p"],
    scheduled: true,
  };
  apply(o, "s", { op: "create", data: m });
  const data = {
    ...m,
    scheduled: false,
    private: false,
    t: "Recorded agenda",
    participants: [],
  };
  apply(o, "s", { op: "begin", data, id: m.id });
  assert.equal(o.meetings.length, 1);
  assert.equal(m.private, true);
  assert.equal(m.t, "Recorded agenda");
  assert.deepEqual(m.participants, ["p", "s"]);
  assert.throws(() => apply(o, "s", { op: "begin", data, id: m.id }));
});
import { minutes } from "./logic.js";
import { pairedTranscript } from "./companion.js";
import { createHash } from "node:crypto";
test("an automatic draft cannot corroborate its own uncertain audio", () => {
  const t =
    "[00:03] Speaker 2: [Review audio] The group approved the summer retreat.";
  assert.equal(verify(t, minutes(t))[0].status, "Check audio");
});
test("currency disagreement across nearby turns requires listening", () => {
  const t =
    "[00:01] Speaker 1: What about 18,000 rupees?\n[00:14] Speaker 2: The group approved $18,000 for marketing.";
  const [finding] = verify(t, minutes(t));
  assert.equal(finding.status, "Check currency");
  assert.equal(finding.fix, "");
});
test("recording checksum rejects the wrong companion transcript", async () => {
  const sha256 = createHash("sha256").update("one").digest("hex");
  const file = new Blob([
    JSON.stringify({ sha256, format: "manent-audio-v1", transcript: "yes" }),
  ]);
  assert.equal(await pairedTranscript(file, "data:text/plain,one"), "yes");
  await assert.rejects(pairedTranscript(file, "data:text/plain,two"), /match/);
});

test("discussion questions stay questions when no decision is recorded", () => {
  const t =
    "[00:12] Speaker 1: What were the testing requirements for our prototype?\n[00:21] Speaker 2: We probably should review that.\n[00:23] Speaker 1: The weather will change soon.";
  const draft = minutes(t);
  assert.match(draft, /^Question raised/);
  assert.equal(actions(draft).length, 0);
  assert.equal(verify(t, draft)[0].status, "Supported");
  assert.equal(
    verify(t, draft.replace("testing", "fake"))[0].status,
    "Insufficient evidence",
  );
});
test("a decision questioned nearby still needs a reviewer", () => {
  const t =
    "[00:02] Speaker 1: Have we agreed on this?\n[00:07] Speaker 2: We agreed to reserve the hall.";
  assert.equal(verify(t, minutes(t))[0].status, "Check context");
});
test("automatic speaker numbers cannot confirm ownership", () => {
  const t = "[00:02] Speaker 1: I will book the hall.";
  assert.equal(verify(t, minutes(t))[0].status, "Confirm speaker");
});
import { coverage } from "./coverage.js";
test("sections count draft references and exclude missing claims", () => {
  const t =
    "[00:01] Speaker 1: The group approved the event.\n[00:10:00] Speaker 2: We should consult the hall manager.";
  const m = minutes(t);
  assert.deepEqual(
    coverage(t, verify(t, m)).map((c) => c.references),
    [1, 0],
  );
  const note = "Discussion [00:10:00] We should consult the hall manager.";
  assert.deepEqual(
    coverage(t, verify(t, m + "\n" + note)).map((c) => c.references),
    [1, 1],
  );
  assert.equal(
    verify(t, note.replace("hall", "catering"))[0].status,
    "Insufficient evidence",
  );
  assert.deepEqual(
    coverage(t, verify(t, "")).map((c) => c.references),
    [0, 0],
  );
});

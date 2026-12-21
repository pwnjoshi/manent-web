import { test } from "node:test";
import assert from "node:assert/strict";
import { speech } from "./speech-api.mjs";
import { renderCloud } from "./cloud-text.js";
test("cloud speaker changes, uncertainty, punctuation", () => {
  const word = (content, start, sp, confidence) => ({
    type: "pronunciation",
    speaker_label: "spk_" + sp,
    start_time: start,
    end_time: start + 0.4,
    alternatives: [{ content, confidence }],
  });
  assert.equal(
    renderCloud([
      word("Maybe", 1, 0, 0.2),
      { type: "punctuation", alternatives: [{ content: "?" }] },
      word("Yes", 2, 1, 0.99),
    ]),
    "[00:00:01] Speaker 1: [Review audio] Maybe?\n[00:00:02] Speaker 2: Yes",
  );
  assert.throws(() => renderCloud([]));
});
test("officer, consent, format and size are mandatory before cloud upload", async () => {
  process.env.BUCKET_NAME = "test";
  const req = { op: "speechStart", size: 200, format: "mp3", consent: true };
  await assert.rejects(
    speech(req, "u", { members: { u: "Member" } }),
    /officer/,
  );
  for (const a of [
    { consent: false },
    { size: 1e9 },
    { format: "exe" },
    { op: "speechStatus", ticket: "bad" },
  ])
    await assert.rejects(
      speech({ ...req, ...a }, "u", { members: { u: "Secretary" } }),
    );
});
import { combine } from "./cloud-combine.js";
test("cross-check remaps speakers, recovers missing turns, and marks disagreements", () => {
  const word = (t, sp, content) => ({
    type: "pronunciation",
    speaker_label: "spk_" + sp,
    start_time: t,
    end_time: t + 0.4,
    alternatives: [{ content, confidence: "0.99" }],
  });
  const a = [word(1, 0, "One"), word(3, 1, "Three")];
  const b = [word(1, 1, "One"), word(2, 0, "Two"), word(3, 0, "Three")];
  assert.equal(
    renderCloud(combine(a, b)),
    "[00:00:01] Speaker 1: One\n[00:00:02] Speaker 2: [Review audio] Two Three",
  );
  assert.equal(renderCloud(combine(a, a)), renderCloud(a));
  assert.equal(renderCloud(combine(a, [])), renderCloud(a));
});
import { stretch } from "./speech-copy.js";
import { rescale } from "./cloud-combine.js";
test("second pass preserves the original clock", () => {
  const wav = stretch(new Float32Array(16000));
  assert.equal(
    new DataView(wav).getUint32(40, true),
    2 * Math.ceil(16000 / 0.85),
  );
  assert.equal(
    rescale([{ type: "pronunciation", start_time: 10, end_time: 20 }])[0]
      .start_time,
    8.5,
  );
});
import { compact, recover } from "./selective.js";
test("selective pass skips silence, respects budget and keeps the source clock", () => {
  const samples = new Float32Array(16000 * 30);
  assert.equal(compact(samples, []), null);
  for (let i = 0; i < samples.length; i++)
    if (i % 32000 < 9000) samples[i] = Math.sin(i * 0.13) * 0.1;
  const pack = compact(samples, []);
  assert(pack && pack.seconds <= 6);
  const w = pack.windows[0];
  const result = recover(
    [],
    [
      {
        type: "pronunciation",
        speaker_label: "spk_0",
        alternatives: [{ content: "Yes", confidence: "0.99" }],
        start_time: (w.at + 0.1) / 0.85,
        end_time: (w.at + 0.3) / 0.85,
      },
    ],
    pack.windows,
  );
  assert.equal(result.count, 1);
  assert(result.text.includes("[Review audio] Yes"));
  assert(!result.text.includes("Speaker"));
});
import { estimateSpeech, reserveEstimate } from "./speech-budget.js";
test("Batch estimates round each pass separately and reserve overhead", async () => {
  assert.equal(estimateSpeech(1), 15);
  assert.equal(estimateSpeech(1256.38), 1257);
  for (const seconds of [0, NaN, undefined, Infinity, -1])
    assert.equal(estimateSpeech(seconds), Infinity);
  let spent = 0;
  const ledger = {
    read: async () => ({ spent, version: String(spent) }),
    write: async (value, version) => {
      if (String(spent) !== version) return false;
      spent = value;
      return true;
    },
  };
  assert.equal(await reserveEstimate({ ...ledger, seconds: 1256.38 }), 1257);
  assert.equal(await reserveEstimate({ ...ledger, seconds: 251 }), 1508);
  await assert.rejects(
    reserveEstimate({ ...ledger, seconds: 1500 }),
    /allowance/,
  );
  assert.equal(spent, 1508);
  await assert.rejects(
    reserveEstimate({ ...ledger, seconds: 3525.7 }),
    /allowance/,
  );
  await assert.rejects(
    reserveEstimate({ ...ledger, seconds: 2, dual: true }),
    /duration/,
  );
  assert.equal(
    await reserveEstimate({
      ...ledger,
      seconds: 1477,
      dual: true,
      secondSeconds: 2,
    }),
    3000,
  );
  await assert.rejects(reserveEstimate({ ...ledger, seconds: 1 }), /allowance/);
});
test("Two overlapping tabs cannot reserve the same remaining allowance", async () => {
  let spent = 2000;
  const request = () =>
    reserveEstimate({
      seconds: 700,
      read: async () => ({ spent, version: String(spent) }),
      write: async (value, version) => {
        if (String(spent) !== version) return false;
        spent = value;
        return true;
      },
    });
  const results = await Promise.allSettled([request(), request()]);
  assert.equal(results.filter((r) => r.status === "fulfilled").length, 1);
  assert.equal(spent, 2700);
});
test("Speech API rejects unknown or over-budget duration before storage", async () => {
  const prior = process.env.BUCKET_NAME;
  process.env.BUCKET_NAME = "test-only";
  try {
    const request = {
      op: "speechStart",
      format: "mp3",
      consent: true,
      size: 200,
      recordingKey: "a".repeat(64),
    };
    for (const seconds of [0, undefined, 3526]) {
      await assert.rejects(
        speech({ ...request, seconds }, "s", {
          id: "test",
          members: { s: "Secretary" },
        }),
        /duration|allowance/,
      );
    }
  } finally {
    if (prior === undefined) delete process.env.BUCKET_NAME;
    else process.env.BUCKET_NAME = prior;
  }
});
import { maxWait, nextAction, queueKey } from "./local-queue.js";
import { mergeTranscript } from "./merge-transcript.js";
test("Fallback waits two hours, respects busy or edited drafts, and separates accounts", async () => {
  const q = { now: 1, deadline: maxWait + 1, disabled: false, transcript: "" };
  assert.equal(maxWait, 7200000);
  assert.equal(nextAction(q), "waiting");
  assert.equal(nextAction({ ...q, now: maxWait + 1 }), "start");
  assert.equal(
    nextAction({ ...q, now: maxWait + 5, disabled: true }),
    "paused",
  );
  assert.equal(
    nextAction({ ...q, now: maxWait + 5, transcript: "Reviewed text" }),
    "protect",
  );
  const clip = "data:audio/wav;base64,QUJD";
  assert.notEqual(
    await queueKey("first", clip),
    await queueKey("second", clip),
  );
  assert.notEqual(
    await queueKey("first", clip),
    await queueKey("first", clip + "REVG"),
  );
});
test("Selective enhancement preserves human edits, additions and deletions", () => {
  const base =
    "[00:00] Opening\n[00:06] Draft figure\n[00:14] Approved\n[00:21] Removed";
  const current =
    "[00:00] Opening\n[00:06] Corrected by secretary\n[00:10] Context\n[00:14] Approved";
  const next =
    "[00:00] Welcome\n[00:06] New figure\n[00:14] Approved today\n[00:21] Readded";
  const result = mergeTranscript(base, current, next);
  assert.equal(
    result.text,
    "[00:00] Welcome\n[00:06] Corrected by secretary\n[00:10] Context\n[00:14] Approved today",
  );
  assert.deepEqual(
    result.conflicts.map((x) => x.id),
    ["00:06", "00:21"],
  );
  assert.equal(mergeTranscript(base, base, next).text, next);
});
test("Ambiguous timestamps require manual comparison", () => {
  const before = "[00:00] A\n[00:00] B";
  const result = mergeTranscript(before, before + "\nNote", "[00:00] C");
  assert.equal(result.text, before + "\nNote");
  assert.equal(result.conflicts.length, 1);
});

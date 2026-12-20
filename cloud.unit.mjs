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
import {compact,recover} from "./selective.js"
test("selective pass skips silence, respects budget and keeps the source clock",()=>{
const samples=new Float32Array(16000*30)
assert.equal(compact(samples,[]),null)
for(let i=0;i<samples.length;i++)if((i%32000)<9000)samples[i]=Math.sin(i*.13)*.1
const pack=compact(samples,[])
assert(pack&&pack.seconds<=6)
const w=pack.windows[0]
const result=recover([],[{type:"pronunciation",speaker_label:"spk_0",alternatives:[{content:"Yes",confidence:"0.99"}],start_time:(w.at+.1)/.85,end_time:(w.at+.3)/.85}],pack.windows)
assert.equal(result.count,1)
assert(result.text.includes("[Review audio] Yes"))
assert(!result.text.includes("Speaker"))
})

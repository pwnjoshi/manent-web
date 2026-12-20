import { test } from "node:test";
import assert from "node:assert/strict";
import { transcript, reconcile, enhanced } from "./enhanced.js";
const word = (t, w, p = 0.95) => [t, t + 0.3, w, p];
test("aligns words using timestamps and restores omitted speech with a review flag", () => {
  const left = [word(0, "Vote"), word(1, "today.")];
  const right = [word(0, "Vote"), word(0.5, "again"), word(1, "today.")];
  const merged = reconcile(left, right);
  assert.deepEqual(
    merged.map((x) => x[2]),
    ["Vote", "again", "today."],
  );
  assert.equal(merged[1][3], 0.25);
});
test("a word in a different minute is never merged with an earlier occurrence", () => {
  const result = reconcile(
    [word(1, "Yes"), word(65, "again")],
    [word(1, "Yes"), word(30, "Yes"), word(65, "again")],
  );
  assert.equal(result.length, 3);
});
test("voice grouping preserves long-range labels and flags overlap", () => {
  const t = transcript(
    [word(0, "First."), word(8, "Second."), word(181, "Again.")],
    [
      { id: 1, start: 0, end: 1 },
      { id: 2, start: 7, end: 9 },
      { id: 1, start: 8.2, end: 9 },
      { id: 1, start: 180, end: 182 },
    ],
  );
  assert.match(t, /00:00:00\] Speaker 1: First/);
  assert.match(t, /Speaker 2: \[Review audio\] Second/);
  assert.match(t, /00:03:01\] Speaker 1: Again/);
});
test("cancelled jobs do not download a model", async () => {
  await assert.rejects(
    enhanced(new Float32Array(), 0, () => {}, AbortSignal.abort()),
    { name: "AbortError" },
  );
});

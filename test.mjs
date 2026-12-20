import test from "node:test";
import assert from "node:assert/strict";
import { sample, verify, example, script, minutes } from "./logic.js";
import { create, apply, view } from "./state.js";
test("festival correction", () => {
  const a = verify(script, example);
  assert.deepEqual(
    a.map((x) => x.status),
    ["Contradicted", "Supported"],
  );
  assert.match(a[0].ref, /00:14/);
  assert.equal(verify(script, minutes(script))[0].status, "Supported");
});
test("proposal alone is insufficient", () =>
  assert.equal(
    verify(script.split("\n")[0], example)[0].status,
    "Insufficient evidence",
  ));
test("approval separation and private access", () => {
  const o = create("Club", "p");
  o.members.s = "Secretary";
  o.members.g = "Guest";
  const m = sample()[0];
  m.private = true;
  m.participants = ["p"];
  apply(o, "s", { op: "create", data: m });
  const id = m.id;
  assert.equal(view(o, "g").meetings.length, 0);
  apply(o, "s", { id, op: "submit" });
  assert.throws(() => apply(o, "s", { id, op: "approve" }));
  apply(o, "p", { id, op: "approve" });
  apply(o, "p", { id, op: "publish" });
  assert.equal(m.versions.length, 1);
  assert.throws(() => apply(o, "s", { id, op: "save", data: { draft: "x" } }));
  apply(o, "p", { id, op: "purge" });
  assert.equal(m.t, "");
  assert.equal(m.versions[0].draft, example);
});

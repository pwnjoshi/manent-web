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
  assert.throws(
    () => apply(o, "p", { id, op: "approve" }),
    /Secretary verification required/,
  );
  const data = {
    reviewId: m.reviewId,
    verification: "Confirmed separately with the chair.",
    resolved: [],
  };
  assert.throws(
    () => apply(o, "s", { op: "attest", id, data }),
    /flagged line/,
  );
  data.resolved = [example.split("\n")[0]];
  apply(o, "s", { op: "attest", id, data });
  apply(o, "p", { id, op: "approve" });
  apply(o, "p", { id, op: "publish" });
  assert.equal(m.versions.length, 1);
  assert.throws(() => apply(o, "s", { id, op: "save", data: { draft: "x" } }));
  apply(o, "p", { id, op: "purge" });
  assert.equal(m.t, "");
  assert.equal(m.versions[0].draft, example);
});
test("Real minutes require a fresh verification note for each approved revision", () => {
  const o = create("Club", "chair");
  o.members.s = "Secretary";
  const m = {
    ...sample()[0],
    sample: false,
    consent: true,
    draft: minutes(script),
  };
  const act = (who, op, data) => apply(o, who, { op, id: m.id, data });
  act("s", "create", m);
  act("s", "submit");
  const note = "At 00:14 the chair confirms the lower amount.";
  const first = { verification: note, resolved: [], reviewId: m.reviewId };
  for (const verification of [undefined, "    ", "OK", "a".repeat(501)])
    assert.throws(
      () => act("s", "attest", { ...first, verification }),
      /Document what you verified/,
    );
  assert.throws(() => act("chair", "attest", first), /secretary/);
  assert.throws(
    () => act("chair", "approve", first),
    /Secretary verification required/,
  );
  act("s", "attest", first);
  act("chair", "return", "Review again");
  act("s", "save", { draft: m.draft + " ", t: m.t });
  act("s", "submit");
  assert.throws(() => act("s", "attest", first), /Review changed/);
  assert.throws(
    () => act("chair", "approve"),
    /Secretary verification required/,
  );
  act("s", "attest", { ...first, reviewId: m.reviewId });
  assert.throws(() => act("s", "approve"));
  act("chair", "approve");
  assert.equal(m.versions[0].verification, note);
  assert.equal(m.versions[0].verifiedBy, "s");
  act("chair", "publish");
  act("s", "revise");
  act("s", "submit");
  assert.throws(
    () => act("chair", "approve"),
    /Secretary verification required/,
  );
  assert.equal(m.versions.length, 1);
});
test("Deleting evidence invalidates pending verification and stale review IDs", () => {
  const o = create("Club", "p");
  o.members.s = "Secretary";
  const m = {
    ...sample()[0],
    sample: false,
    consent: true,
    draft: minutes(script),
  };
  const act = (who, op, data) => apply(o, who, { op, id: m.id, data });
  act("s", "create", m);
  act("s", "submit");
  const first = {
    verification: "Checked against the recording at 00:14.",
    resolved: [],
    reviewId: m.reviewId,
  };
  act("s", "attest", first);
  act("p", "purge");
  assert.equal(m.attestation, undefined);
  assert.notEqual(first.reviewId, m.reviewId);
  assert.throws(() => act("p", "approve"), /Secretary verification/);
  assert.throws(() => act("s", "attest", first), /Review changed/);
  const next = {
    reviewId: m.reviewId,
    verification: "Checked against the separately signed resolution.",
    resolved: verify(m.t, m.draft)
      .filter((x) => x.status !== "Supported")
      .map((x) => x.claim),
  };
  act("s", "attest", next);
  act("p", "approve");
  assert.equal(m.versions.at(-1).verification, next.verification);
});
test("numbered speaker commitments survive minutes without inventing a member", async () => {
  const { actions } = await import("./logic.js");
  const line = "Speaker 2 will contact the print vendor by Friday.";
  assert.deepEqual(actions(line), [line]);
  assert.deepEqual(actions("Speaker 2 will not contact the vendor."), []);
  assert.deepEqual(actions("Speaker 2 will contact the vendor?"), []);
});

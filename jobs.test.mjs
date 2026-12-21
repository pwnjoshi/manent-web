import { SMTPServer } from "smtp-server";
import { sweep, authorized } from "./jobs.mjs";
import { create, apply } from "./state.js";
import assert from "node:assert/strict";
import test from "node:test";
const owner = "qa@example.org";
function fixture() {
  const o = create("Test", owner);
  const m = {
    id: "test",
    title: "Private subject",
    created: new Date(0).toISOString(),
    stage: "Published",
    t: "private",
    media: { parts: 2 },
    audio: "private",
    official: { draft: "Minutes" },
    tasks: [],
    audit: [],
  };
  o.meetings.push(m);
  apply(o, owner, {
    op: "assign",
    id: m.id,
    data: { owner, title: "Private task", due: "2027-01-01", notify: "on" },
  });
  return {
    o,
    m,
    opts: { save: () => o.rev++, read: () => o, erase: () => {} },
  };
}
test("Scheduled cleanup retries interrupted deletes, preserves minutes", async () => {
  const { o, m, opts } = fixture();
  assert.equal(authorized({}), false);
  await assert.rejects(
    sweep(o, {
      ...opts,
      send: null,
      erase() {
        throw Error();
      },
    }),
  );
  assert.equal(m.t, "");
  assert.equal(m.audio, undefined);
  assert.equal(m.media, undefined);
  assert.equal(m.official.draft, "Minutes");
  let count = 0;
  await sweep(o, { ...opts, send: null, erase: () => count++ });
  await sweep(o, { ...opts, send: null, erase: () => count++ });
  assert.equal(count, 1);
});
test("SMTP inbox receives one notification after retry, without meeting contents", async () => {
  let inbox = [];
  const server = new SMTPServer({
    disabledCommands: ["AUTH", "STARTTLS"],
    onData(stream, session, cb) {
      let body = "";
      stream.on("data", (x) => (body += x));
      stream.on("end", () => {
        inbox.push(body);
        cb();
      });
    },
  });
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  try {
    process.env.SMTP_URL = "smtp://127.0.0.1:" + server.server.address().port;
    process.env.MAIL_FROM = "manent@example.org";
    const { o, m, opts } = fixture();
    await sweep(o, {
      ...opts,
      send: async () => {
        throw Error();
      },
    });
    assert.equal(m.tasks[0].mail.attempts, 1);
    await sweep(o, opts);
    assert.equal(inbox.length, 0);
    await sweep(o, { ...opts, now: Date.now() + 310000 });
    await sweep(o, opts);
    assert.equal(inbox.length, 1);
    assert.match(inbox[0], /qa@example.org/);
    assert.doesNotMatch(inbox[0], /Private task|Private subject/);
    assert(m.tasks[0].mailed);
  } finally {
    server.close();
  }
});
test("Scheduled expiry clears obsolete review checks even before physical cleanup", async () => {
  const { o, m, opts } = fixture();
  Object.assign(m, {
    stage: "Review",
    reviewId: "old",
    attestation: { reviewId: "old" },
    undo: { draft: "prior" },
    kept: ["prior"],
  });
  await sweep(o, { ...opts, send: null });
  assert.equal(m.expired, true);
  assert.equal(m.attestation, undefined);
  assert.notEqual(m.reviewId, "old");
  assert.equal(m.undo, undefined);
  assert.deepEqual(m.kept, []);
  assert.equal(m.official.draft, "Minutes");
});

import nodemailer from "nodemailer";
import { verify } from "node:crypto";
import { expireMedia } from "./media.js";
const pub = `-----BEGIN PUBLIC KEY-----
MCowBQYDK2VwAyEAyUzLtY7+sx5W0ipGAZ/dRLq1dhnbZQa5TMxY17FJr24=
-----END PUBLIC KEY-----`;
export function authorized(headers) {
  const t = headers["x-job-time"];
  return (
    /^\d{13}$/.test(t) &&
    Math.abs(Date.now() - Number(t)) < 60000 &&
    verify(
      null,
      Buffer.from("manent-preview:" + t),
      pub,
      Buffer.from(headers["x-job-signature"] || "", "base64"),
    )
  );
}
export const configured = () =>
  !!(process.env.SMTP_URL && process.env.MAIL_FROM);
export async function deliver(to, id) {
  const transport = nodemailer.createTransport(process.env.SMTP_URL, {
    connectionTimeout: 5000,
    socketTimeout: 10000,
    requireTLS: !process.env.SMTP_URL.startsWith("smtp://127.0.0.1:"),
  });
  await transport.sendMail({
    from: process.env.MAIL_FROM,
    to: { address: to, name: "" },
    messageId: "<" + id + "@manent.local>",
    subject: "You have a new task in Manent",
    text: "An officer assigned you a task. Sign in to Manent and open Tasks to review the due date. No meeting content is included.",
  });
}
export async function sweep(
  o,
  { save, erase, read, send = configured() ? deliver : null, now = Date.now() },
) {
  const expired = o.meetings.filter(
    (m) =>
      !m.expired &&
      !m.scheduled &&
      Date.parse(m.created) + o.days * 86400000 <= now,
  );
  for (const m of expired) {
    expireMedia(o, m);
    m.pendingErase = true;
  }
  if (expired.length) await save(o);
  for (const m of o.meetings)
    if (m.pendingErase) {
      await erase(o, m);
      delete m.pendingErase;
      await save(o);
    }
  if (!send) return;
  const queue = o.meetings.flatMap((m) =>
    m.tasks.filter((t) => t.mail && t.mail.next <= now).map((t) => ({ m, t })),
  );
  for (const { m, t } of queue.slice(0, 5)) {
    if (
      t.done ||
      !Object.hasOwn(o.members, t.owner) ||
      (m.private && !m.participants.includes(t.owner))
    ) {
      delete t.mail;
      await save(o);
      continue;
    }
    const job = t.mail;
    job.next = now + 300000;
    job.attempts++;
    await save(o);
    let ok = false;
    try {
      await send(t.owner, t.id);
      ok = true;
    } catch {}
    const fresh = await read(o.id);
    const task = fresh.meetings
      .find((x) => x.id === m.id)
      ?.tasks.find((x) => x.id === t.id);
    if (task?.mail?.next !== job.next) return;
    delete task.mail;
    if (ok) task.mailed = true;
    else if (job.attempts >= 4) task.mailFailed = true;
    else task.mail = { ...job, next: now + 60000 * 5 ** job.attempts };
    await save(fresh);
    return;
  }
}

import { sign } from "node:crypto";
import { readFileSync } from "node:fs";
const t = String(Date.now());
const signature = sign(
  null,
  Buffer.from("manent-preview:" + t),
  readFileSync(new URL(".secrets/job.pem", import.meta.url)),
);
const r = await fetch("https://preview-3fym--manent.amplify.app/api/jobs", {
  method: "POST",
  headers: {
    "x-job-time": t,
    "x-job-signature": signature.toString("base64"),
    "content-type": "application/json",
  },
  body: "{}",
  signal: AbortSignal.timeout(45000),
});
if (!r.ok) throw Error(String(r.status));
console.log(await r.json());

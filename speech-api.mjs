import { reserveEstimate } from "./speech-budget.js";
import { combine, rescale } from "./cloud-combine.js";
import { createHash, randomUUID } from "node:crypto";
import {
  S3Client,
  PutObjectCommand,
  GetObjectCommand,
  DeleteObjectCommand,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { renderCloud } from "./cloud-text.js";
export async function speech(a, who, o) {
  const Bucket = process.env.BUCKET_NAME;
  if (
    !Bucket ||
    !who ||
    !["President", "Secretary"].includes(o?.members?.[who])
  )
    throw Error(
      "Cloud transcription requires a configured workspace and an officer account.",
    );
  const s = new S3Client({
    region: process.env.BUCKET_REGION || "us-east-1",
    requestChecksumCalculation: "WHEN_REQUIRED",
  });
  const ticket = a.op === "speechStart" ? randomUUID() : a.ticket;
  if (
    !/^[a-f0-9-]{36}$/.test(ticket) ||
    !/^(wav|mp3|ogg|webm|mp4|flac|m4a)$/.test(a.format)
  )
    throw Error("Unsupported recording or job.");
  const id =
    (a.dual === true ? "app-dual-" : "app-") +
    createHash("sha256")
      .update(JSON.stringify([who, o.id, ticket, a.format]))
      .digest("hex");
  const Key = "input/" + id + "." + a.format;
  if (a.op === "speechStart") {
    if (
      a.consent !== true ||
      !Number.isInteger(a.size) ||
      a.size <= 0 ||
      (a.dual === true &&
        (!Number.isInteger(a.secondSize) ||
          a.secondSize < 44 ||
          a.secondSize > 132 * 1024 * 1024)) ||
      a.size > 48 * 1024 * 1024
    )
      throw Error("Confirm cloud consent and choose up to 48 MB.");
    if (!/^[a-f0-9]{64}$/.test(a.recordingKey || ""))
      throw Error("Recording identifier missing. Reload before uploading.");
    // One private budget record per organization and original recording. Conditional
    // writes serialize overlapping tabs. A failed or timed-out transfer stays reserved.
    const budgetKey =
      "quota/estimate-" +
      createHash("sha256")
        .update(JSON.stringify([o.id, a.recordingKey]))
        .digest("hex");
    const reservedPaise = await reserveEstimate({
      seconds: a.seconds,
      secondSeconds: a.secondSeconds,
      dual: a.dual === true,
      async read() {
        try {
          const object = await s.send(
            new GetObjectCommand({ Bucket, Key: budgetKey }),
          );
          const spent = Number(await object.Body.transformToString());
          if (!Number.isSafeInteger(spent) || spent <= 0 || !object.ETag)
            throw Error();
          return { spent, version: object.ETag };
        } catch (e) {
          if (e.name === "NoSuchKey" || e.$metadata?.httpStatusCode === 404)
            return null;
          throw Error(
            "Cannot check the recording budget. No audio was uploaded.",
          );
        }
      },
      async write(total, version) {
        try {
          await s.send(
            new PutObjectCommand({
              Bucket,
              Key: budgetKey,
              Body: String(total),
              ...(version ? { IfMatch: version } : { IfNoneMatch: "*" }),
            }),
          );
          return true;
        } catch (e) {
          if ([409, 412].includes(e.$metadata?.httpStatusCode)) return false;
          throw Error(
            "Cannot reserve the recording budget. No audio was uploaded.",
          );
        }
      },
    });
    let ok = false;
    const bench =
      process.env.MANENT_QA === "live-audio" &&
      !process.env.AMPLIFY_BACKEND_URL;
    for (let i = 0; i < (bench ? 4 : 3) && !ok; i++) {
      try {
        await s.send(
          new PutObjectCommand({
            Bucket,
            Key: (bench ? "qa-selective/" : "quota/") + i,
            Body: id,
            IfNoneMatch: "*",
          }),
        );
        ok = true;
      } catch (e) {
        if (e.$metadata?.httpStatusCode !== 412)
          throw Error("Cloud storage is unavailable.");
      }
    }
    if (!ok) throw Error("Preview quota used. Try on-device transcription.");
    const sign = (Key, ContentLength) =>
      getSignedUrl(
        s,
        new PutObjectCommand({
          Bucket,
          Key,
          ContentLength,
          IfNoneMatch: "*",
        }),
        {
          expiresIn: 600,
          signableHeaders: new Set(["content-length", "if-none-match"]),
        },
      );
    return {
      ticket,
      reservedPaise,
      url: await sign(Key, a.size),
      second:
        a.dual === true
          ? await sign("input/" + id + "-gb.wav", a.secondSize)
          : undefined,
    };
  }
  if (a.op !== "speechStatus") throw Error("Invalid operation");
  const outputs = ["results/" + id + ".json"];
  if (a.dual === true) outputs.push("results/" + id + "-gb.json");
  const passes = [];
  for (const output of outputs) {
    let j;
    try {
      j = await (
        await s.send(new GetObjectCommand({ Bucket, Key: output }))
      ).Body.transformToString();
    } catch (e) {
      if (e.name === "NoSuchKey" || e.$metadata?.httpStatusCode === 404)
        return { pending: true };
      throw Error("Cannot read the cloud result.");
    }
    const result = JSON.parse(j);
    if (!result.results?.items)
      throw Error(
        "Cloud job failed. Check the recording format or use on-device transcription.",
      );
    passes.push(
      passes.length ? rescale(result.results.items) : result.results.items,
    );
  }
  const text = renderCloud(
    passes.length === 2 ? combine(...passes) : passes[0],
  );
  await Promise.allSettled(
    [
      Key,
      ...(a.dual === true ? ["input/" + id + "-gb.wav"] : []),
      ...outputs,
    ].map((Key) => s.send(new DeleteObjectCommand({ Bucket, Key }))),
  );
  return {
    text,
    items:
      a.timings === true && !a.dual
        ? passes[0].map((w) => ({
            type: w.type,
            start_time: w.start_time,
            end_time: w.end_time,
            speaker_label: w.speaker_label,
            alternatives: [w.alternatives[0]],
          }))
        : undefined,
  };
}

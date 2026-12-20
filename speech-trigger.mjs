import { S3Client, PutObjectCommand } from "@aws-sdk/client-s3";
import {
  TranscribeClient,
  StartTranscriptionJobCommand,
} from "@aws-sdk/client-transcribe";
const s = new S3Client({}),
  t = new TranscribeClient({});
export async function handler(event) {
  for (const { s3 } of event.Records) {
    const Bucket = s3.bucket.name,
      Key = decodeURIComponent(s3.object.key);
    const m = Key.match(
      /^input\/(app-(?:dual-)?[a-f0-9]{64}(?:-gb)?)\.(mp3|webm|wav|m4a|flac|ogg|mp4)$/,
    );
    if (!m || Bucket !== process.env.BUCKET) continue;
    const [, id, MediaFormat] = m;
    const job = id;
    const LanguageCode = id.endsWith("-gb") ? "en-GB" : "en-US";
    try {
      if (s3.object.size > (job.endsWith("-gb") ? 132 : 48) * 1024 * 1024)
        throw Error("Too large");
      await t.send(
        new StartTranscriptionJobCommand({
          TranscriptionJobName: "manent-" + job,
          LanguageCode,
          MediaFormat,
          Settings: { ShowSpeakerLabels: true, MaxSpeakerLabels: 4 },
          Media: { MediaFileUri: "s3://" + Bucket + "/" + Key },
          OutputBucketName: Bucket,
          OutputKey: "results/" + job + ".json",
        }),
      );
    } catch (e) {
      if (e.name === "ConflictException") continue;
      await s.send(
        new PutObjectCommand({
          Bucket,
          Key: "results/" + job + ".json",
          Body: JSON.stringify({ error: e.name }),
        }),
      );
    }
  }
}

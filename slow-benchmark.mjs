import {
  S3Client,
  PutObjectCommand,
  DeleteObjectCommand,
} from "@aws-sdk/client-s3";
import {
  TranscribeClient,
  StartTranscriptionJobCommand,
  GetTranscriptionJobCommand,
  DeleteTranscriptionJobCommand,
} from "@aws-sdk/client-transcribe";
import fs from "node:fs";
const Bucket = process.env.MANENT_BUCKET,
  s = new S3Client({}),
  t = new TranscribeClient({});
await Promise.all(
  [
    ["IN1009", "film/cloud/IN1009-slow.mp3"],
    ["EN2006a", "film/cloud/EN2006a-slow.mp3"],
  ].map(async ([id, file]) => {
    const dir = "film/cloud/" + id + "-slow";
    if (fs.existsSync(dir + ".json")) return;
    const start = Date.now(),
      TranscriptionJobName = "manent-" + crypto.randomUUID(),
      Key = "input/" + TranscriptionJobName + ".mp3";
    fs.writeFileSync(
      dir + ".job",
      JSON.stringify({ start, TranscriptionJobName, Key }),
    );
    await s.send(
      new PutObjectCommand({
        Bucket,
        Key,
        Body: fs.readFileSync(file),
        ContentType: "audio/mpeg",
      }),
    );
    const uploaded = Date.now();
    await t.send(
      new StartTranscriptionJobCommand({
        TranscriptionJobName,
        LanguageCode: "en-GB",
        MediaFormat: "mp3",
        Settings: { ShowSpeakerLabels: true, MaxSpeakerLabels: 4 },
        Media: { MediaFileUri: "s3://" + Bucket + "/" + Key },
      }),
    );
    console.log(id, "started", uploaded - start);
    while (true) {
      await new Promise((r) => setTimeout(r, 5000));
      const { TranscriptionJob: j } = await t.send(
        new GetTranscriptionJobCommand({ TranscriptionJobName }),
      );
      if (j.TranscriptionJobStatus === "FAILED") throw Error(j.FailureReason);
      if (j.TranscriptionJobStatus !== "COMPLETED") continue;
      const response = await fetch(j.Transcript.TranscriptFileUri);
      if (!response.ok) throw Error("download failed");
      fs.writeFileSync(dir + ".json", JSON.stringify(await response.json()));
      const metrics = {
        wall: (Date.now() - start) / 1000,
        upload: (uploaded - start) / 1000,
        engine: (j.CompletionTime - j.StartTime) / 1000,
      };
      console.log(id, metrics);
      fs.writeFileSync(dir + ".time", JSON.stringify(metrics));
      await s.send(new DeleteObjectCommand({ Bucket, Key }));
      await t.send(new DeleteTranscriptionJobCommand({ TranscriptionJobName }));
      break;
    }
  }),
);

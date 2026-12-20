import fs from "node:fs";
import { compact, recover } from "./selective.js";
import { execFileSync } from "node:child_process";
for (const [id, path] of [
  ["IN1009", "film/new/"],
  ["EN2006a", "film/"],
]) {
  const f = "film/cloud/" + id;
  const items = JSON.parse(fs.readFileSync(f + ".json")).results.items;
  const start = Date.now();
  const pcm = execFileSync(
    "ffmpeg",
    [
      "-loglevel",
      "error",
      "-i",
      path + "full.mp3",
      "-ar",
      "16000",
      "-ac",
      "1",
      "-f",
      "f32le",
      "-",
    ],
    { maxBuffer: 300000000 },
  );
  const { windows, wav, seconds } = compact(
    new Float32Array(pcm.buffer, pcm.byteOffset, pcm.length / 4),
    items,
  );
  console.log(id, windows.length, seconds, (Date.now() - start) / 1000);
  fs.writeFileSync(f + "-gaps.wav", Buffer.from(wav));
  if (fs.existsSync(f + "-gaps.json")) {
    const extra = JSON.parse(fs.readFileSync(f + "-gaps.json")).results.items;
    const result = recover(items, extra, windows);
    console.log("Recovered", result.count);
    fs.writeFileSync(path + "gaps.txt", result.text);
  }
}

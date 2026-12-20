import { readFileSync, writeFileSync, existsSync, mkdirSync } from "node:fs";
import { recognizeMono } from "./models.js";
import { spawnSync } from "node:child_process";
const raw = spawnSync(
  "ffmpeg",
  [
    "-v",
    "error",
    "-i",
    "film/new/full.mp3",
    "-ac",
    "1",
    "-ar",
    "16000",
    "-f",
    "f32le",
    "-",
  ],
  { maxBuffer: 260000000 },
);
if (raw.status !== 0) throw Error(raw.stderr);
const pcm = new Float32Array(
  raw.stdout.buffer,
  raw.stdout.byteOffset,
  raw.stdout.length / 4,
);
const state = { prev: 0, h: 0 },
  cache = "film/new/native-base";
mkdirSync(cache, { recursive: true });
let speakers = 0,
  output = [];
for (let pos = 0; pos < pcm.length; pos += 960000) {
  const minute = pos / 960000,
    file = cache + "/" + minute + ".json";
  if (!existsSync(file)) {
    const text = await recognizeMono(
      pcm.subarray(pos, pos + 960000),
      "en-IN",
      false,
      true,
      () => {},
      undefined,
      state,
    );
    writeFileSync(file, JSON.stringify({ text, state }));
  }
  const result = JSON.parse(readFileSync(file));
  Object.assign(state, result.state);
  let n = 0;
  output.push(
    result.text
      .replace(
        /^\[00:00:(\d\d)\]/gm,
        (_, sec) => "[00:" + String(minute).padStart(2, "0") + ":" + sec + "]",
      )
      .replace(/Speaker (\d+):/g, (_, id) => {
        n = Math.max(n, +id);
        return "Speaker " + (speakers + Number(id)) + ":";
      }),
  );
  speakers += n;
  console.log(minute + 1, new Date().toISOString(), result.text.length);
}
writeFileSync("film/new/before.txt", output.join("\n"));


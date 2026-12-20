import { readFileSync } from "node:fs";
const ref = Array.from("ABCD")
  .flatMap((c) =>
    [
      ...readFileSync(
        "film/words/EN2006a." + c + ".words.xml",
        "latin1",
      ).matchAll(/<w .*?starttime="([\d.]+)"[^>]*>([^<]+)/g),
    ].map((x) => ({ c, t: Number(x[1]), w: x[2].replaceAll("&#39;", "'") })),
  )
  .filter((x) => x.t >= 600 && x.t < 659)
  .sort((a, b) => a.t - b.t);
const result = readFileSync("film/result.txt", "utf8");
const tokens = (s) =>
  s
    .toLowerCase()
    .replaceAll("'", "")
    .match(/[a-z0-9]+/g) || [];
const reference = tokens(ref.map((x) => x.w).join(" "));
const heard = tokens(result.replace(/\[.*?\]|Speaker \d+:/g, ""));
let row = Array.from({ length: heard.length + 1 }, (_, i) => i);
for (const word of reference) {
  const next = [row[0] + 1];
  for (const [i, h] of heard.entries())
    next.push(
      Math.min(next[i] + 1, row[i + 1] + 1, row[i] + Number(word !== h)),
    );
  row = next;
}
console.log({
  referenceWords: reference.length,
  recognizedWords: heard.length,
  wordEdits: row.at(-1),
  approxWER: row.at(-1) / reference.length,
  referenceSpeakers: new Set(ref.map((x) => x.c)).size,
  labels: new Set(result.match(/Speaker \d+/g)).size,
});

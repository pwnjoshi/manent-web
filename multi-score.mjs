// Offline evaluator only. No reference text goes to either transcription engine.
import { readFileSync, writeFileSync } from "node:fs";
const tokens = (s) =>
  s
    .toLowerCase()
    .replaceAll("'", "")
    .match(/[a-z0-9]+/g) || [];
const speakers = Array.from("ABCD");
const meeting = process.env.MEETING;
const ref = speakers
  .flatMap((c) =>
    [
      ...readFileSync(
        (meeting === "IN1009" ? "film/new/" : "film/") +
          "words/" +
          meeting +
          "." +
          c +
          ".words.xml",
        "latin1",
      ).matchAll(/<w .*?starttime="([\d.]+)"[^>]*>([^<]+)/g),
    ].flatMap((x) =>
      tokens(x[2].replaceAll("&#39;", "'")).map((w) => ({
        c,
        t: Number(x[1]),
        w,
      })),
    ),
  )
  .filter((x) => x.t < 300)
  .sort((a, b) => a.t - b.t);
function evaluate(name) {
  const lines = readFileSync("film/multi/" + meeting + name + ".txt", "utf8")
    .trim()
    .split(/\r?\n/);
  const hyp = lines.flatMap((line) => {
    const match = line.match(/^\[([\d:]+)\]\s*(?:Speaker (\d+):\s*)?(.*)$/);
    if (!match) throw Error("Unexpected timestamp");
    const [, stamp, c, body] = match;
    return tokens(body.replace(/\[Review audio\]/gi, "")).map((w) => ({
      w,
      c,
      t: stamp.split(":").reduce((a, b) => 60 * a + Number(b), 0),
    }));
  });
  if (!hyp.length) throw Error("No transcript");
  const n = ref.length,
    m = hyp.length,
    dir = new Uint8Array((n + 1) * (m + 1));
  let row = Uint32Array.from({ length: m + 1 }, (_, i) => i),
    temp = row.slice();
  for (let i = 1; i <= n; i++) {
    temp[0] = i;
    for (let j = 1; j <= m; j++) {
      const sub = row[j - 1] + Number(ref[i - 1].w !== hyp[j - 1].w);
      const d = row[j] + 1,
        ins = temp[j - 1] + 1;
      const x = (temp[j] = Math.min(sub, d, ins));
      dir[i * (m + 1) + j] = x === sub ? 0 : x === d ? 1 : 2;
    }
    [row, temp] = [temp, row];
  }
  let i = n,
    j = m,
    s = 0,
    d = 0,
    ins = 0,
    matched = 0;
  const missed=new Map();
  const votes = new Map(),
    byMinute = new Map();
  while (i || j) {
    const op = !i ? 2 : !j ? 1 : dir[i * (m + 1) + j];
    if (op === 1) {
      const token=ref[i-1].w;missed.set(token,(missed.get(token)||0)+1);d++;
      i--;
      continue;
    }
    if (op === 2) {
      ins++;
      j--;
      continue;
    }
    const x = ref[--i],
      y = hyp[--j];
    if (x.w !== y.w) {
      s++;
      continue;
    }
    matched++;
    if (!y.c || Math.abs(x.t - y.t) > 20) continue;
    if (!votes.has(y.c)) votes.set(y.c, [0, 0, 0, 0]);
    votes.get(y.c)[speakers.indexOf(x.c)]++;
    const key = Math.floor(y.t / 60);
    if (!byMinute.has(key)) byMinute.set(key, new Map());
    const v = byMinute.get(key);
    if (!v.has(y.c)) v.set(y.c, [0, 0, 0, 0]);
    v.get(y.c)[speakers.indexOf(x.c)]++;
  }
  // Best one-to-one whole-meeting label assignment. Extra labels receive no credit.
  function best(votes) {
    let dp = Array(16).fill(0);
    for (const v of votes.values()) {
      const next = dp.slice();
      for (let mask = 0; mask < 16; mask++)
        for (let k = 0; k < 4; k++)
          if (!(mask & (1 << k))) {
            const dest = mask | (1 << k);
            next[dest] = Math.max(next[dest], dp[mask] + v[k]);
          }
      dp = next;
    }
    return Math.max(...dp);
  }
  const attributed = best(votes),
    local = [...byMinute.values()].reduce((n, v) => n + best(v), 0);
  return {
    reference: n,
    recognized: m,
    substitutions: s,
    insertions: ins,
    deletions: d,mostMissed:Object.fromEntries([...missed.entries()].sort((a,b)=>b[1]-a[1]).slice(0,12)),
    edits: row[m],
    WER: (100 * row[m]) / n,
    labels: new Set(hyp.map((x) => x.c).filter(Boolean)).size,
    seconds: Number(
      readFileSync("film/multi/" + meeting + name + ".log", "utf8").match(
        /Transcribed \d+ ([\d.]+)/,
      )?.[1],
    ),
    speakerMatch: (100 * attributed) / matched,
    matched,
    attributed,
    local,
    localSpeakerPercent: (100 * local) / matched,
    attributedReferencePercent: (100 * attributed) / n,
    reviewFlags: lines.filter((x) => x.includes("[Review audio]")).length,
    lastStart: hyp.at(-1).t,
  };
}
const scores = Object.fromEntries(
  process.argv.slice(2).map((name) => [name, evaluate(name)]),
);
console.table(scores);
writeFileSync(
  "film/multi/" + meeting + "-scores.json",
  JSON.stringify(scores, null, 2),
);

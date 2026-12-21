import * as ort from "onnxruntime-web/wasm";
import FFT from "fft.js";
ort.env.wasm.numThreads = 1;
const sr = 16000;
async function model(path) {
  const url =
    import.meta.env.VITE_LOCAL_SPEECH === "true"
      ? self.location.origin +
        "/models/" +
        (path.startsWith("Wespeaker")
          ? "embedding.onnx"
          : "onnx-community/pyannote-segmentation-3.0/onnx/model.onnx")
      : "https://huggingface.co/" + path;
  const cache = await caches.open("manent-voices-1");
  let response = await cache.match(url);
  if (!response) {
    response = await fetch(url);
    if (!response.ok) throw Error("Voice model unavailable");
    await cache.put(url, response.clone()).catch(() => {});
  }
  return ort.InferenceSession.create(await response.arrayBuffer(), {
    executionProviders: ["wasm"],
  });
}
const fft = new FFT(512),
  win = Float32Array.from(
    { length: 400 },
    (_, i) => (0.5 - 0.5 * Math.cos((2 * Math.PI * i) / 399)) ** 0.85,
  );
const mel = (f) => 1127 * Math.log(1 + f / 700),
  bands = Array.from(
    { length: 256 },
    (_, j) => ((mel((j * sr) / 512) - mel(20)) * 81) / (mel(8000) - mel(20)),
  );
function features(x) {
  const frames = Math.floor((x.length - 400) / 160) + 1;
  const input = new Float32Array(512),
    out = fft.createComplexArray(),
    values = new Float32Array(80 * frames),
    mean = new Float64Array(80);
  for (let t = 0; t < frames; t++) {
    let avg = 0;
    for (let j = 0; j < 400; j++) avg += x[t * 160 + j] / 400;
    let prev = x[t * 160] - avg;
    for (let j = 0; j < 400; j++) {
      const v = x[t * 160 + j] - avg;
      input[j] = (v - 0.97 * prev) * win[j] * 32768;
      prev = v;
    }
    fft.realTransform(out, input);
    for (let j = 1; j < 256; j++) {
      const b = bands[j],
        k = Math.floor(b),
        p = out[2 * j] ** 2 + out[2 * j + 1] ** 2;
      if (k >= 1 && k <= 80) values[t * 80 + k - 1] += p * (1 - b + k);
      if (k >= 0 && k < 80) values[t * 80 + k] += p * (b - k);
    }
    for (let j = 0; j < 80; j++) {
      const i = t * 80 + j;
      values[i] = Math.log(Math.max(1.192e-7, values[i]));
      mean[j] += values[i] / frames;
    }
  }
  for (let i = 0; i < values.length; i++) values[i] -= mean[i % 80];
  return new ort.Tensor("float32", values, [1, frames, 80]);
}
function normalize(v) {
  const n = Math.hypot(...v) || 1;
  return v.map((x) => x / n);
}
function dot(a, b) {
  let p = 0;
  for (let i = 0; i < a.length; i++) p += a[i] * b[i];
  return p;
}
function groups(segments, count) {
  // Each ten-second speaker embedding gets a single vote even if split by pauses.
  const unique = [...new Map(segments.map((s) => [s.v, s])).values()];
  const strong = unique.filter((s) => s.v && s.duration >= 1.4);
  const candidates =
    strong.length >= count ? strong : unique.filter((s) => s.v);
  if (!candidates.length) throw Error("No clear voices detected");
  let clusters = candidates.map((s) => ({ v: s.v, n: 1 }));
  // Average-link merges on embeddings, capped for long recordings.
  if (clusters.length > 450)
    clusters = Array.from(
      { length: 450 },
      (_, i) => clusters[Math.floor((i * clusters.length) / 450)],
    );
  const dist = clusters.map((a, i) =>
    Float32Array.from(clusters, (b, j) => (i > j ? dot(a.v, b.v) : -2)),
  );
  let total = clusters.length;
  while (total > count) {
    let best = -2,
      left = 0,
      right = 0;
    for (let i = 1; i < clusters.length; i++)
      if (clusters[i])
        for (let j = 0; j < i; j++)
          if (clusters[j] && dist[i][j] > best) {
            best = dist[i][j];
            left = i;
            right = j;
          }
    const a = clusters[left],
      b = clusters[right];
    for (let k = 0; k < clusters.length; k++)
      if (clusters[k] && k !== left && k !== right) {
        const da = dist[Math.max(left, k)][Math.min(left, k)],
          db = dist[Math.max(right, k)][Math.min(right, k)];
        dist[Math.max(right, k)][Math.min(right, k)] =
          (a.n * da + b.n * db) / (a.n + b.n);
      }
    b.v = b.v.map((x, i) => (x * b.n + a.v[i] * a.n) / (a.n + b.n));
    b.n += a.n;
    clusters[left] = null;
    total--;
  }
  let centers = clusters.filter(Boolean).map((x) => normalize(x.v));
  for (let k = 0; k < 5; k++) {
    const sums = centers.map((v) => v.slice());
    for (const s of candidates) {
      const sim = centers.map((c) => dot(c, s.v)),
        i = sim.indexOf(Math.max(...sim));
      s.v.forEach((x, j) => (sums[i][j] += x));
    }
    centers = sums.map(normalize);
  }
  const names = new Map();
  for (const s of segments)
    if (s.v) {
      const sim = centers.map((c) => dot(c, s.v)),
        i = sim.indexOf(Math.max(...sim));
      if (!names.has(i)) names.set(i, names.size + 1);
      s.id = names.get(i);
      s.weak =
        sim[i] < 0.28 ||
        sim.some((score, j) => j !== i && sim[i] - score < 0.07);
    }
  return segments
    .filter((s) => s.id)
    .map(({ start, end, id, weak }) => ({ start, end, id, weak }));
}
self.onmessage = async ({ data: { mono, count } }) => {
  try {
    const segment = await model(
      "onnx-community/pyannote-segmentation-3.0/resolve/main/onnx/model.onnx",
    );
    const embed = await model(
      "Wespeaker/wespeaker-voxceleb-resnet34/resolve/main/voxceleb_resnet34.onnx",
    );
    const chunks = [];
    for (let pos = 0; pos < mono.length; pos += sr * 10) {
      const samples = new Float32Array(sr * 10);
      samples.set(mono.subarray(pos, pos + samples.length));
      const result = await segment.run({
        input_values: new ort.Tensor("float32", samples, [
          1,
          1,
          samples.length,
        ]),
      });
      const logits = result.logits.data;
      const active = [[], [], []];
      for (let i = 0; i < logits.length; i += 7) {
        let top = 0;
        for (let j = 1; j < 7; j++)
          if (logits[i + j] > logits[i + top]) top = j;
        const time = ((i / 7) * 270 + 495) / sr;
        for (const who of [[], [0], [1], [2], [0, 1], [0, 2], [1, 2]][top]) {
          const list = active[who],
            last = list.at(-1);
          if (last && time - last.end < 0.22) last.end = time + 0.009;
          else list.push({ start: time - 0.009, end: time + 0.009 });
        }
      }
      for (const list of active) {
        const spans = list.filter((x) => x.end - x.start > 0.14);
        const sample = new Float32Array(sr * 10);
        let n = 0;
        for (const s of spans) {
          const x = samples.subarray(
            Math.floor(sr * s.start),
            Math.floor(sr * s.end),
          );
          sample.set(x, n);
          n += x.length;
        }
        if (n < sr * 0.32) continue;
        // Prefer clean speech for the embedding, retaining overlap in the evidence timeline.
        const clean = [];
        for (const span of spans) {
          for (
            let j = Math.floor(sr * span.start);
            j < Math.min(samples.length, Math.floor(sr * span.end));
            j += 320
          ) {
            const t = (j + 160) / sr;
            if (
              active.some(
                (other) =>
                  other !== list &&
                  other.some((x) => x.start <= t && t <= x.end),
              )
            )
              continue;
            clean.push(
              ...samples.subarray(
                j,
                Math.min(j + 320, Math.floor(sr * span.end)),
              ),
            );
          }
        }
        const input = features(
          clean.length >= sr * 0.8
            ? Float32Array.from(clean)
            : sample.slice(0, n),
        );
        const vector = await embed.run({ [embed.inputNames[0]]: input });
        const v = normalize(vector[embed.outputNames[0]].data);
        for (const s of spans)
          chunks.push({
            start: s.start + pos / sr,
            end: s.end + pos / sr,
            duration: n / sr,
            v,
          });
      }
      self.postMessage({ percent: Math.round((100 * pos) / mono.length) });
    }
    self.postMessage({
      words: groups(
        chunks.sort((a, b) => a.start - b.start),
        count,
      ),
    });
  } catch (e) {
    self.postMessage({ error: e.message, stack: e.stack });
  }
};

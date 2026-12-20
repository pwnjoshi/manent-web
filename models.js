import {
  pipeline,
  env,
  AutoProcessor,
  AutoModelForAudioFrameClassification,
} from "@huggingface/transformers";
env.allowLocalModels = false;
env.backends.onnx.wasm.numThreads = 1;
const backend =
  typeof process !== "undefined" && process.versions?.node
    ? {
        device: "cpu",
        session_options: { intraOpNumThreads: 4, interOpNumThreads: 1 },
      }
    : { device: "wasm" };
let speech = {},
  embedding,
  segmenter,
  processor;
export async function labelSpeech(mono, chunks) {
  const name = "onnx-community/pyannote-segmentation-3.0";
  processor ??= await AutoProcessor.from_pretrained(name);
  segmenter ??= await AutoModelForAudioFrameClassification.from_pretrained(
    name,
    { dtype: "fp32", ...backend },
  );
  const segments = [];
  for (let i = 0; i < mono.length; i += 16000 * 60) {
    const part = mono.slice(i, i + 16000 * 60);
    if (part.length < 8000) break;
    const { logits } = await segmenter(await processor(part));
    const [spans] = processor.post_process_speaker_diarization(
      logits,
      part.length,
    );
    for (const s of spans)
      segments.push({
        ...s,
        start: s.start + i / 16000,
        end: s.end + i / 16000,
        group: i / 16000 / 60,
      });
  }
  const names = new Map();
  return chunks.map(({ timestamp: [a, b] }) => {
    const hits = segments
      .map((s) => ({
        ...s,
        len: Math.min(b ?? a + 2, s.end) - Math.max(s.start, a),
      }))
      .filter((s) => s.len > 0.1)
      .sort((a, b) => b.len - a.len);
    if (!hits.length) return "";
    const key = hits[0].group + "-" + hits[0].id;
    if (!names.has(key)) names.set(key, names.size + 1);
    return "Speaker " + names.get(key) + ": ";
  });
}
export async function recognizeMono(
  mono,
  lang,
  translate,
  speakers,
  progress,
  signal,
  filterState = { h: 0, prev: 0 },
) {
  const english = lang.startsWith("en") && !translate;
  const recognize = (speech[english] ??= await pipeline(
    "automatic-speech-recognition",
    english ? "Xenova/whisper-base.en" : "Xenova/whisper-tiny",
    { ...backend, dtype: "q8" },
  ));
  let { prev, h } = filterState;
  for (let j = 0; j < mono.length; j++) {
    const x = mono[j];
    h = 0.95 * (h + x - prev);
    mono[j] = h;
    prev = x;
  }
  Object.assign(filterState, { prev, h });
  const result = { chunks: [] };
  for (let offset = 0; offset < mono.length; offset += 16000 * 15) {
    signal?.throwIfAborted();
    progress(Math.floor((offset / mono.length) * 100));
    const segment = mono.slice(offset, offset + 16000 * 15);
    if (segment.length < 4000) break;
    const part = await recognize(segment, {
      ...(english
        ? {}
        : {
            language: lang.slice(0, 2),
            task: translate ? "translate" : "transcribe",
          }),
      chunk_length_s: 0,
      stride_length_s: 3,
      return_timestamps: true,
      no_repeat_ngram_size: 6,
    });
    if (!part.chunks.length) {
      for (let k = 0; k < segment.length; k += 80000) {
        const slice = segment.slice(k, k + 80000);
        if (slice.length < 4000) break;
        signal?.throwIfAborted();
        const raw = await recognize(slice, {
          ...(english
            ? {}
            : {
                language: lang.slice(0, 2),
                task: translate ? "translate" : "transcribe",
              }),
          max_new_tokens: 45,
          no_repeat_ngram_size: 4,
        });
        result.chunks.push({
          text: "[Review audio] " + raw.text.trim(),
          timestamp: [
            (offset + k) / 16000,
            (offset + k + slice.length) / 16000,
          ],
        });
      }
    }
    for (const chunk of part.chunks) {
      const [start, end] = chunk.timestamp;
      if (start >= segment.length / 16000) continue;
      result.chunks.push({
        ...chunk,
        timestamp: [
          offset / 16000 + start,
          offset / 16000 + Math.min(end ?? start + 2, segment.length / 16000),
        ],
      });
    }
  }
  signal?.throwIfAborted();
  progress(99);
  const labels = speakers ? await labelSpeech(mono, result.chunks) : [];
  return result.chunks
    .map(
      ({ timestamp, text }, i) =>
        "[" +
        new Date(timestamp[0] * 1000).toISOString().slice(11, 19) +
        "] " +
        (labels[i] || "") +
        text.trim(),
    )
    .join("\n");
}
export async function semantic(ms, q) {
  const items = ms
    .flatMap((m) =>
      m.t
        .split("\n")
        .filter(Boolean)
        .map((x) => ({ m, x })),
    )
    .slice(0, 100);
  if (!items.length) return [];
  embedding ??= await pipeline(
    "feature-extraction",
    "Xenova/all-MiniLM-L6-v2",
    { ...backend, dtype: "q8" },
  );
  const vec = async (texts) =>
    (await embedding(texts, { pooling: "mean", normalize: true })).tolist();
  const [target] = await vec([q]);
  for (let i = 0; i < items.length; i += 8) {
    const rows = await vec(
      items.slice(i, i + 8).map((a) => a.m.title + " " + a.x.slice(0, 500)),
    );
    rows.forEach(
      (row, j) =>
        (items[i + j].n = row.reduce((s, x, k) => s + x * target[k], 0)),
    );
  }
  return items
    .filter((x) => x.n > 0.22)
    .sort((a, b) => b.n - a.n)
    .slice(0, 5);
}

function key(w) {
  return w[2].toLowerCase().replace(/[^\p{L}\d]/gu, "");
}
export function reconcile(a, b) {
  const ends = [],
    paths = [];
  let start = 0;
  for (let i = 0; i < a.length; i++) {
    const t = a[i][0],
      word = key(a[i]);
    if (!word) continue;
    while (start < b.length && b[start][0] < t - 1.2) start++;
    let limit = start;
    while (limit < b.length && b[limit][0] <= t + 1.2) limit++;
    for (let j = limit - 1; j >= start; j--) {
      if (key(b[j]) !== word) continue;
      let lo = 0,
        hi = ends.length;
      while (lo < hi) {
        const m = (hi + lo) >> 1;
        if (ends[m] < j) lo = m + 1;
        else hi = m;
      }
      if (ends[lo] === j) continue;
      ends[lo] = j;
      paths[lo] = { i, j, prev: paths[lo - 1] };
    }
  }
  const anchors = [];
  for (let p = paths.at(-1); p; p = p.prev) anchors.push(p);
  const result = [];
  let l = 0,
    r = 0;
  for (const { i, j } of [...anchors.reverse(), { i: a.length, j: b.length }]) {
    const x = a.slice(l, i),
      y = b.slice(r, j);
    const confidence = (z) =>
      z.reduce((s, w) => s + w[3], 0) / Math.max(z.length, 1);
    const pick =
      x.length === y.length
        ? confidence(x) > confidence(y)
          ? x
          : y
        : x.length > y.length
          ? x
          : y;
    for (const word of pick) result.push([...word.slice(0, 3), 0.25]);
    if (i < a.length)
      result.push([...a[i].slice(0, 3), Math.max(a[i][3], b[j][3])]);
    l = i + 1;
    r = j + 1;
  }
  return result;
}
export function transcript(words, voices = []) {
  const rows = [];
  for (const [start, end, text, score] of words) {
    if (!text.trim()) continue;
    let best = -Infinity,
      speaker = null,
      hits = 0;
    for (const v of voices) {
      const overlap =
        Math.min(Math.max(start + 0.04, end), v.end) - Math.max(start, v.start);
      if (overlap > 0) hits++;
      if (overlap > best) {
        best = overlap;
        speaker = v;
      }
    }
    const label = best > -0.8 ? speaker?.id : null;
    let row = rows.at(-1);
    if (
      !row ||
      row.id !== label ||
      start - row.start > 10 ||
      start - row.end > 1.25 ||
      /[.!?]$/.test(row.words.at(-1))
    ) {
      row = { id: label, words: [], start, flags: 0 };
      rows.push(row);
    }
    row.end = end;
    row.words.push(text.trim());
    if (
      score < 0.45 ||
      (voices.length && (hits !== 1 || speaker?.weak)) ||
      (score < 0.85 && /\d|₹|\$/.test(text))
    )
      row.flags++;
  }
  return rows
    .map(
      (r) =>
        "[" +
        new Date(r.start * 1000).toISOString().slice(11, 19) +
        "] " +
        (r.id ? "Speaker " + r.id + ": " : "") +
        (r.flags / r.words.length >= 0.35 ? "[Review audio] " : "") +
        r.words.join(" "),
    )
    .join("\n");
}
export async function enhanced(mono, count, progress, signal, fast = false) {
  const stages = new Map();
  const update = (variant, n, label) => {
    stages.set(variant, n);
    progress(
      Math.floor(
        [...stages.values()].reduce((a, b) => a + b, 0) /
          ((count ? 1 : 0) + (fast ? 1 : 2)),
      ),
      label,
    );
  };
  async function run(variant, offset, size) {
    signal?.throwIfAborted();
    const worker =
      variant === "voices"
        ? new Worker(new URL("./voices.worker.js", import.meta.url), {
            type: "module",
          })
        : new Worker(new URL("./precise.worker.js", import.meta.url), {
            type: "module",
          });
    const stage =
      variant === "voices"
        ? "Grouping voices"
        : variant === "v2"
          ? "English pass"
          : "Checking words";
    update(variant, offset, stage);
    let cancel;
    try {
      return await new Promise((resolve, reject) => {
        cancel = () => reject(new DOMException("Cancelled", "AbortError"));
        signal?.addEventListener("abort", cancel, { once: true });
        worker.onmessage = ({ data: d }) => {
          if (d.error) reject(Error(d.error));
          else if (d.words) {
            update(variant, offset + size, stage);
            resolve(d.words);
          } else
            update(
              variant,
              offset + Math.floor(((d.percent || 0) * size) / 100),
              d.stage || stage,
            );
        };
        worker.onerror = (e) =>
          reject(Error(e.message || "Cannot start speech worker"));
        worker.postMessage({ mono, count, variant, fast });
      });
    } finally {
      worker.terminate();
      signal?.removeEventListener("abort", cancel);
    }
  }
  if (fast) {
    const [speech, grouping] = await Promise.allSettled([
      run("v2", 0, 100),
      count ? run("voices", 0, 100) : Promise.resolve([]),
    ]);
    signal?.throwIfAborted();
    if (speech.status === "rejected") throw speech.reason;
    const voices = grouping.value || [];
    const text = transcript(speech.value, voices);
    if (!text) throw Error("No speech detected.");
    const total = new Set(voices.map((v) => v.id)).size;
    return {
      text,
      note:
        "Fast pass complete. " +
        (count
          ? total
            ? total + " voice groups suggested. Check them against the audio."
            : "Speaker grouping unavailable."
          : "Review marked passages."),
    };
  }
  // Overlap the smaller speaker network with the first encoder. Keep only
  // one large language encoder in memory at a time.
  const [first, grouping] = await Promise.allSettled([
    run("v2", 0, 100),
    count ? run("voices", 0, 100) : Promise.resolve([]),
  ]);
  signal?.throwIfAborted();
  if (first.status === "rejected") throw first.reason;
  let words = first.value,
    note = "";
  try {
    words = reconcile(words, await run("v3", 0, 100));
  } catch (e) {
    signal?.throwIfAborted();
    note = "Second pass failed. Showing the English pass only.";
  }
  if (grouping.status === "rejected") note += " Speaker grouping unavailable.";
  const text = transcript(words, grouping.value || []);
  if (!text) throw Error("No speech detected.");
  return { text, note };
}

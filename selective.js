import { stretch } from "./speech-copy.js";
import { renderCloud } from "./cloud-text.js";
const sr = 16000,
  frame = 320;
// Rank sustained audio inside holes in the first pass. No reference text is used.
export function compact(samples, items) {
  const duration = samples.length / sr;
  const budget = Math.min(1200, duration * 0.2);
  const segments = [];
  let last = 0;
  for (const w of [
    ...items.filter((w) => w.type === "pronunciation"),
    { start_time: duration, end_time: duration },
  ]) {
    const stop = Number(w.start_time),
      start = last;
    last = Math.max(last, Number(w.end_time));
    if (stop - start < 0.38) continue;
    const rms = [];
    for (
      let i = Math.round((start + 0.05) * sr);
      i + frame < (stop - 0.05) * sr;
      i += frame
    ) {
      let p = 0;
      for (let j = i; j < i + frame; j++) p += samples[j] ** 2;
      rms.push(Math.sqrt(p / frame));
    }
    const sorted = [...rms].sort((a, b) => a - b);
    const floor = Math.max(
      0.0015,
      Math.min(0.009, (sorted[Math.floor(sorted.length * 0.15)] || 0) * 2.4),
    );
    let first = -1,
      end = -1,
      power = 0,
      count = 0;
    for (let i = 0; i <= rms.length; i++) {
      if (rms[i] > floor) {
        if (first < 0) first = i;
        end = i;
        power += rms[i];
        count++;
      }
      if (first >= 0 && (i - end >= 17 || i === rms.length)) {
        if (count >= 6) {
          const lo = Math.max(start - 0.16, start + first * 0.02 - 0.15, 0),
            hi = Math.min(stop + 0.16, start + end * 0.02 + 0.28, duration);
          segments.push({
            lo,
            hi,
            start,
            stop,
            rank: ((power / count) ** 0.4 * count) / (hi - lo + 0.4),
          });
        }
        first = -1;
        count = 0;
        power = 0;
      }
    }
  }
  const windows = [];
  let len = 0;
  for (const s of segments.sort((a, b) => b.rank - a.rank)) {
    const size = Math.round((s.hi - s.lo) * sr);
    if ((len + size + 3200) / sr > budget * 0.85) continue;
    windows.push({ ...s, size });
    len += size + 3200;
  }
  if (len < sr * 1.5) return null;
  const audio = new Float32Array(len);
  let pos = 0;
  for (const s of windows.sort((a, b) => a.lo - b.lo)) {
    s.at = pos / sr;
    const data = samples.subarray(
      Math.round(s.lo * sr),
      Math.round(s.lo * sr) + s.size,
    );
    let energy = 0;
    for (const v of data) energy += v * v;
    const g = Math.min(20, 0.07 / (Math.sqrt(energy / data.length) + 0.0001));
    for (let i = 0; i < data.length; i++)
      audio[pos + i] =
        data[i] * g * Math.min(1, i / 80, (data.length - i) / 80);
    pos += s.size + 3200;
  }
  return { wav: stretch(audio), windows, seconds: Math.ceil(len / 0.85) / sr };
}
export function recover(items, extra, windows) {
  const additions = [];
  for (const word of extra) {
    if (word.type !== "pronunciation") continue;
    const t = +word.start_time * 0.85,
      e = +word.end_time * 0.85,
      mid = (t + e) / 2;
    const s = windows.find((s) => mid >= s.at && mid < s.at + s.hi - s.lo);
    if (!s) continue;
    const delta = s.lo - s.at;
    if (mid + delta < s.start || mid + delta > s.stop) continue;
    const start_time = Math.max(t + delta, s.start),
      end_time = Math.min(e + delta, s.stop);
    const k = word.alternatives[0].content.toLowerCase();
    if (
      items.some(
        (x) =>
          x.type === "pronunciation" &&
          x.alternatives[0].content.toLowerCase() === k &&
          Math.abs(+x.start_time - start_time) < 0.34,
      )
    )
      continue;
    additions.push({
      ...word,
      speaker_label: undefined,
      start_time,
      end_time,
      disputed: true,
    });
  }
  const result = [];
  let i = 0;
  for (const w of items) {
    if (w.type === "pronunciation")
      while (i < additions.length && additions[i].start_time < +w.start_time)
        result.push(additions[i++]);
    result.push(w);
  }
  result.push(...additions.slice(i));
  return { text: renderCloud(result), count: additions.length };
}

// Only AWS recognition output is accepted here. No corpus annotations or corrections.
const key = (w) =>
  w.alternatives[0].content.toLowerCase().replace(/[^a-z0-9]/g, "");
const confidence = (w) => Number(w.alternatives[0].confidence);
const words = (items) => items.filter((w) => w.type === "pronunciation");
function mapping(a, b) {
  const votes = Array.from({ length: 4 }, () => [0, 0, 0, 0]);
  let i = 0;
  for (const w of b) {
    while (i < a.length && +a[i].end_time < +w.start_time) i++;
    for (let j = i; j < a.length && +a[j].start_time < +w.end_time; j++) {
      const x = a[j];
      const overlap =
        Math.min(+w.end_time, +x.end_time) -
        Math.max(+w.start_time, +x.start_time);
      if (x.speaker_label && w.speaker_label)
        votes[+w.speaker_label.slice(4)][+x.speaker_label.slice(4)] += overlap;
    }
  }
  let best = -1,
    ids = [];
  function visit(path, sum) {
    if (path.length === 4 && sum > best) {
      ids = path;
      best = sum;
    }
    for (let i = 0; i < 4; i++)
      if (!path.includes(i)) visit([...path, i], sum + votes[path.length][i]);
  }
  visit([], 0);
  return ids;
}
export function combine(primary, secondary) {
  const a = words(primary),
    b = words(secondary);
  if (!b.length) return primary;
  if (!a.length) return secondary;
  const ids = mapping(a, b);
  const anchors = [],
    prev = [],
    tail = [];
  let j = 0;
  for (let i = 0; i < a.length; i++) {
    const t = +a[i].start_time;
    while (j < b.length && +b[j].start_time < t - 0.65) j++;
    let h = j;
    while (h < b.length && +b[h].start_time <= t + 0.65) h++;
    for (let k = h - 1; k >= j; k--) {
      if (key(a[i]) !== key(b[k])) continue;
      let lo = 0,
        hi = tail.length;
      while (lo < hi) {
        const mid = (lo + hi) >> 1;
        if (tail[mid] < k) lo = mid + 1;
        else hi = mid;
      }
      if (tail[lo] === k) continue;
      tail[lo] = k;
      prev[lo] = { i, k, parent: prev[lo - 1] };
    }
  }
  for (let p = prev.at(-1); p; p = p.parent) anchors.push(p);
  const punctuation = new Map();
  for (const items of [primary, secondary]) {
    let last;
    for (const w of items)
      if (w.type === "pronunciation") last = w;
      else if (last) punctuation.set(last, w);
  }
  let l = 0,
    r = 0;
  const out = [];
  function emit(w, other = false, changed = false) {
    const item = { ...w };
    if (other && w.speaker_label)
      item.speaker_label = "spk_" + ids[+w.speaker_label.slice(4)];
    if (changed) item.disputed = true;
    out.push(item);
    if (punctuation.has(w)) out.push(punctuation.get(w));
  }
  function evidence(seq) {
    return seq.reduce((v, w) => v + 0.45 + confidence(w), 0);
  }
  for (const { i, k } of [...anchors.reverse(), { i: a.length, k: b.length }]) {
    const x = a.slice(l, i),
      y = b.slice(r, k);
    const other = evidence(y) > evidence(x) + 0.28;
    for (const w of other ? y : x) emit(w, other, true);
    if (i < a.length) emit(a[i]);
    l = i + 1;
    r = k + 1;
  }
  return out;
}
export function rescale(items) {
  return items.map((w) =>
    w.type !== "pronunciation"
      ? w
      : {
          ...w,
          start_time: Number(w.start_time) * 0.85,
          end_time: Number(w.end_time) * 0.85,
        },
  );
}

import { lines, content } from "./logic.js";
export function seconds(row) {
  const stamp = row?.match(/^\[(\d+(?::\d+){1,2})\]/)?.[1];
  return stamp
    ? stamp.split(":").reduce((s, v) => s * 60 + Number(v), 0)
    : null;
}
export function coverage(text, findings) {
  const chunks = new Map();
  for (const line of lines(text)) {
    const t = seconds(line);
    if (t == null || t >= 7200) continue;
    const k = Math.floor(t / 600);
    if (!chunks.has(k)) chunks.set(k, { k, rows: [], references: 0 });
    chunks.get(k).rows.push(line);
  }
  for (const f of findings) {
    if (!f.ref || f.status === "Missing from draft") continue;
    const t = seconds(f.ref);
    if (t == null) continue;
    const c = chunks.get(Math.floor(t / 600));
    if (c) c.references++;
  }
  return [...chunks.values()]
    .sort((a, b) => a.k - b.k)
    .map((c) => {
      const rank = (line) => {
        const phrase = content(line);
        if (phrase.length < 22) return -10;
        return (
          (/\b(agreed|decided|vote|deadline|will|assigned|approved|commit|due|rejected|must|include|need to)\b|₹|\$/i.test(
            phrase,
          )
            ? 5
            : 0) +
          (phrase.endsWith("?") ? 2 : 0) +
          Math.min(100, phrase.length) / 100 -
          (line.includes("[Review audio]") ? 1 : 0)
        );
      };
      let best = 0;
      c.rows.forEach((r, i) => {
        if (rank(r) > rank(c.rows[best])) best = i;
      });
      return { ...c, best };
    });
}

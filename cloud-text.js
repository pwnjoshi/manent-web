export function renderCloud(items) {
  const rows = [];
  for (const w of items) {
    const a = w.alternatives[0];
    let row = rows.at(-1);
    if (w.type === "punctuation") {
      if (row) row.text += a.content;
      continue;
    }
    const start = Number(w.start_time),
      id = w.speaker_label ? Number(w.speaker_label.split("_")[1]) + 1 : null;
    if (
      !row ||
      row.id !== id ||
      start - row.start >= 10 ||
      start - row.end > 1.4 ||
      /[.!?]$/.test(row.text)
    ) {
      row = { start, id, text: "", review: false };
      rows.push(row);
    }
    row.text += (row.text ? " " : "") + a.content;
    row.end = Number(w.end_time);
    row.review ||= !!w.disputed || Number(a.confidence) < 0.65;
  }
  if (!rows.length) throw Error("No words found in this recording.");
  return rows
    .map(
      (r) =>
        "[" +
        new Date(r.start * 1000).toISOString().slice(11, 19) +
        "] " +
        (r.id ? "Speaker " + r.id + ": " : "") +
        (r.review ? "[Review audio] " : "") +
        r.text,
    )
    .join("\n");
}

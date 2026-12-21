// Matching uses a unique timestamp in each version. Never infer line identity
// from position after a person inserts, moves or deletes a passage.
const stamp = (line) => line.match(/^\[(\d{1,2}:\d\d(?::\d\d)?)\]/)?.[1];
function byTime(lines) {
  const map = new Map();
  for (const line of lines) {
    const id = stamp(line);
    if (id) map.set(id, map.has(id) ? null : line);
  }
  return map;
}
export function mergeTranscript(base, current, enhanced) {
  if (current === base) return { text: enhanced, conflicts: [] };
  const split = (s) => s.split(/\r?\n/);
  const edited = split(current),
    proposals = split(enhanced);
  const old = byTime(split(base)),
    live = byTime(edited),
    next = byTime(proposals);
  const conflicts = [];
  const applied = new Set();
  const text = edited
    .map((line) => {
      const id = stamp(line),
        candidate = next.get(id);
      if (!candidate || live.get(id) !== line || old.get(id) !== line)
        return line;
      applied.add(id);
      return candidate;
    })
    .join(current.includes("\r\n") ? "\r\n" : "\n");
  for (const candidate of proposals) {
    if (!candidate.trim()) continue;
    const id = stamp(candidate);
    if (
      id &&
      (applied.has(id) ||
        old.get(id) === candidate ||
        live.get(id) === candidate)
    )
      continue;
    conflicts.push({ id, proposal: candidate, current: live.get(id) || "" });
  }
  return { text, conflicts };
}

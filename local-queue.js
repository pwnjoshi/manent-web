export const maxWait = 2 * 60 * 60 * 1000;
export function nextAction({ deadline, now, disabled, transcript }) {
  if (!Number.isFinite(deadline) || deadline <= 0) return "idle";
  if (transcript.trim()) return "protect";
  if (disabled) return "paused";
  return now >= deadline ? "start" : "waiting";
}
export async function queueKey(scope, audio) {
  const buffer = await (await fetch(audio)).arrayBuffer();
  const hex = async (input) =>
    Array.from(
      new Uint8Array(await crypto.subtle.digest("SHA-256", input)),
      (n) => n.toString(16).padStart(2, "0"),
    ).join("");
  return (
    "manent:wait:" +
    (await hex(
      new TextEncoder().encode(JSON.stringify([scope, await hex(buffer)])),
    ))
  );
}

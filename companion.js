export async function pairedTranscript(file, audio) {
  if (!audio) throw Error("Add the original recording first.");
  if (file.size > 3000000) throw Error("This transcript is too large.");
  const data = JSON.parse(await file.text());
  if (
    data.format !== "manent-audio-v1" ||
    typeof data.transcript !== "string" ||
    !data.transcript.trim()
  )
    throw Error("Choose a Manent transcript file.");
  const raw = await (await fetch(audio)).arrayBuffer();
  const digest = await crypto.subtle.digest("SHA-256", raw);
  const key = Array.from(new Uint8Array(digest), (x) =>
    x.toString(16).padStart(2, "0"),
  ).join("");
  if (key !== data.sha256)
    throw Error(
      "The recording and transcript don’t match. Select the original recording.",
    );
  return data.transcript;
}

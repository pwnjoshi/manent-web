// US East batch planning estimate. $0.006/minute at ₹100/USD is 1 paise/second.
// Reserve ₹10 of the ₹40 target for tax, FX movement and delivery overhead.
export const speechLimit = 3000;
export function estimateSpeech(seconds) {
  if (!Number.isFinite(seconds) || seconds <= 0) return Infinity;
  return Math.max(15, Math.ceil(seconds));
}
export const rupees = (paise) =>
  Number.isFinite(paise) ? "₹" + (paise / 100).toFixed(2) : "unknown";
export async function reserveEstimate({
  read,
  write,
  seconds,
  secondSeconds,
  dual = false,
}) {
  const charge =
    estimateSpeech(seconds) + (dual ? estimateSpeech(secondSeconds) : 0);
  if (!Number.isFinite(charge))
    throw Error(
      "Cannot verify audio duration. Use captions or on-device transcription.",
    );
  if (charge > speechLimit)
    throw Error(
      "Recording exceeds the ₹30 speech allowance. Use captions or on-device transcription.",
    );
  for (let attempt = 0; attempt < 4; attempt++) {
    const previous = await read();
    const total = (previous?.spent ?? 0) + charge;
    if (!Number.isSafeInteger(total) || total > speechLimit)
      throw Error(
        "This recording would exceed the ₹30 speech allowance including prior requests. Use captions or on-device transcription.",
      );
    if (await write(total, previous?.version)) return total;
  }
  throw Error(
    "Another request is reserving this recording. No upload started.",
  );
}

// Match neighboring waveforms to slow speech without changing pitch.
// 16 kHz mono, 40 ms windows, 20 ms overlap, search within 8 ms.
export function stretch(input) {
  const hop = 320,
    rate = 0.85,
    n = Math.ceil(input.length / rate);
  const bytes = new ArrayBuffer(44 + n * 2),
    view = new DataView(bytes);
  for (const [pos, text] of [
    [0, "RIFF"],
    [8, "WAVEfmt "],
    [36, "data"],
  ])
    for (let i = 0; i < text.length; i++)
      view.setUint8(pos + i, text.charCodeAt(i));
  for (const [pos, value] of [
    [4, 36 + n * 2],
    [16, 16],
    [24, 16000],
    [28, 32000],
    [40, n * 2],
  ])
    view.setUint32(pos, value, true);
  for (const [pos, value] of [
    [20, 1],
    [22, 1],
    [32, 2],
    [34, 16],
  ])
    view.setUint16(pos, value, true);
  const output = new Int16Array(bytes, 44),
    prev = new Float32Array(hop);
  let envelope = 0.03;
  for (let dst = 0; dst < n; dst += hop) {
    const center = Math.round(dst * rate);
    let offset = center,
      best = -Infinity;
    if (dst && center + 768 < input.length) {
      for (let x = center - 128; x <= center + 128; x += 4) {
        let cross = 0,
          power = 1e-8;
        for (let j = 0; j < hop; j += 8) {
          cross += prev[j] * input[x + j];
          power += input[x + j] ** 2;
        }
        const value = cross / Math.sqrt(power);
        if (value > best) {
          best = value;
          offset = x;
        }
      }
    }
    for (let j = 0; j < hop && dst + j < n; j++) {
      const t = dst ? j / hop : 1;
      const v = prev[j] * (1 - t) + (input[offset + j] || 0) * t;
      prev[j] = input[offset + hop + j] || 0;
      envelope +=
        (Math.abs(v) - envelope) * (Math.abs(v) > envelope ? 0.008 : 0.00052);
      const gain = Math.min(
        6,
        Math.max(1, Math.pow(0.12 / (envelope + 0.002), 0.72)),
      );
      output[dst + j] = Math.round(32767 * Math.tanh(v * gain));
    }
  }
  return bytes;
}
export async function speechCopy(file) {
  const ctx = new AudioContext({ sampleRate: 16000 });
  try {
    const audio = await ctx.decodeAudioData(await file.arrayBuffer());
    if (audio.duration > 3600)
      throw Error("Cross-check is available for recordings up to one hour.");
    const samples = audio.getChannelData(0);
    if (audio.numberOfChannels > 1) {
      const right = audio.getChannelData(1);
      for (let i = 0; i < samples.length; i++)
        samples[i] = (samples[i] + right[i]) / 2;
    }
    return new Blob([stretch(samples)], { type: "audio/wav" });
  } finally {
    await ctx.close();
  }
}

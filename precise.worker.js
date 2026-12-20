import { fromHub } from "parakeet.js";
self.onmessage = async ({ data: { mono, fast, variant = "v2" } }) => {
  try {
    let last = 0;
    const model = await fromHub("parakeet-tdt-0.6b-" + variant, {
      backend: "wasm",
      encoderQuant: "int8",
      decoderQuant: "int8",
      progress: ({ loaded, total, file }) => {
        if (Date.now() - last > 1500) {
          last = Date.now();
          self.postMessage({
            stage:
              (variant === "v2" ? "First" : "Second") +
              " model · " +
              Math.round(loaded / 1048576) +
              (total ? " / " + Math.round(total / 1048576) : "") +
              " MB",
          });
        }
      },
    });
    const sr = 16000;
    const words = [];
    // Smooth short-term levels without amplifying silent stretches.
    if (fast || variant === "v3") {
      let gain = 1;
      for (let i = 0; i < mono.length; i += 1600) {
        const end = Math.min(mono.length, i + 1600);
        let power = 0;
        for (let j = i; j < end; j++) power += mono[j] * mono[j];
        const rms = Math.sqrt(power / (end - i));
        const target =
          rms < 0.001 ? 1 : Math.min(5, Math.max(0.5, Math.sqrt(0.07 / rms)));
        for (let j = i; j < end; j++) {
          gain += (target - gain) / 500;
          mono[j] = Math.tanh(mono[j] * gain);
        }
      }
    }
    let pos = 0;
    while (pos < mono.length) {
      let end = mono.length;
      const short = variant === "v3";
      if (end - pos > sr * (short ? 23 : 32)) {
        let min = Infinity;
        for (
          let j = pos + sr * (short ? 12 : 18);
          j < pos + sr * (short ? 21 : 30);
          j += 1600
        ) {
          let energy = 0;
          for (let i = j - 1600; i < j + 1600; i++) energy += mono[i] * mono[i];
          if (energy < min) {
            end = j;
            min = energy;
          }
        }
      }
      const part = mono.slice(pos, end);
      const result = await model.transcribe(part, sr, {
        returnTimestamps: true,
        returnConfidences: true,
      });
      for (const w of result.words || [])
        words.push([
          pos / sr + w.start_time,
          pos / sr + w.end_time,
          w.text,
          w.confidence ?? 1,
        ]);
      pos = end;
      self.postMessage({
        percent: Math.floor((pos * 100) / mono.length),
        count: words.length,
      });
    }
    if (!words.length) throw Error("No speech found");
    self.postMessage({ words });
  } catch (e) {
    self.postMessage({ error: e.message, stack: e.stack });
  }
};

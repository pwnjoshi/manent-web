export async function transcribe(
  src,
  lang,
  translate = false,
  speakers = false,
  progress = () => {},
  signal,
  enhancedOptions,
) {
  const ctx = new AudioContext({ sampleRate: 16000 });
  let mono;
  try {
    const buffer = await ctx.decodeAudioData(
      await (await fetch(src, { signal })).arrayBuffer(),
    );
    if (buffer.duration > 7200) throw Error("Choose a clip under two hours");
    mono = buffer.getChannelData(0).slice();
    if (buffer.numberOfChannels > 1) {
      const right = buffer.getChannelData(1);
      for (let i = 0; i < mono.length; i++) mono[i] = (mono[i] + right[i]) / 2;
    }
  } finally {
    await ctx.close();
  }
  signal?.throwIfAborted();
  if (enhancedOptions) {
    const { enhanced } = await import("./enhanced");
    return enhanced(
      mono,
      enhancedOptions.count,
      progress,
      signal,
      enhancedOptions.fast,
    );
  }
  const worker = new Worker(new URL("./speech.worker.js", import.meta.url), {
    type: "module",
  });
  let cancel;
  try {
    return await new Promise((resolve, reject) => {
      cancel = () => reject(new DOMException("Cancelled", "AbortError"));
      signal?.addEventListener("abort", cancel, { once: true });
      worker.onmessage = ({ data }) => {
        if (data.error) reject(Error(data.error));
        else if (data.percent !== undefined) progress(data.percent);
        else if (data.text) resolve(data.text);
        else reject(Error("No speech detected"));
      };
      worker.onerror = () => reject(Error("Speech worker unavailable"));
      worker.postMessage({ mono, lang, translate, speakers }, [mono.buffer]);
    });
  } finally {
    worker.terminate();
    signal?.removeEventListener("abort", cancel);
  }
}

import { recognizeMono } from "./models.js";
import { env } from "@huggingface/transformers";
self.onmessage = async ({ data: { mono, lang, translate, speakers } }) => {
  try {
    if (
      import.meta.env.VITE_LOCAL_SPEECH === "true" &&
      lang.startsWith("en") &&
      !translate
    ) {
      env.allowRemoteModels = false;
      env.allowLocalModels = true;
      env.localModelPath = self.location.origin + "/models/";
      env.backends.onnx.wasm.wasmPaths = self.location.origin + "/models/";
    }
    const text = await recognizeMono(
      mono,
      lang,
      translate,
      speakers,
      (percent) => self.postMessage({ percent }),
      undefined,
      undefined,
      (partial) => self.postMessage({ partial }),
    );
    self.postMessage({ text });
  } catch (error) {
    self.postMessage({ error: error.message });
  }
};

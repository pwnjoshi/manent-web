// Local-only packaging for a private build. Never stages files under public/.
import { copyFileSync, mkdirSync, existsSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
const out = resolve(process.argv[2] || "phone-preview");
if (!existsSync(join(out, "index.html")))
  throw Error("Build the app before staging local speech.");
const root = "node_modules/@huggingface/transformers";
function stage(file, name) {
  const dest = join(out, "models", name);
  mkdirSync(dirname(dest), { recursive: true });
  copyFileSync(file, dest);
}
for (const [model, files] of Object.entries({
  "Xenova/whisper-base.en": [
    "config.json",
    "preprocessor_config.json",
    "generation_config.json",
    "tokenizer.json",
    "tokenizer_config.json",
    "onnx/encoder_model_quantized.onnx",
    "onnx/decoder_model_merged_quantized.onnx",
  ],
  "onnx-community/pyannote-segmentation-3.0": [
    "config.json",
    "preprocessor_config.json",
    "onnx/model.onnx",
  ],
}))
  for (const file of files)
    stage(join(root, ".cache", model, file), model + "/" + file);
for (const variant of ["", ".jsep"])
  for (const ext of ["wasm", "mjs"]) {
    const name = "ort-wasm-simd-threaded" + variant + "." + ext;
    const local = join(root, "node_modules/onnxruntime-web/dist", name);
    stage(
      existsSync(local)
        ? local
        : join("node_modules/onnxruntime-web/dist", name),
      name,
    );
  }
stage("film/embed.onnx", "embedding.onnx");
writeFileSync(
  join(out, "models", "ready.json"),
  JSON.stringify({ english: true }),
);

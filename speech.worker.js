import { recognizeMono } from "./models.js";
self.onmessage = async ({ data: { mono, lang, translate, speakers } }) => {
  try {
    const text = await recognizeMono(
      mono,
      lang,
      translate,
      speakers,
      (percent) => self.postMessage({ percent }),
    );
    self.postMessage({ text });
  } catch (error) {
    self.postMessage({ error: error.message });
  }
};

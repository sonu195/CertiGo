import { config } from "./config.js";

export async function renderPreview(bytes, stageWidth) {
  let pdfTask;
  let timer;
  try {
    const deadline = new Promise((_, reject) => {
      timer = setTimeout(() => reject(new Error("Preview timed out")), config.assetsTimeoutMs);
    });
    const renderer = (async () => {
      const pdfjs = await import("../libs/pdf.min.mjs");
      if (!timer) return null;
      pdfjs.GlobalWorkerOptions.workerSrc = new URL("../libs/pdf.worker.min.mjs", import.meta.url).href;
      pdfTask = pdfjs.getDocument({
        data: bytes,
        cMapUrl: new URL("../libs/cmaps/", import.meta.url).href,
        cMapPacked: true,
        standardFontDataUrl: new URL("../libs/standard_fonts/", import.meta.url).href,
        isEvalSupported: false,
      });
      const pdf = await pdfTask.promise;
      const page = await pdf.getPage(config.templatePage + 1);
      const natural = page.getViewport({ scale: 1 });
      const width = Math.min(1100, Math.max(300, stageWidth * Math.min(2, window.devicePixelRatio || 1)));
      const viewport = page.getViewport({ scale: Math.min(width / natural.width, 880 / natural.height) });
      const canvas = document.createElement("canvas");
      canvas.width = Math.ceil(viewport.width);
      canvas.height = Math.ceil(viewport.height);
      await page.render({ canvasContext: canvas.getContext("2d"), viewport }).promise;
      return canvas;
    })();
    return await Promise.race([deadline, renderer]);
  } finally {
    clearTimeout(timer);
    timer = null;
    if (pdfTask) await pdfTask.destroy();
  }
}

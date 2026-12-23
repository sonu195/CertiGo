import assert from "node:assert/strict";
import { readFile, writeFile, mkdir } from "node:fs/promises";
import { PDFDocument, rgb } from "pdf-lib";
import fontkit from "@pdf-lib/fontkit";
import { createCanvas, DOMMatrix, Path2D, ImageData } from "@napi-rs/canvas";
const configSource = await readFile(new URL("../js/config.js", import.meta.url), "utf8");
const { config } = await import(`data:text/javascript,${encodeURIComponent(configSource)}`);

Object.assign(globalThis, { DOMMatrix, Path2D, ImageData });

const template = await readFile(new URL("../assets/certificate-template.pdf", import.meta.url));
const pdf = await PDFDocument.load(template);
assert.equal(pdf.getPageCount(), 1);
assert.deepEqual([pdf.getPage(0).getWidth(), pdf.getPage(0).getHeight()], [842, 595]);
pdf.registerFontkit(fontkit);
const font = await pdf.embedFont(await readFile(new URL("../assets/fonts/NotoSerif-Bold.ttf", import.meta.url)));
const name = "Aisha Rahman";
const field = config.fields.name;
const width = font.widthOfTextAtSize(name, field.size);
pdf.getPage(0).drawText(name, {
  x: field.x - width / 2, y: field.y, size: field.size, font, color: rgb(17 / 255, 17 / 255, 17 / 255),
});
const bytes = await pdf.save();

const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
const document = await pdfjs.getDocument({ data: bytes.slice(), isEvalSupported: false }).promise;
const page = await document.getPage(1);
const content = await page.getTextContent();
assert.equal(content.items.map((item) => item.str).join(" "), name);
assert.equal(content.items[0].transform[5], field.y);
const viewport = page.getViewport({ scale: 1.5 });
const canvas = createCanvas(Math.ceil(viewport.width), Math.ceil(viewport.height));
await page.render({ canvasContext: canvas.getContext("2d"), viewport }).promise;
await mkdir(new URL("../test-results/", import.meta.url), { recursive: true });
await writeFile(new URL("../test-results/example-certificate.pdf", import.meta.url), bytes);
await writeFile(new URL("../test-results/example-certificate.png", import.meta.url), canvas.toBuffer("image/png"));
await document.destroy();
console.log("Template PDF, name placement, and rendered preview passed.");

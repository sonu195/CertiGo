const { readFileSync, writeFileSync } = require("node:fs");
const { PDFDocument } = require("pdf-lib");
const { createCanvas, loadImage } = require("@napi-rs/canvas");

async function build() {
  const artwork = readFileSync("assets/images/certificate-artwork.jpg");
  const pdf = await PDFDocument.create();
  pdf.setTitle("Track to Court Run 2026 Certificate of Participation");
  const page = pdf.addPage([842, 595]);
  const image = await pdf.embedJpg(artwork);
  page.drawImage(image, { x: 0, y: 0, width: 842, height: 595 });
  writeFileSync("assets/certificate-template.pdf", await pdf.save());

  const original = await loadImage(artwork);
  const preview = createCanvas(1200, Math.round(1200 * original.height / original.width));
  preview.getContext("2d").drawImage(original, 0, 0, preview.width, preview.height);
  writeFileSync("assets/images/certificate-preview.png", preview.toBuffer("image/png"));

  const logo = createCanvas(160, 160);
  logo.getContext("2d").drawImage(original, 195, 150, 510, 510, 0, 0, 160, 160);
  writeFileSync("assets/images/logo.png", logo.toBuffer("image/png"));
}

build().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});

import { config } from "./config.js";
import { CertificateError, certificateFilename } from "./validation.js";

const assets = new Map();

function cachedAsset(key, load) {
  if (!assets.has(key)) {
    assets.set(key, load().catch((error) => {
      assets.delete(key);
      throw error;
    }));
  }
  return assets.get(key);
}

function loadScript(path, library) {
  return cachedAsset(path, () => new Promise((resolve, reject) => {
    const script = document.createElement("script");
    const finish = (value) => {
      clearTimeout(timer);
      script.remove();
      if (value) resolve(value);
      else reject(new CertificateError("A certificate component could not load. Check your connection and try again."));
    };
    const timer = setTimeout(() => finish(), config.assetsTimeoutMs);
    script.src = path;
    script.onload = () => finish(globalThis[library]);
    script.onerror = () => finish();
    document.head.append(script);
  }));
}

function loadBytes(path, label) {
  return cachedAsset(path, async () => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), config.assetsTimeoutMs);
    try {
      const response = await fetch(path, { signal: controller.signal });
      if (!response.ok) throw new Error("Asset unavailable");
      return await response.arrayBuffer();
    } catch {
      throw new CertificateError(`The ${label} could not load. Check your connection and try again. If the problem continues, contact your organization.`);
    } finally {
      clearTimeout(timer);
    }
  });
}

function placeText(page, pdfLib, font, characters, field, value, position) {
  const label = field === "name" ? "name" : "Sanad number";
  if ([...value].some((character) => !characters.has(character.codePointAt(0)))) {
    throw new CertificateError(`The certificate font cannot display one or more characters in your ${label}.`, field);
  }

  const requestedSize = Math.max(position.minSize, Math.min(position.size, position.maxSize));
  const requestedWidth = font.widthOfTextAtSize(value, requestedSize);
  const size = Math.min(requestedSize, requestedSize * position.maxWidth / requestedWidth);
  if (size < position.minSize) {
    throw new CertificateError(`Your ${label} is too long to fit. Use a shorter version.`, field);
  }

  const width = font.widthOfTextAtSize(value, size);
  const offset = { left: 0, center: width / 2, right: width }[position.align];
  const x = position.x - offset;
  const crop = page.getCropBox();
  const ascent = font.heightAtSize(size, { descender: false });
  const descent = font.heightAtSize(size) - ascent;
  if (!Number.isFinite(x) || !Number.isFinite(position.y) ||
      x < crop.x || x + width > crop.x + crop.width ||
      position.y - descent < crop.y || position.y + ascent > crop.y + crop.height) {
    throw new CertificateError("The certificate text positions are outside the template. Contact your organization.");
  }

  const hex = position.color.match(/^#([\da-f]{2})([\da-f]{2})([\da-f]{2})$/i);
  const color = pdfLib.rgb(...hex.slice(1).map((part) => parseInt(part, 16) / 255));
  page.drawText(value, { x, y: position.y, size, font, color });
}

export async function generateCertificate(values) {
  const [pdfLib, template, fontkit, customFont] = await Promise.all([
    loadScript("./libs/pdf-lib.min.js", "PDFLib"),
    loadBytes(config.templatePath, "certificate template"),
    config.font.path && loadScript("./libs/fontkit.umd.min.js", "fontkit"),
    config.font.path && loadBytes(config.font.path, "certificate font"),
  ]);
  let pdf;
  try {
    pdf = await pdfLib.PDFDocument.load(template, { throwOnInvalidObject: true, updateMetadata: false });
    if (!pdf.getPages()[config.templatePage]) throw new Error("Page missing");
  } catch {
    assets.delete(config.templatePath);
    throw new CertificateError("The certificate template is damaged or missing its configured page. Contact your organization.");
  }

  let font;
  try {
    if (customFont) pdf.registerFontkit(fontkit);
    // Embed the complete font so the PDF renderer retains every glyph in the certificate.
    font = await pdf.embedFont(customFont || config.font.family);
  } catch {
    assets.delete(config.font.path);
    throw new CertificateError("The certificate font could not be used. Contact your organization.");
  }
  const characters = new Set(font.getCharacterSet());
  const page = pdf.getPage(config.templatePage);
  for (const [field, position] of Object.entries(config.fields)) {
    placeText(page, pdfLib, font, characters, field, values[field], position);
  }
  const bytes = await pdf.save();
  return { bytes, filename: certificateFilename(config.filename, values) };
}

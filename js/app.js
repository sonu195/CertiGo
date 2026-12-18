import { config } from "./config.js";
import { generateCertificate } from "./certificate.js";
import { renderPreview } from "./preview.js";
import { CertificateError, validateDetails } from "./validation.js";

const byId = (id) => document.getElementById(id);
const form = byId("certificate-form");
const fields = {
  name: { input: byId("participant-name"), error: byId("name-error") },
  sanad: { input: byId("sanad-number"), error: byId("sanad-error") },
};
const generate = byId("generate");
const actions = byId("result-actions");
const status = byId("status");
const error = byId("error");
const download = byId("download");
const openPdf = byId("open-pdf");
const sample = byId("sample-preview");
const fallback = byId("preview-fallback");
const stage = byId("preview-stage");
const description = byId("preview-description");
const badgeText = byId("preview-badge").lastChild;
let preview = byId("rendered-preview");
let pdfUrl;
let busy = false;

function showFieldError(key, message = "") {
  const { input, error: fieldError } = fields[key];
  fieldError.textContent = message;
  fieldError.hidden = !message;
  if (message) input.setAttribute("aria-invalid", "true");
  else input.removeAttribute("aria-invalid");
}

function setBusy(value) {
  busy = value;
  generate.disabled = value;
  generate.querySelector(".spinner").hidden = !value;
  generate.querySelector(".button-icon").hidden = value;
  byId("generate-label").textContent = value ? "Generating…" : "Generate Certificate";
  for (const { input } of Object.values(fields)) input.readOnly = value;
}

function revokePdf() {
  if (pdfUrl) URL.revokeObjectURL(pdfUrl);
  pdfUrl = undefined;
  download.removeAttribute("href");
  openPdf.removeAttribute("href");
}

function showSample() {
  const available = config.previewImage && !(sample.complete && sample.naturalWidth === 0);
  sample.hidden = !available;
  fallback.hidden = Boolean(available);
  fallback.textContent = available ? "" : "Your certificate will appear here after generation.";
  badgeText.textContent = available ? "Sample" : "Preview";
}

async function showPreview(bytes, url) {
  sample.hidden = true;
  fallback.textContent = "Rendering your certificate preview…";
  fallback.hidden = false;
  stage.setAttribute("aria-busy", "true");
  try {
    const canvas = await renderPreview(bytes, stage.clientWidth);
    if (pdfUrl !== url) return;
    canvas.id = preview.id;
    canvas.setAttribute("role", "img");
    canvas.setAttribute("aria-label", "Personalized certificate preview");
    preview.replaceWith(canvas);
    preview = canvas;
    fallback.hidden = true;
  } catch {
    if (pdfUrl !== url) return;
    fallback.textContent = "The preview could not load. Use Open PDF to view your certificate.";
  } finally {
    if (pdfUrl === url) stage.removeAttribute("aria-busy");
  }
}

function startDownload() {
  if (!pdfUrl) throw new Error("PDF unavailable");
  download.click();
}

function showResult({ bytes, filename }) {
  pdfUrl = URL.createObjectURL(new Blob([bytes], { type: "application/pdf" }));
  download.href = pdfUrl;
  download.download = filename;
  openPdf.href = pdfUrl;
  actions.hidden = false;
  byId("details-title").textContent = "Your certificate";
  byId("details-description").hidden = true;
  status.textContent = config.autoDownload
    ? "Your certificate is ready. Use Download Certificate if the download doesn’t start."
    : "Your certificate is ready.";
  description.textContent = "Your personalized certificate is ready to view.";
  badgeText.textContent = "Ready";
  download.focus();
  if (config.autoDownload) {
    try {
      startDownload();
    } catch {
      error.textContent = "The automatic download could not start. Use Download Certificate or Open PDF.";
    }
  }
  // PDF.js may transfer the typed array to its worker. The Blob above already holds the download.
  void showPreview(bytes, pdfUrl);
}

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (busy || pdfUrl) return;
  status.textContent = "";
  error.textContent = "";
  const { values, errors } = validateDetails(fields.name.input.value, fields.sanad.input.value);
  for (const key of Object.keys(fields)) showFieldError(key, errors[key]);
  const invalid = Object.keys(errors)[0];
  if (invalid) {
    fields[invalid].input.focus();
    return;
  }

  setBusy(true);
  status.textContent = "Preparing your certificate…";
  try {
    const certificate = await generateCertificate(values);
    form.hidden = true;
    showResult(certificate);
    form.reset();
  } catch (failure) {
    form.hidden = false;
    status.textContent = "";
    if (failure instanceof CertificateError && failure.field) {
      showFieldError(failure.field, failure.message);
      fields[failure.field].input.readOnly = false;
      fields[failure.field].input.focus();
    } else {
      error.textContent = failure instanceof CertificateError
        ? failure.message
        : "We couldn’t generate your certificate. Try again, or contact your organization if the problem continues.";
    }
  } finally {
    setBusy(false);
  }
});

for (const [key, { input }] of Object.entries(fields)) {
  input.addEventListener("input", () => showFieldError(key));
}

download.addEventListener("click", (event) => {
  if (!pdfUrl) {
    event.preventDefault();
    error.textContent = "The PDF is no longer available. Generate a new certificate.";
  } else if (event.isTrusted) {
    status.textContent = "If the PDF doesn’t save, use Open PDF and save it from your browser.";
  }
});

byId("reset").addEventListener("click", () => {
  revokePdf();
  stage.removeAttribute("aria-busy");
  preview.hidden = true;
  preview.width = preview.height = 0;
  actions.hidden = true;
  byId("details-title").textContent = "Participant details";
  byId("details-description").hidden = false;
  status.textContent = "";
  error.textContent = "";
  description.textContent = "Your details will appear here after generation.";
  showSample();
  form.hidden = false;
  fields.name.input.focus();
});

window.addEventListener("pagehide", (event) => {
  if (!event.persisted) revokePdf();
});

byId("organization").textContent = config.organization.name;
byId("footer-organization").textContent = config.organization.name;
byId("brand-logo").src = config.organization.logo;
document.querySelector('link[rel="icon"]').href = config.organization.logo;
document.title = `Certificate Portal · ${config.organization.name}`;
sample.addEventListener("error", () => {
  if (!pdfUrl) showSample();
});
sample.addEventListener("load", () => {
  if (!pdfUrl) showSample();
});
if (config.previewImage) sample.src = config.previewImage;
showSample();

if (typeof fetch === "function" && typeof AbortController === "function" &&
    typeof TextEncoder === "function" && typeof URL.createObjectURL === "function") {
  form.noValidate = true;
  generate.disabled = false;
} else {
  error.textContent = "This browser can’t create PDF certificates. Open this page in an updated browser.";
}

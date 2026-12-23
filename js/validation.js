const nameLetters = /^[\p{Script=Latin}\p{Script=Greek}\p{Script=Cyrillic}\p{Mark} .,'’\-‐‑]+$/u;
const anyLetter = /\p{Letter}/u;

export class CertificateError extends Error {
  constructor(message, field) {
    super(message);
    this.field = field;
  }
}

export function validateDetails(name) {
  const values = {
    name: name.trim().normalize("NFC").replace(/ +/g, " "),
  };
  const errors = {};

  if (!values.name) errors.name = "Enter your participant name.";
  else if ([...values.name].length > 120) errors.name = "Enter a name with 120 characters or fewer.";
  else if (!nameLetters.test(values.name) || !anyLetter.test(values.name)) {
    errors.name = "Use Latin, Greek, or Cyrillic letters, spaces, and common name punctuation.";
  }

  return { values, errors };
}

export function certificateFilename(pattern, { name }, now = new Date()) {
  const clean = (value) => value.replace(/[^\p{Letter}\p{Mark}\p{Number}._-]+/gu, "_");
  const encoder = new TextEncoder();
  const pad = (value, width = 2) => String(value).padStart(width, "0");
  const timestamp = `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}_${pad(now.getHours())}${pad(now.getMinutes())}${pad(now.getSeconds())}_${pad(now.getMilliseconds(), 3)}`;
  const format = pattern.replace(/\.pdf$/i, "").replaceAll("{timestamp}", timestamp);
  const nameSlots = format.split("{name}").length - 1;
  const fixedBytes = encoder.encode(clean(format.replaceAll("{name}", ""))).length;
  // Keep generated filenames within common filesystem limits.
  const nameBudget = Math.floor((230 - fixedBytes) / Math.max(1, nameSlots));
  const personalized = format.replaceAll("{name}", truncate(clean(name), nameBudget));
  let safeName = truncate(clean(personalized), 230).replace(/^\.+|\.+$/g, "") || "Certificate";
  if (/^(?:con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)/i.test(safeName)) safeName = "_" + safeName;
  return safeName + ".pdf";

  function truncate(value, limit) {
    let length = 0;
    let result = "";
    for (const character of value) {
      length += encoder.encode(character).length;
      if (length > limit) break;
      result += character;
    }
    return result;
  }
}

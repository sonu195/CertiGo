const nameLetters = /^[\p{Script=Latin}\p{Script=Greek}\p{Script=Cyrillic}\p{Mark} .,'’\-‐‑]+$/u;
const anyLetter = /\p{Letter}/u;
const sanadCharacters = /^[A-Za-z0-9][A-Za-z0-9._/-]*$/;

export class CertificateError extends Error {
  constructor(message, field) {
    super(message);
    this.field = field;
  }
}

export function validateDetails(name, sanad) {
  const values = {
    name: name.trim().normalize("NFC").replace(/ +/g, " "),
    sanad: sanad.trim(),
  };
  const errors = {};

  if (!values.name) errors.name = "Enter your participant name.";
  else if ([...values.name].length > 120) errors.name = "Enter a name with 120 characters or fewer.";
  else if (!nameLetters.test(values.name) || !anyLetter.test(values.name)) {
    errors.name = "Use Latin, Greek, or Cyrillic letters, spaces, and common name punctuation.";
  }

  if (!values.sanad) errors.sanad = "Enter your Sanad number.";
  else if (values.sanad.length > 32) errors.sanad = "Enter a Sanad number with 32 characters or fewer.";
  else if (!sanadCharacters.test(values.sanad)) {
    errors.sanad = "Start with a letter or number. You can also use periods, hyphens, underscores, and slashes.";
  }

  return { values, errors };
}

export function certificateFilename(pattern, { name, sanad }) {
  const clean = (value) => value.replace(/[^\p{Letter}\p{Mark}\p{Number}._-]+/gu, "_");
  const encoder = new TextEncoder();
  const format = pattern.replace(/\.pdf$/i, "").replaceAll("{sanad}", clean(sanad));
  const nameSlots = format.split("{name}").length - 1;
  const fixedBytes = encoder.encode(clean(format.replaceAll("{name}", ""))).length;
  // Reserve room for the Sanad number when truncating a long Unicode name.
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

export const config = {
  templatePath: "./assets/certificate-template.pdf",
  templatePage: 0,
  previewImage: "./assets/images/certificate-preview.png",
  organization: {
    name: "Track to Court Run 2026",
    logo: "./assets/images/logo.png",
  },
  assetsTimeoutMs: 20000,
  autoDownload: false,
  filename: "Track_to_Court_Certificate_{name}_{timestamp}.pdf",
  font: {
    family: "TimesRoman",
    path: "./assets/fonts/NotoSerif-Bold.ttf",
  },
  fields: {
    name: {
      x: 548, y: 391,
      align: "center", maxWidth: 376,
      size: 19, minSize: 11, maxSize: 20,
      color: "#111111",
    },
  },
};

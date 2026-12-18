export const config = {
  templatePath: "./assets/certificate-template.pdf",
  templatePage: 0,
  previewImage: "./assets/images/certificate-preview.png",
  organization: {
    name: "Meridian Learning Institute",
    logo: "./assets/images/logo.png",
  },
  assetsTimeoutMs: 20000,
  autoDownload: false,
  filename: "Certificate_{name}_{sanad}.pdf",
  font: {
    family: "TimesRoman",
    path: "./assets/fonts/NotoSerif-MediumItalic.ttf",
  },
  fields: {
    name: {
      x: 421, y: 293,
      align: "center", maxWidth: 590,
      size: 43, minSize: 16, maxSize: 46,
      color: "#174635",
    },
    sanad: {
      x: 421, y: 140,
      align: "center", maxWidth: 260,
      size: 16, minSize: 10, maxSize: 18,
      color: "#174635",
    },
  },
};

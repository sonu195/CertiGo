# Track to Court certificate portal

Participants enter their name to preview and download a personalized PDF certificate for **Track to Court Run 2026**. The certificate uses the supplied artwork, including its logos, signatures, and event wording. The participant name is added as PDF text above the dotted line.

The site uses HTML, CSS, and vanilla JavaScript. PDF-Lib adds the name to the template, and PDF.js renders the result for the browser preview. Details stay in the participant's browser; there is no backend or database.

## Run locally

Serve the project folder over HTTP, then open the local URL. For example:

```sh
python -m http.server 8080 --bind 127.0.0.1
```

Open `http://127.0.0.1:8080/`, enter a name, and select **Generate Certificate**. Use **Download Certificate** to save the PDF. Each downloaded filename includes the participant name and the current local timestamp in `YYYYMMDD_HHmmss_SSS` format.

## Certificate assets

- `assets/images/certificate-artwork.jpg` is the original supplied design.
- `assets/certificate-template.pdf` embeds the full resolution design on one 842 × 595 point landscape page.
- `assets/images/certificate-preview.png` is a smaller image shown before generation.
- `assets/images/logo.png` is a crop of the certificate emblem for the site header and icon.

To rebuild the PDF and preview from the included artwork, run `node tools/build-certificate-assets.cjs`. This helper needs the development packages `pdf-lib` and `@napi-rs/canvas`. The published site does not need Node or those packages.

The participant name position, font size, and maximum width are set in `js/config.js`. PDF coordinates start at the bottom left. The default center is `(548, 391)` on the 842 × 595 point page. The name uses 19-point `assets/fonts/NotoSerif-Bold.ttf`. If you replace the artwork, check the name placement in a generated PDF.

## Publish

The site can be hosted as static files, including on GitHub Pages. Publish `index.html`, `.nojekyll`, `css/`, `js/`, `libs/`, and `assets/` at the site root. All asset paths are relative, so the site also works below a repository subpath.

## Check

Run `node tests/template.mjs` to verify the PDF dimensions, name placement, and rendering. It writes example files under the ignored `test-results/` directory. Run `node tests/smoke.mjs` for the browser workflow when Chrome or Edge and `playwright-core` are available.

The certificate reflects self-entered information. The portal does not verify attendance or identity.

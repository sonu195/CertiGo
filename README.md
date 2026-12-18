# Certificate Portal

Participants enter their name and Sanad number to preview and download a personalized certificate. The portal ships with a landscape sample for the fictional Meridian Learning Institute. Replace the sample PDF and branding with your organization’s assets before sharing the site with participants.

The application uses HTML, CSS, and vanilla JavaScript. PDF-Lib adds text to the original PDF and Fontkit embeds the chosen font. PDF.js renders the personalized page to a canvas so that the preview works independently of the browser’s built-in PDF viewer. All runtime scripts, fonts, and images are served from the project directory. There is no build step, backend, database, or API key.

## Run locally

Serve the folder over HTTP. JavaScript modules, the PDF template, and the preview worker need an HTTP origin.

With XAMPP, place the folder in `htdocs`, start Apache, and open `http://localhost/CertificatePortal/`. If Apache uses a different port, include it in the URL.

With Python 3, run this from the project root and open `http://127.0.0.1:8080/`.

```sh
python -m http.server 8080 --bind 127.0.0.1
```

Enter `Aisha Rahman` and `0042-A`, select **Generate Certificate**, then **Download Certificate**. The sample download is named `Certificate_Aisha_Rahman_0042-A.pdf`. **Open PDF** is available if the browser handles saving or sharing through its PDF viewer.

## Replace the certificate and branding

1. Export a clean PDF with empty space for the participant name and Sanad number. Use a trusted, unencrypted template. Retain its source design file for future revisions.
2. Replace `assets/certificate-template.pdf` or change `templatePath` in [js/config.js](js/config.js). Set `templatePage` to the zero-based page index. The app previews and adds text to that page and includes all original pages in the download.
3. Set each field’s `x` and `y` in PDF points. Coordinates use the PDF’s unrotated page space, typically measured from the bottom-left. The `y` position is the baseline and the `x` position is the anchor specified by `align`. For a 595-point-high unrotated page with origin `(0, 0)`, a baseline 302 points below the top has `y: 293`. Imported PDFs can have a nonzero crop-box origin or page rotation. Export with the desired orientation and rotation flattened if calibrating against screen coordinates.
4. Set `align` to `left`, `center`, or `right`. Set `size`, `minSize`, `maxSize`, `maxWidth` in points, and `color` as six-digit hex. The app reduces the text size to fit and asks for a shorter value if fitting would require going below `minSize`. Keep generous clearance from nearby design elements for ascenders, descenders, and italic overhang. The app checks page bounds. Use the preview and a downloaded test PDF to check spacing against the artwork.
5. Replace `assets/images/certificate-preview.png` with an image exported from the template using fictional details. Update `previewImage` if you change its path, or set it to `null` to omit the initial image.
6. Change `organization.name` and `organization.logo` in the config. To make initial branding match while the module loads, also update the fallback name, title, image source, icon, and preview image source in `index.html`. The organization name printed inside the PDF comes from the design file. The site palette is under `:root` in `css/style.css`.

### Fonts and accepted input

The sample embeds Noto Serif Medium Italic and accepts Latin, Greek, and Cyrillic names, including diacritics and common punctuation. The app trims outer whitespace, normalizes names to NFC, and checks that the selected font contains the required glyphs. Set `font.path` to a locally hosted, embeddable static TTF or OTF font and test real names before distributing it. To use a PDF standard font, set `font.path` to `null` and use a PDF-Lib `StandardFonts` key, such as `TimesRoman` or `Helvetica`, in `font.family`. Standard fonts have narrower character coverage.

Sanad numbers are case-preserving strings. They start with an ASCII letter or digit and may contain ASCII letters, digits, periods, underscores, hyphens, and slashes. The form accepts up to 120 name characters and 32 Sanad characters. To support additional name scripts, review the validation rule in `js/validation.js` and verify the resulting PDF with a suitable font. Complex shaping and right-to-left layout require additional implementation and testing.

### Download options

Set `autoDownload` to `true` to request a download as soon as the PDF is ready. The default is `false`. **Download Certificate** and **Open PDF** remain available in both modes. Browser policy controls automatic downloads and the portal cannot observe whether the browser saved a file. Set `filename` with the `{name}` and `{sanad}` placeholders. Filename punctuation may be replaced for filesystem compatibility, while the text inside the PDF keeps its original characters.

## Publish with GitHub Pages

1. Create a public repository in a GitHub Free account. This setup uses the included GitHub Pages subdomain and requires no paid domain, infrastructure, or billing method. [Creating a GitHub Pages site](https://docs.github.com/en/pages/getting-started-with-github-pages/creating-a-github-pages-site)
2. Upload or push the project files to the repository’s `main` branch. Keep `index.html`, `.nojekyll`, `css/`, `js/`, `libs/`, and `assets/` at the repository root. Omit local `node_modules/` and test output.
3. In **Settings → Pages**, set **Source** to **Deploy from a branch**, choose `main` and `/(root)`, and select **Save**. The included `.nojekyll` file enables direct static publishing. [Configuring a publishing source](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site)
4. After the deployment succeeds, open the HTTPS URL shown in **Settings → Pages**, typically `https://USERNAME.github.io/REPOSITORY/`. Confirm **Enforce HTTPS** is enabled. [Securing GitHub Pages with HTTPS](https://docs.github.com/en/pages/getting-started-with-github-pages/securing-your-github-pages-site-with-https)
5. Generate and download a PDF from the deployed URL. Verify that the template, fonts, canvas preview, and logo load from the repository subpath. Test your phone’s save or share flow before sending the link.

GitHub Pages currently documents a 1 GB published-site cap, a soft monthly bandwidth limit of 100 GB, a soft limit of 10 builds per hour for branch publishing, and a 10-minute deployment timeout. Rate limits may apply and Pages usage restrictions apply to the host. [GitHub Pages limits](https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits)

## Performance and privacy

The initial page fetches the interface and a static preview. The first valid generation loads the PDF template, PDF-Lib, Fontkit, and the configured font in parallel. A successful PDF triggers the preview module and worker. The browser can reuse static HTTP assets and the open page reuses the template and font bytes. The finished PDF is held in a browser object URL, which is released when the participant starts over or leaves the page.

The sample uses about 4.1 MB of uncompressed static assets per complete cold visit including preview. At 300–500 cold visits this is about 1.23–2.05 GB before HTTP compression or browser caching. PDF generation and downloads add no server-side processing or generated PDF traffic. Recalculate the estimate if you add a large template or font. The local load test exercises static delivery and does not measure GitHub Pages throughput. See [test results](tests/TEST_CASES.md).

The app does not transmit participant inputs, store them in browser storage, or run analytics. The web host still receives ordinary requests for static assets. Participants enter their own details. The portal does not verify participant identity, attendance, Sanad ownership, or certificate authenticity.

## Testing and troubleshooting

Use [the test cases and results](tests/TEST_CASES.md) to validate a new template or deployment. The optional automated tests require Node.js 20 or later and a local Chrome or Edge installation. No npm dependencies are required to run the website.

```sh
npm install --no-save --no-package-lock playwright-core@1.66.0
node tests/smoke.mjs
node tests/smoke.mjs --load
```

Set `CERTIFICATE_TEST_BROWSER` to an Edge or Chrome executable to select it explicitly. Set `CERTIFICATE_TEST_SCREENSHOTS=1` to save layout screenshots under the ignored `test-results/` folder.

| Symptom | What to check |
| --- | --- |
| Generate button is unavailable | Serve the folder over HTTP or HTTPS, enable JavaScript, and use a current browser. Check that the server delivers `.js` and `.mjs` as JavaScript. |
| Template or font cannot load | Check the configured asset paths, exact filename case, connection, and that the referenced files were published. Retry after a temporary interruption. |
| Template is damaged or missing its page | Confirm the file opens in a PDF viewer, export an unencrypted copy, and check `templatePage`. |
| Text clips, overlaps, or cannot fit | Adjust the baseline and width or free space in the template. Test an ordinary name, a long name with descenders, and the longest expected Sanad number. |
| Some characters are rejected | Confirm the characters are accepted by the name validation rule and covered by your embedded font. |
| Preview is unavailable | Use **Open PDF** or **Download Certificate**. Verify that the preview module and worker load with the correct MIME type. |
| PDF does not save automatically | Select **Download Certificate**. On mobile, open the PDF and use the browser’s share or save controls if needed. |

## Third-party assets

- PDF-Lib 1.17.1 and PDF.js 4.10.38 legacy browser distribution are included with their upstream licenses under `libs/`. PDF.js loads only the standard fonts and packed character maps needed for a given document.
- The locally bundled Fontkit 1.1.1 release and its attribution are documented in [the Fontkit notice](libs/fontkit-NOTICE.md).
- Noto Serif, DM Sans, and Playfair Display use the SIL Open Font License. Their license files are included in `assets/fonts/`.

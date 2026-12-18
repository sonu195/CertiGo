# Certificate Portal test cases and results

## Automated checks

Run `node tests/smoke.mjs` using Node.js 20 or later after installing the optional Playwright dependency documented in the README. The test serves the app under `/CertificatePortal/` on a loopback-only port to exercise repository-relative paths. Add `--load` to include the static delivery test.

| Case | Verification | Result |
| --- | --- | --- |
| Required fields and keyboard focus | Submit both fields empty and check both messages and focus on the first field. | Pass |
| Invalid characters and length | Reject angle brackets in names, asterisks in Sanad numbers, names above the character limit, and a name too wide at the minimum size. | Pass |
| Personalized PDF and leading zeros | Download a PDF for `Zoë D’Ávila-Мирова` with `0007/A-2`. Parse the downloaded file and check the exact string values, baseline coordinates, centered placement, original page box, orientation, and artwork text. | Pass |
| Long name | Download with a long name and verify the text uses a smaller size, remains centered, and fits the width limit. | Pass |
| Consecutive generation and cleanup | Generate again, check cleared fields, verify the old PDF URL is revoked, and confirm the template fetch is reused. | Pass |
| Duplicate submission | Dispatch two immediate submits and verify one fresh template request. | Pass |
| Responsive layout | Emulate a 375 × 812 touch viewport, check one column and no horizontal overflow, and render a personalized PDF canvas. | Pass |
| Manual and automatic downloads | Capture a manually downloaded PDF and an automatic download in the touch viewport. Confirm the Open PDF link points to the downloadable PDF. | Pass |
| Unavailable or corrupt assets | Simulate a missing template, a corrupt PDF, a failed Fontkit load, and an interrupted template request. Check that generation recovers when the assets are available again. | Pass |
| Preview failure | Abort the renderer request and verify the application shows a fallback message while the PDF remains downloadable. | Pass |
| Request privacy | Inspect the application flow for static GET requests to the same origin and browser-generated blob URLs only. | Pass |

Tested on Windows with Chrome 158.0.8127.108 and Edge 159.0.4402.55 in headless mode. Desktop and mobile-sized screenshots were reviewed visually, including the Greek name `Άννα Παππά` and Sanad number `001-A` in the personalized canvas. Apache also returned HTTP 200 and the expected content types for the portal, PDF template, and `.mjs` renderer on the local XAMPP install.

## Static delivery test

500 overlapping virtual visits requested 22 uncached assets each, with up to 64 concurrent local HTTP connections. All 11,000 requests returned HTTP 200. The run took about 9.9 seconds on loopback. The sample transferred approximately 4.1 MB per full virtual visit, or about 2.05 GB total before transport compression. At 300 visits, the same asset set is about 1.23 GB. The test measured local file delivery. Individual PDF generation runs in the visitor’s browser.

## Manual acceptance checks

Repeat these checks after branding, template, or font changes and after publishing.

1. Load the HTTPS deployment in desktop Chrome, Edge, Firefox, and Safari. Tab through the form and actions. Verify focus is visible, Enter submits, and validation and generation feedback are announced with a screen reader.
2. Open the site on a physical Android phone, an iPhone, and a tablet. Check both orientations and zoom. Generate and save a PDF in Android Chrome and iOS Safari, including the **Open PDF** fallback and the mobile browser’s save or share action.
3. Compare the preview and downloaded PDF at high zoom against your source artwork. Check a long name, accents or punctuation used by participants, and a long Sanad number. For a multipage, portrait, cropped, or rotated template, verify that the preview shows the configured page and that the downloaded document retains every page and its orientation.
4. Set `autoDownload` to `true` in your test config, then use a browser where automatic downloads are blocked. Verify a manual save remains possible. Under a throttled connection, check the loading indicator, temporarily interrupt a first generation, then reconnect and retry.
5. Inspect the deployment’s network requests and confirm the template, fonts, renderer, and worker all resolve under the expected GitHub Pages project path.

Physical Android and iOS devices, tablet hardware, desktop Firefox and Safari, screen readers, browser-level download blocking, print fidelity, production alternate templates, and GitHub Pages throughput remain unverified.

# Certificate checks

## Automated results

`node tests/template.mjs` passed. It checked the supplied artwork PDF as a single 842 × 595 point page, placed an example participant name at the configured coordinates, extracted that name from the output PDF, and rendered the page. The example PDF and PNG are written under `test-results/`.

`node tests/smoke.mjs` passed on Windows with headless Chrome 159.0.8154.108. It checked name validation, timestamped PDF filenames and download, PDF coordinates, long name fitting, repeat generation, template caching, duplicate submissions, mobile layout and download, asset failure recovery, preview fallback, and same-origin requests.

## Manual checks before sharing

1. Open a generated PDF and confirm the participant name appears above the dotted line without covering other certificate text.
2. Check desktop and phone layouts in the browsers participants will use.
3. Print or save a sample PDF and inspect the artwork at full size.
4. If the site is published under a subpath, confirm the PDF template, font, and preview all load there.

The automated browser test does not verify print fidelity or physical mobile devices.

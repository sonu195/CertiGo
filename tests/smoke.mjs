import assert from "node:assert/strict";
import { mkdtemp, readFile, rm, stat } from "node:fs/promises";
import { Agent, createServer, get } from "node:http";
import { tmpdir } from "node:os";
import { extname, join, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright-core";

const mount = "/CertificatePortal/";
const root = fileURLToPath(new URL("..", import.meta.url));
const types = {
  ".html": "text/html", ".js": "text/javascript", ".mjs": "text/javascript",
  ".css": "text/css", ".pdf": "application/pdf", ".png": "image/png",
  ".ttf": "font/ttf", ".woff2": "font/woff2",
};
const server = createServer(async (request, response) => {
  const pathname = new URL(request.url, "http://localhost").pathname;
  const relative = pathname.slice(mount.length) || "index.html";
  const filename = resolve(root, relative);
  try {
    if (!pathname.startsWith(mount) || !filename.startsWith(resolve(root) + sep)) throw new Error("Invalid path");
    const bytes = await readFile(filename);
    response.writeHead(200, { "Content-Type": types[extname(filename)] || "application/octet-stream" });
    response.end(bytes);
  } catch {
    response.writeHead(404).end();
  }
});
await new Promise((ready) => server.listen(0, "127.0.0.1", ready));
const origin = `http://127.0.0.1:${server.address().port}`;
const url = origin + mount;
const output = await mkdtemp(join(tmpdir(), "certificate-tests-"));

const nameInput = (page) => page.getByLabel("Participant Name");
const sanadInput = (page) => page.getByLabel("Sanad Number");
const generate = (page) => page.getByRole("button", { name: "Generate Certificate", exact: true });
const downloadLink = (page) => page.getByRole("link", { name: "Download Certificate" });

async function enter(page, name, sanad) {
  await nameInput(page).fill(name);
  await sanadInput(page).fill(sanad);
  await generate(page).click();
}

async function downloadPdf(page, action, expectedFilename) {
  const [download] = await Promise.all([page.waitForEvent("download"), action()]);
  assert.equal(download.suggestedFilename(), expectedFilename);
  const path = join(output, expectedFilename);
  await download.saveAs(path);
  const bytes = await readFile(path);
  assert.ok(bytes.subarray(0, 5).equals(Buffer.from("%PDF-")));
  return [...bytes];
}

async function extractFirstPage(page, bytes) {
  return page.evaluate(async (bytes) => {
    const renderer = await import("./libs/pdf.min.mjs");
    renderer.GlobalWorkerOptions.workerSrc = "./libs/pdf.worker.min.mjs";
    const task = renderer.getDocument({
      data: Uint8Array.from(bytes),
      standardFontDataUrl: new URL("./libs/standard_fonts/", location.href).href,
      isEvalSupported: false,
    });
    try {
      const document = await task.promise;
      const certificate = await document.getPage(1);
      const content = await certificate.getTextContent();
      return {
        view: certificate.view, rotate: certificate.rotate,
        items: content.items.filter((item) => item.str).map(({ str, width, transform }) => ({ str, width, transform })),
      };
    } finally {
      await task.destroy();
    }
  }, bytes);
}

function checkText(items, text, y, maxWidth) {
  const matches = items.filter((item) => item.transform[5] === y);
  assert.equal(matches.map((item) => item.str).join(" ").replace(/ +/g, " "), text);
  const left = matches[0].transform[4];
  const last = matches.at(-1);
  const right = last.transform[4] + last.width;
  assert.ok(Math.abs((left + right) / 2 - 421) < 3);
  assert.ok(right - left <= maxWidth + 1);
  return matches[0].transform[0];
}

try {
  const browser = await chromium.launch({
    executablePath: process.env.CERTIFICATE_TEST_BROWSER || undefined,
    channel: process.env.CERTIFICATE_TEST_BROWSER ? undefined : "chrome",
    headless: true,
  });
  try {
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
    const pageErrors = [];
    const requests = [];
    page.on("pageerror", (error) => pageErrors.push(error.message));
    page.on("request", (request) => requests.push({ url: request.url(), method: request.method() }));
    await page.goto(url);
    await generate(page).click();
    await page.getByText("Enter your participant name.").waitFor();
    await page.getByText("Enter your Sanad number.").waitFor();
    assert.equal(await nameInput(page).evaluate((element) => document.activeElement === element), true);
    await enter(page, "Invalid <name>", "00*2");
    await page.getByText(/Use Latin, Greek, or Cyrillic letters/).waitFor();
    await page.getByText(/Start with a letter or number/).waitFor();
    await enter(page, "A".repeat(121), "0001");
    await page.getByText(/120 characters or fewer/).waitFor();
    await enter(page, "W".repeat(120), "0001");
    await page.getByText(/Your name is too long to fit/).waitFor();

    let templateRequests = 0;
    await page.route("**/certificate-template.pdf", (route) => {
      templateRequests++;
      return route.continue();
    });
    await nameInput(page).fill("  Zoë   D’Ávila-Мирова  ");
    await sanadInput(page).fill(" 0007/A-2 ");
    await page.evaluate(() => {
      const form = document.getElementById("certificate-form");
      form.requestSubmit();
      form.requestSubmit();
    });
    await page.locator("canvas[role=img]:visible").waitFor();
    assert.equal(templateRequests, 0, "The successful template should be reused in memory");
    const first = await downloadPdf(page, () => downloadLink(page).click(), "Certificate_Zoë_D_Ávila-Мирова_0007_A-2.pdf");
    const firstPage = await extractFirstPage(page, first);
    assert.deepEqual(firstPage.view, [0, 0, 842, 595]);
    assert.equal(firstPage.rotate, 0);
    assert.ok(firstPage.items.some(({ str }) => str === "Certificate of Completion"));
    assert.equal(checkText(firstPage.items, "Zoë D’Ávila-Мирова", 293, 590), 43);
    assert.equal(checkText(firstPage.items, "0007/A-2", 140, 260), 16);
    const previousBlob = await downloadLink(page).getAttribute("href");
    assert.equal(await page.getByRole("link", { name: "Open PDF" }).getAttribute("href"), previousBlob);
    await page.getByRole("button", { name: "Generate Another Certificate" }).click();
    assert.equal(await nameInput(page).inputValue(), "");
    assert.equal(await page.evaluate(async (url) => {
      try { await fetch(url); return false; } catch { return true; }
    }, previousBlob), true, "Reset should revoke the generated PDF URL");

    const longName = "Alexandria Maria Alexandra Williams-Sutherland de la Cruz";
    await enter(page, longName, "00008");
    const second = await downloadPdf(page, () => downloadLink(page).click(), "Certificate_Alexandria_Maria_Alexandra_Williams-Sutherland_de_la_Cruz_00008.pdf");
    const secondPage = await extractFirstPage(page, second);
    const size = checkText(secondPage.items, longName, 293, 590);
    assert.ok(size >= 16 && size < 43);
    assert.equal(templateRequests, 0);
    assert.deepEqual(pageErrors, []);
    assert.ok(requests.every((request) => request.method === "GET" && (request.url.startsWith(origin) || request.url.startsWith("blob:"))));

    const phone = await browser.newPage({ viewport: { width: 375, height: 812 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true });
    await phone.route("**/js/config.js", async (route) => {
      const response = await route.fetch();
      const config = (await response.text()).replace("autoDownload: false", "autoDownload: true");
      await route.fulfill({ response, body: config });
    });
    await phone.goto(url);
    assert.equal(await phone.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), true);
    assert.equal(await phone.evaluate(() => getComputedStyle(document.querySelector(".workspace")).gridTemplateColumns.split(" ").length), 1);
    await downloadPdf(phone, () => enter(phone, "Άννα Παππά", "001-A"), "Certificate_Άννα_Παππά_001-A.pdf");
    await phone.locator("canvas[role=img]:visible").waitFor();
    assert.equal(await phone.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), true);
    assert.match(await phone.getByRole("status").textContent(), /if the download doesn’t start/i);

    const failures = await browser.newPage();
    let failure = "missing";
    let fetches = 0;
    await failures.route("**/certificate-template.pdf", (route) => {
      fetches++;
      if (failure === "missing") return route.fulfill({ status: 404, body: "Not found" });
      if (failure === "corrupt") return route.fulfill({ body: "not a PDF" });
      return route.continue();
    });
    await failures.goto(url);
    await failures.route("**/fontkit.umd.min.js", (route) => route.abort(), { times: 1 });
    await enter(failures, "Aisha Rahman", "0042-A");
    // The first rejected request depends on network ordering. Both failures must remain retryable.
    await failures.getByRole("alert").filter({ hasText: /could (not load|n’t generate)/ }).waitFor();
    await generate(failures).click();
    await failures.getByRole("alert").filter({ hasText: /template could not load/ }).waitFor();
    failure = "corrupt";
    await generate(failures).click();
    await failures.getByRole("alert").filter({ hasText: /template is damaged/ }).waitFor();
    failure = "available";
    await failures.route("**/pdf.min.mjs", (route) => route.abort());
    const fetchesBeforeSuccess = fetches;
    await failures.evaluate(() => {
      const form = document.getElementById("certificate-form");
      form.requestSubmit();
      form.requestSubmit();
    });
    await failures.getByText(/The preview could not load/).waitFor();
    assert.equal(fetches, fetchesBeforeSuccess + 1);
    await downloadPdf(failures, () => downloadLink(failures).click(), "Certificate_Aisha_Rahman_0042-A.pdf");

    const interrupted = await browser.newPage();
    await interrupted.route("**/certificate-template.pdf", (route) => route.abort("internetdisconnected"), { times: 1 });
    await interrupted.goto(url);
    await enter(interrupted, "Aisha Rahman", "0042-A");
    await interrupted.getByRole("alert").filter({ hasText: /template could not load/ }).waitFor();
    await generate(interrupted).click();
    await interrupted.locator("canvas[role=img]:visible").waitFor();

    if (process.env.CERTIFICATE_TEST_SCREENSHOTS) {
      await page.getByRole("button", { name: "Generate Another Certificate" }).click();
      await page.screenshot({ path: "test-results/desktop.png", fullPage: true });
      await phone.screenshot({ path: "test-results/mobile-result.png", fullPage: true });
    }
    console.log(`Browser ${browser.version()} passed generation, download, coordinates, validation, recovery, and mobile layout checks.`);
  } finally {
    await browser.close();
  }

  if (process.argv.includes("--load")) {
    const files = [
      "index.html", "css/style.css", "assets/images/logo.png", "assets/images/certificate-preview.png",
      "assets/fonts/dm-sans.woff2", "assets/fonts/dm-sans-bold.woff2", "assets/fonts/playfair-display.woff2",
      "js/app.js", "js/config.js", "js/validation.js", "js/certificate.js", "js/preview.js",
      "libs/pdf-lib.min.js", "libs/fontkit.umd.min.js", "assets/certificate-template.pdf",
      "assets/fonts/NotoSerif-MediumItalic.ttf", "libs/pdf.min.mjs", "libs/pdf.worker.min.mjs",
      "libs/standard_fonts/FoxitSerif.pfb", "libs/standard_fonts/FoxitSerifItalic.pfb",
      "libs/standard_fonts/LiberationSans-Regular.ttf", "libs/standard_fonts/LiberationSans-Bold.ttf",
    ];
    const visitBytes = (await Promise.all(files.map((file) => stat(join(root, file))))).reduce((total, file) => total + file.size, 0);
    const start = performance.now();
    const agent = new Agent({ keepAlive: true, maxSockets: 64 });
    try {
      await Promise.all(Array.from({ length: 500 }, async () => {
        for (const file of files) {
          await new Promise((resolve, reject) => {
            get(url + file, { agent }, (response) => {
              response.on("error", reject);
              response.on("end", () => {
                if (response.statusCode === 200) resolve();
                else reject(new Error(`HTTP ${response.statusCode} for ${file}`));
              });
              response.resume();
            }).on("error", reject);
          });
        }
      }));
      console.log(`500 overlapping cold visits across 64 connections, ${files.length * 500} successful GETs, ${visitBytes} bytes per visit, ${Math.round(performance.now() - start)} ms total.`);
    } finally {
      agent.destroy();
    }
  }
} finally {
  server.closeAllConnections();
  await new Promise((done) => server.close(done));
  await rm(output, { recursive: true, force: true });
}

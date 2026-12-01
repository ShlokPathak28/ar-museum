/**
 * Render the three presentation handouts to A4 PDF.
 *
 * The handouts are plain HTML in `docs/presentation/`, styled by a local
 * `handout.css`. They are printed through Chromium rather than a PDF library so
 * the layout engine is the same one a browser uses — no second stylesheet, no
 * headless font surprises. `preferCSSPageSize` defers to the `@page { size: A4 }`
 * rule, so the PDF matches the browser's own print preview.
 *
 *   npm run print:handouts
 */
import { chromium } from "@playwright/test";
import { readdirSync, statSync } from "node:fs";
import { basename, resolve } from "node:path";
import { pathToFileURL } from "node:url";

const dir = resolve("docs/presentation");
const channel = process.env.PLAYWRIGHT_CHANNEL;
const files = readdirSync(dir)
  .filter((name) => /^person-\d+\.html$/.test(name))
  .sort();

if (files.length === 0) {
  throw new Error(`No person-*.html handouts found in ${dir}`);
}

const browser = await chromium.launch({ channel });
const page = await browser.newPage();

try {
  for (const file of files) {
    const source = resolve(dir, file);
    const out = source.replace(/\.html$/, ".pdf");

    await page.goto(pathToFileURL(source).href, { waitUntil: "load" });
    await page.emulateMedia({ media: "print" });
    // Web fonts and any images must settle before the page is measured.
    await page.evaluate(() => document.fonts.ready);
    await page.waitForFunction(() =>
      Array.from(document.images).every((image) => image.complete),
    );

    await page.pdf({
      path: out,
      format: "A4",
      printBackground: true,
      preferCSSPageSize: true,
      displayHeaderFooter: false,
    });

    const { size } = statSync(out);
    console.log(`${basename(out)} → ${out} (${Math.round(size / 1024)} KB)`);
  }
} finally {
  await browser.close();
}

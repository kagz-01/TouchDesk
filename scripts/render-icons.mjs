import { chromium } from "playwright";
import { cpSync, existsSync, mkdirSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(fileURLToPath(new URL(".", import.meta.url)), "..");
const outDir = join(root, "public", "__app");
mkdirSync(outDir, { recursive: true });

// Brand mark: dark rounded square + gold dashed circle (the Touchline "O").
const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">
  <rect width="64" height="64" rx="14" fill="#1c1914"/>
  <circle cx="32" cy="32" r="16" fill="none" stroke="#c4962c" stroke-width="6" stroke-dasharray="7 5" stroke-linecap="butt"/>
</svg>`;

// Maskable variant: ring scaled into the safe zone (~60% of canvas).
const maskableSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">
  <rect width="64" height="64" fill="#1c1914"/>
  <circle cx="32" cy="32" r="11" fill="none" stroke="#c4962c" stroke-width="4.5" stroke-dasharray="5 3.5" stroke-linecap="butt"/>
</svg>`;

async function render(svgMarkup, size, outFile) {
  const browser = await chromium.launch();
  const page = await browser.newPage({
    viewport: { width: size, height: size },
    deviceScaleFactor: 1,
  });
  const html = `<!doctype html><html><body style="margin:0;padding:0;background:transparent">
    <img src="data:image/svg+xml;utf8,${encodeURIComponent(svgMarkup)}" width="${size}" height="${size}" style="display:block"/>
  </body></html>`;
  await page.setContent(html, { waitUntil: "load" });
  await page.screenshot({
    path: outFile,
    omitBackground: true,
    clip: { x: 0, y: 0, width: size, height: size },
  });
  await browser.close();
  console.log("wrote", outFile);
}

await render(svg, 180, join(outDir, "icon-180.png"));
await render(svg, 192, join(outDir, "icon-192.png"));
await render(svg, 512, join(outDir, "icon-512.png"));
await render(maskableSvg, 512, join(outDir, "icon-maskable-512.png"));

const oldInstall = join(root, "public", "__app", "install");
const newInstall = join(outDir, "install");
if (existsSync(oldInstall)) {
  cpSync(oldInstall, newInstall, { recursive: true });
  console.log("copied install assets to", newInstall);
}

#!/usr/bin/env node
/**
 * Post-build: PGLite's runtime assets (pglite.data, pglite.wasm, initdb.wasm)
 * sit beside the bundled `electric-sql__pglite.mjs` under .vercel/output —
 * nitro's _libs bundler inlines the JS but does not always emit the binary
 * assets it references via `new URL(..., import.meta.url)`. Without them the
 * built server crashes on first DB open (ENOENT pglite.data).
 *
 * Copies them from node_modules/@electric-sql/pglite/dist next to every
 * bundled electric-sql__pglite.mjs. Idempotent; no-op when already present
 * with identical content. Runs as part of `npm run build`.
 */
import { copyFileSync, existsSync, readdirSync, statSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const DIST = join(ROOT, "node_modules", "@electric-sql", "pglite", "dist");
const ASSETS = ["pglite.data", "pglite.wasm", "initdb.wasm"];
const OUTPUT = join(ROOT, ".vercel", "output");

if (!existsSync(OUTPUT)) {
  console.log("[pglite-assets] no .vercel/output — skipping");
  process.exit(0);
}
for (const asset of ASSETS) {
  if (!existsSync(join(DIST, asset))) {
    console.error(`[pglite-assets] missing source ${join(DIST, asset)}`);
    process.exit(1);
  }
}

let copied = 0;
const walk = (dir) => {
  for (const entry of readdirSync(dir)) {
    const path = join(dir, entry);
    let st;
    try {
      st = statSync(path);
    } catch {
      continue;
    }
    if (st.isDirectory()) walk(path);
    else if (entry === "electric-sql__pglite.mjs") {
      const target = dirname(path);
      for (const asset of ASSETS) {
        const dest = join(target, asset);
        const src = join(DIST, asset);
        if (!existsSync(dest) || statSync(dest).size !== statSync(src).size) {
          copyFileSync(src, dest);
          copied += 1;
        }
      }
    }
  }
};
walk(OUTPUT);
console.log(`[pglite-assets] ensured ${ASSETS.length} assets next to every bundled pglite (${copied} copied)`);

import assert from "node:assert/strict";
import { mkdtempSync, writeFileSync, mkdirSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { test } from "node:test";
import {
  APP_INTERNAL_PREFIX,
  DEFAULT_APP_NAME,
  acceptsHtml,
  createHeadInjector,
  injectAppHead,
  isDocumentPath,
  isInstallQuery,
  ogHeadTags,
  pwaHeadTags,
  renderInstallPageHtml,
  renderWebManifest,
  resolveOgTitle,
  stripInstallParams,
  stripShareMetaTags,
} from "./pwa-shared.mjs";
import { OG_IDENTITY_ID, pwaPlugin, renderInstallPage } from "./pwa-plugin.mjs";

function makeRoot({ withCard = false, site = undefined } = {}) {
  const root = mkdtempSync(join(tmpdir(), "pwa-"));
  mkdirSync(join(root, "public"), { recursive: true });
  mkdirSync(join(root, "src/lib/og"), { recursive: true });
  if (withCard) writeFileSync(join(root, "public/og.jpg"), "fake-jpeg-bytes");
  writeFileSync(
    join(root, "src/lib/og/site.json"),
    JSON.stringify(site ?? { title: "TouchDesk — Touchline", card: withCard ? "custom" : undefined }),
  );
  return root;
}

test("DEFAULT_APP_NAME is TouchDesk", () => {
  assert.equal(DEFAULT_APP_NAME, "TouchDesk");
});

test("detects install query", () => {
  assert.equal(isInstallQuery("/?install=1&platform=ios"), true);
  assert.equal(isInstallQuery("/?install=true&platform=iOS"), true);
  assert.equal(isInstallQuery("/?install=1"), false);
  assert.equal(isInstallQuery("/"), false);
});

test("filters non-document paths under the internal prefix", () => {
  assert.equal(isDocumentPath("/dashboard"), true);
  assert.equal(isDocumentPath(`${APP_INTERNAL_PREFIX}manifest.webmanifest`), false);
  assert.equal(isDocumentPath("/api/auth/get-session"), false);
  assert.equal(isDocumentPath("/favicon.svg"), false);
});

test("strips install params from the app link", () => {
  assert.equal(stripInstallParams("/login?install=1&platform=ios&next=1"), "/login?next=1");
  assert.equal(stripInstallParams("/?install=1&platform=ios"), "/");
});

test("accepts html when accept is empty or includes html", () => {
  assert.equal(acceptsHtml(""), true);
  assert.equal(acceptsHtml("text/html"), true);
  assert.equal(acceptsHtml("application/json"), false);
});

test("renders install page markup with the app name", () => {
  const html = renderInstallPageHtml("<title>Add {{APP_NAME}}</title><a href='{{APP_URL}}'>", {
    host: "example.com",
    url: "/?install=1&platform=ios",
  });
  assert.match(html, /Add TouchDesk/);
  assert.match(html, /href='\/'/);
});

test("escapes host-derived values in the install page", () => {
  const html = renderInstallPageHtml("{{APP_NAME}}{{APP_URL}}", {
    host: "<script>",
    url: '/"><script>alert(1)</script>',
  });
  assert.ok(!html.includes("<script>alert"));
  assert.ok(html.includes("&lt;") || html.includes("&amp;"));
});

test("renders the manifest with multi-size icons under /__app/", () => {
  const manifest = JSON.parse(renderWebManifest());
  assert.equal(manifest.name, "TouchDesk");
  assert.equal(manifest.short_name, "TouchDesk");
  assert.ok(manifest.icons.length >= 3);
  for (const icon of manifest.icons) {
    assert.ok(icon.src.startsWith(APP_INTERNAL_PREFIX), icon.src);
  }
  assert.ok(manifest.icons.some((i) => i.purpose === "maskable"));
});

test("pwa head tags point at the internal prefix", () => {
  const tags = pwaHeadTags();
  const joined = tags.map(([, t]) => t).join("\n");
  assert.ok(joined.includes(`${APP_INTERNAL_PREFIX}manifest.webmanifest`));
  assert.ok(joined.includes(`${APP_INTERNAL_PREFIX}icon-180.png`));
  assert.ok(joined.includes('content="TouchDesk"'));
});

test("og:title prefers site.json title", () => {
  assert.equal(resolveOgTitle({ title: "From Site" }, "App", "", "Doc Title"), "From Site");
  assert.equal(resolveOgTitle({}, "App", "", "Doc Title"), "Doc Title");
  assert.equal(resolveOgTitle({}, "App", "", ""), "App");
});

test("og tags emit og:image only for a custom card", () => {
  const withCard = makeRoot({ withCard: true });
    const tagsWith = ogHeadTags({ host: "desk.example.com", cwd: withCard }).join("\n");
  assert.ok(tagsWith.includes("og:image"));
  assert.ok(tagsWith.includes("https://desk.example.com/og.jpg"));

  const without = makeRoot({ withCard: false });
  const tagsWithout = ogHeadTags({ host: "desk.example.com", cwd: without }).join("\n");
  assert.ok(!tagsWithout.includes("og:image"));
});

test("document title entities are not double-escaped on og:title", () => {
  const html = "<html><head><title>Tom &amp; Jerry</title></head><body></body></html>";
  const out = injectAppHead(html, { cwd: makeRoot() });
  const og = out.match(/property="og:title" content="([^"]*)"/);
  assert.ok(og);
  // site.json title wins over document title; force empty site title path
  const out2 = injectAppHead(html, {
    cwd: makeRoot({ site: {} }),
    appName: "App",
  });
  const og2 = out2.match(/property="og:title" content="([^"]*)"/);
  assert.ok(og2);
  assert.ok(!og2[1].includes("&amp;amp;"));
});

test("injects into documents with no head element", () => {
  const out = injectAppHead("<html><body>hi</body></html>", { cwd: makeRoot() });
  assert.ok(out.includes("<head>"));
  assert.ok(out.includes("og:title"));
  assert.ok(out.includes("manifest"));
});

test("streaming injector matches </HEAD> case-insensitively", () => {
  const injector = createHeadInjector({ cwd: makeRoot() });
  const chunks = injector.push("<html><head><title>x</title></HEAD><body>y</body></html>");
  const text = Buffer.concat(chunks.map((c) => (Buffer.isBuffer(c) ? c : Buffer.from(c)))).toString();
  assert.ok(text.toLowerCase().includes("</head>"));
  assert.ok(text.includes("og:title"));
  assert.ok(text.includes("<body>y</body>"));
});

test("streaming injector handles </head> split across chunks", () => {
  const injector = createHeadInjector({ cwd: makeRoot() });
  assert.deepEqual(injector.push("<html><he"), []);
  assert.deepEqual(injector.push("ad><title>x</ti"), []);
  const out = injector.push("tle></he</head><body>y</body></html>");
  const text = Buffer.concat(out.map((c) => (Buffer.isBuffer(c) ? c : Buffer.from(c)))).toString();
  assert.ok(text.includes("og:title"));
  assert.ok(text.includes("<body>y</body>"));
});

test("streaming injector passes post-head chunks through untouched", () => {
  const injector = createHeadInjector({ cwd: makeRoot() });
  injector.push("<html><head></head>");
  const rest = injector.push("<body>after</body></html>");
  assert.equal(rest.length, 1);
  assert.equal(rest[0].toString(), "<body>after</body></html>");
});

test("streaming injector falls back when no </head> is seen", () => {
  const injector = createHeadInjector({ cwd: makeRoot() });
  injector.push("<html><body>no head close");
  const flushed = injector.flush();
  const text = Buffer.concat(flushed.map((c) => (Buffer.isBuffer(c) ? c : Buffer.from(c)))).toString();
  assert.ok(text.includes("og:title"));
});

test("platform chrome overwrites share-card metas and always sets og:title", () => {
  const html = `<html><head>
    <meta property="og:title" content="Stale">
    <meta name="twitter:card" content="summary">
    <title>Doc</title>
  </head><body></body></html>`;
  const out = injectAppHead(html, { cwd: makeRoot({ site: { title: "Fresh" } }) });
  assert.ok(!out.includes('content="Stale"'));
  assert.ok(out.includes('content="Fresh"'));
  assert.ok((out.match(/og:title/g) ?? []).length >= 1);
});

test("stripShareMetaTags removes only share keys", () => {
  const html =
    '<meta property="og:title" content="x"><meta name="viewport" content="width=device-width"><meta name="twitter:card" content="summary">';
  const out = stripShareMetaTags(html);
  assert.ok(!out.includes("og:title"));
  assert.ok(!out.includes("twitter:card"));
  assert.ok(out.includes("viewport"));
});

test("pwa plugin resolves the og identity virtual module", () => {
  const plugin = pwaPlugin();
  assert.equal(plugin.name, "touchdesk:pwa");
  assert.equal(plugin.resolveId(OG_IDENTITY_ID), `\0${OG_IDENTITY_ID}`);
  const loaded = plugin.load(`\0${OG_IDENTITY_ID}`);
  assert.ok(loaded.includes("export const ogIdentity"));
});

test("renderInstallPage reads the template and substitutes the name", () => {
  const html = renderInstallPage("example.com", "/?install=1&platform=ios");
  assert.ok(html.includes("TouchDesk"));
  assert.ok(html.includes("/__app/manifest.webmanifest"));
});

test("vite config keeps the nitro serverDir wiring", () => {
  // Light structural check — full config is TypeScript.
  const root = dirname(fileURLToPath(import.meta.url)) + "/..";
  const src = readFileSync(join(root, "vite.config.ts"), "utf8");
  assert.ok(src.includes('serverDir: "./server"'));
  assert.ok(src.includes("pwaPlugin"));
});

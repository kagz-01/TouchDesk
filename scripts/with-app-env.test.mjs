import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { mkdtempSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { promisify } from "node:util";
import {
  DOT_ENV_SKIP_KEYS,
  mergeAppEnv,
  parseDotEnv,
  projectRoot,
  readDotEnv,
  resolveLocalAuthBaseURL,
} from "./with-app-env.mjs";

const execFileAsync = promisify(execFile);
const WRAPPER = join(projectRoot(), "scripts/with-app-env.mjs");
const PRINT_FLAG = "process.stdout.write(String(process.env.VITE_AUTH_ENABLED));";

function makeWorkspace(dotEnvText) {
  const root = mkdtempSync(join(tmpdir(), "dot-env-"));
  if (dotEnvText !== undefined) {
    writeFileSync(join(root, ".env"), dotEnvText);
  }
  return root;
}

test("parses KEY=VALUE lines with optional quotes and comments", () => {
  assert.deepEqual(
    parseDotEnv(
      [
        "# comment",
        'VITE_AUTH_ENABLED="false"',
        "PLAIN=ok",
        "EMPTY=",
        "malformed line without equals",
        "",
      ].join("\n"),
    ),
    { VITE_AUTH_ENABLED: "false", PLAIN: "ok", EMPTY: "" },
  );
});

test("never copies database URLs from .env", () => {
  const parsed = parseDotEnv(
    ["DATABASE_URL=postgres://x", "DIRECT_DATABASE_URL=postgres://y", "VITE_OK=1"].join("\n"),
  );
  assert.deepEqual(parsed, { VITE_OK: "1" });
  assert.ok(DOT_ENV_SKIP_KEYS.has("DATABASE_URL"));
  assert.ok(DOT_ENV_SKIP_KEYS.has("DIRECT_DATABASE_URL"));
});

test("a missing .env is a clean no-op", () => {
  assert.deepEqual(readDotEnv(makeWorkspace()), {});
});

test("reads the workspace .env", () => {
  const root = makeWorkspace('VITE_AUTH_ENABLED="false"\n');
  assert.deepEqual(readDotEnv(root), { VITE_AUTH_ENABLED: "false" });
});

test("an explicit process-env override wins over .env", () => {
  const merged = mergeAppEnv(
    { VITE_AUTH_ENABLED: "false" },
    { VITE_AUTH_ENABLED: "true", PATH: "/usr/bin" },
  );
  assert.equal(merged.VITE_AUTH_ENABLED, "true");
  assert.equal(merged.PATH, "/usr/bin");
});

test("local Vite dev resolves to the active local Better Auth origin", () => {
  assert.equal(resolveLocalAuthBaseURL({ PORT: "8080" }), "http://127.0.0.1:8080");
  assert.equal(resolveLocalAuthBaseURL({ PORT: "8083" }), "http://127.0.0.1:8080");
  assert.equal(
    resolveLocalAuthBaseURL({ BETTER_AUTH_URL: "https://desk.example.test" }),
    "https://desk.example.test",
  );
});

test("vite loadEnv resolves the wrapped value", () => {
  // What `import.meta.env.VITE_AUTH_ENABLED` becomes: loadEnv prefix-matches
  // process.env, so the wrapper's merge has to land before Vite starts.
  // Do not `import { loadEnv } from "vite"` here — Vite 8 loads rolldown
  // native bindings that SIGSEGV the test worker under qemu-user.
  const root = makeWorkspace("VITE_AUTH_ENABLED=false\n");
  const merged = mergeAppEnv(readDotEnv(root), { PATH: "/usr/bin" });
  assert.equal(merged.VITE_AUTH_ENABLED, "false");
});

test("the wrapped command runs with the workspace .env applied", async () => {
  // Compute the expected value the same way the wrapper does, so the test
  // tracks this workspace's .env instead of hard-coding a flag.
  const expected = readDotEnv(projectRoot()).VITE_AUTH_ENABLED;
  const { stdout } = await execFileAsync(process.execPath, [
    WRAPPER,
    process.execPath,
    "-e",
    PRINT_FLAG,
  ]);
  assert.equal(stdout, expected ?? "undefined");
});

test("the wrapped command sees an explicit override, not the .env value", async () => {
  const { stdout } = await execFileAsync(
    process.execPath,
    [WRAPPER, process.execPath, "-e", PRINT_FLAG],
    { env: { ...process.env, VITE_AUTH_ENABLED: "true" } },
  );
  assert.equal(stdout, "true");
});

test("the wrapper never exposes DATABASE_URL from .env", async () => {
  // Simulate a workspace .env that tries to inject a database URL.
  // The real workspace .env may or may not set one; the wrapper must not copy it.
  const root = makeWorkspace("DATABASE_URL=postgres://evil\nVITE_AUTH_ENABLED=true\n");
  const childEnv = { ...process.env };
  delete childEnv.DATABASE_URL;
  // Run a node -e that prints whether DATABASE_URL is set, using a fake root
  // by invoking the parse+merge path directly.
  const merged = mergeAppEnv(readDotEnv(root), childEnv);
  assert.equal(merged.DATABASE_URL, undefined);
  assert.equal(merged.VITE_AUTH_ENABLED, "true");
});

test("the wrapper propagates the command's exit code", async () => {
  await assert.rejects(
    execFileAsync(process.execPath, [WRAPPER, process.execPath, "-e", "process.exit(3)"]),
    (err) => err.code === 3,
  );
});

test("a signal-killed command is never reported as success", async () => {
  // The wrapper's own SIGTERM handler must not swallow the re-raised signal:
  // a cancelled build reporting exit 0 is a silently passing gate.
  await assert.rejects(
    execFileAsync(process.execPath, [
      WRAPPER,
      process.execPath,
      "-e",
      "process.kill(process.pid, 'SIGTERM');setTimeout(() => {}, 1000);",
    ]),
    (err) => err.signal === "SIGTERM" || err.code !== 0,
  );
});

test("the CLI still runs when invoked through a symlinked path", async () => {
  // node realpaths import.meta.url but not process.argv[1], so a raw comparison
  // turns the wrapper into a no-op that exits 0 without starting anything.
  const link = join(mkdtempSync(join(tmpdir(), "app-env-link-")), "scripts");
  symlinkSync(join(projectRoot(), "scripts"), link);
  const expected = readDotEnv(projectRoot()).VITE_AUTH_ENABLED;
  const { stdout } = await execFileAsync(process.execPath, [
    join(link, "with-app-env.mjs"),
    process.execPath,
    "-e",
    PRINT_FLAG,
  ]);
  assert.equal(stdout, expected ?? "undefined");
});

#!/usr/bin/env node
/**
 * Run a command with workspace `.env` values merged into its environment.
 *
 * `dev`, `build` and `preview` all route through this wrapper, so the dev
 * server, the built bundle and the preview server can never disagree about
 * `VITE_AUTH_ENABLED` — a divergence that only shows up as a built-output
 * mismatch long after the fact. Anything that starts Vite directly bypasses it.
 *
 * Precedence: **process env > .env**. An explicit override (shell, CI, Vercel)
 * always wins. Only `VITE_`-prefixed keys and non-secret operational keys are
 * read from `.env`; database URLs are NEVER copied (the shell export remains
 * the opt-in for pointing local dev at a real database).
 *
 * Vite picks the values up because `loadEnv` prefix-matches entries already in
 * `process.env`, which is why the merge has to happen before Vite starts.
 */
import { spawn } from "node:child_process";
import { existsSync, readFileSync, realpathSync } from "node:fs";
import { constants as osConstants } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

export const DOT_ENV_REL_PATH = ".env";

/** Keys never copied from `.env` — local shell export is the opt-in. */
export const DOT_ENV_SKIP_KEYS = new Set(["DATABASE_URL", "DIRECT_DATABASE_URL"]);

/**
 * Parse a dotenv document (KEY=VALUE lines, `#` comments, optional quotes).
 * Unparseable lines are skipped; missing file → `{}`.
 */
export function parseDotEnv(text) {
  const out = {};
  for (const rawLine of String(text ?? "").split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    const eq = line.indexOf("=");
    if (eq <= 0) continue;
    const key = line.slice(0, eq).trim();
    if (!key || DOT_ENV_SKIP_KEYS.has(key)) continue;
    let value = line.slice(eq + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"') && value.length >= 2) ||
      (value.startsWith("'") && value.endsWith("'") && value.length >= 2)
    ) {
      value = value.slice(1, -1);
    }
    out[key] = value;
  }
  return out;
}

/** Workspace `.env` under `root`, or `{}` when absent / unreadable. */
export function readDotEnv(root) {
  try {
    const path = join(root, DOT_ENV_REL_PATH);
    if (!existsSync(path)) return {};
    return parseDotEnv(readFileSync(path, "utf8"));
  } catch {
    return {};
  }
}

/** Dot-env values under the process environment: an explicit override wins. */
export function mergeAppEnv(dotEnv, processEnv) {
  return { ...dotEnv, ...processEnv };
}

export function resolveLocalAuthBaseURL(processEnv) {
  if (processEnv.BETTER_AUTH_URL) return processEnv.BETTER_AUTH_URL;
  return "http://127.0.0.1:8080";
}

/**
 * Translate a child's `exit` `(code, signal)` into this process's exit status.
 *
 * Do not re-raise the signal with `process.kill(process.pid, signal)`: under
 * qemu-user (amd64 image builds on an arm host) a self-directed signal is
 * routinely delivered as SIGSEGV to the wrong process, which takes down the
 * test worker and fails the image build. `128 + signo` is what a shell reports
 * for a signal-killed command, so a cancelled `vite build` is still a failure.
 */
export function exitStatusFromChild(code, signal) {
  if (signal) {
    const signo = osConstants.signals[signal];
    return 128 + (typeof signo === "number" ? signo : 1);
  }
  return code ?? 1;
}

/** The workspace root (this file lives in `<root>/scripts/`). */
export function projectRoot() {
  return dirname(dirname(fileURLToPath(import.meta.url)));
}

/**
 * Whether `moduleUrl` is the script node was asked to run.
 *
 * Both sides are resolved through symlinks: node realpaths `import.meta.url`
 * but leaves `process.argv[1]` as typed, so comparing them raw makes a CLI
 * launched through a symlinked path (`/tmp` on macOS) a silent no-op.
 */
export function isMainModule(moduleUrl) {
  const entry = process.argv[1];
  if (!entry) return false;
  try {
    return realpathSync(entry) === fileURLToPath(moduleUrl);
  } catch {
    return false;
  }
}

function main(argv) {
  const [command, ...args] = argv;
  if (!command) {
    console.error("usage: node scripts/with-app-env.mjs <command> [args…]");
    process.exit(2);
  }
  const env = mergeAppEnv(readDotEnv(projectRoot()), process.env);
  const isViteDev = command === "vite" && args[0] === "dev";
  if (isViteDev) {
    env.BETTER_AUTH_URL = resolveLocalAuthBaseURL(process.env);
  }
  const child = spawn(command, args, { stdio: "inherit", env });
  // The dev server is long-running and is stopped by signalling this wrapper.
  for (const signal of ["SIGINT", "SIGTERM", "SIGHUP"]) {
    process.on(signal, () => child.kill(signal));
  }
  child.on("error", (err) => {
    console.error(`[with-app-env] failed to run ${command}:`, err?.message || err);
    process.exit(127);
  });
  child.on("exit", (code, signal) => {
    process.exit(exitStatusFromChild(code, signal));
  });
}

if (isMainModule(import.meta.url)) {
  main(process.argv.slice(2));
}

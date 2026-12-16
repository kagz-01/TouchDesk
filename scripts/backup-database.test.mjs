import assert from "node:assert/strict";
import {
  chmodSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawnSync } from "node:child_process";
import test from "node:test";
import { fileURLToPath } from "node:url";

const scriptPath = fileURLToPath(new URL("./backup-database.sh", import.meta.url));

function createHarness({ failCheck = false, remoteType = "drive" } = {}) {
  const root = mkdtempSync(join(tmpdir(), "touchdesk-backup-test-"));
  const binDir = join(root, "bin");
  const driveDir = join(root, "drive");
  const logFile = join(root, "calls.log");
  mkdirSync(binDir);
  mkdirSync(driveDir);

  const writeExecutable = (name, body) => {
    const path = join(binDir, name);
    writeFileSync(path, `#!/usr/bin/env bash\nset -euo pipefail\n${body}\n`);
    chmodSync(path, 0o700);
  };

  writeExecutable(
    "pg_dump",
    `for arg in "$@"; do
      case "$arg" in --file=*) output="\${arg#--file=}";; esac
    done
    printf 'synthetic database contents' > "$output"
    printf 'pg_dump\\n' >> "$TEST_CALL_LOG"`,
  );
  writeExecutable(
    "age",
    `while (($#)); do
      case "$1" in
        --output) output="$2"; shift 2 ;;
        --recipient) shift 2 ;;
        --encrypt) shift ;;
        *) input="$1"; shift ;;
      esac
    done
    printf 'ENCRYPTED:' > "$output"
    cat "$input" >> "$output"
    printf 'age\\n' >> "$TEST_CALL_LOG"`,
  );
  writeExecutable(
    "rclone",
    `while [[ "$1" == --* ]]; do
      case "$1" in
        --config) shift 2 ;;
        --drive-use-trash=false) shift ;;
        *) break ;;
      esac
    done
    command="$1"; shift
    printf '%s\\n' "$command" >> "$TEST_CALL_LOG"
    case "$command" in
      listremotes)
        printf 'touchline-drive:\\n'
        ;;
      mkdir)
        target="\${1#touchline-drive:}"
        mkdir -p "$TEST_DRIVE_DIR/$target"
        ;;
      copyto)
        source="$1"
        target="\${2#touchline-drive:}"
        mkdir -p "$TEST_DRIVE_DIR/\${target%/*}"
        cp "$source" "$TEST_DRIVE_DIR/$target"
        ;;
      check)
        if [[ "$TEST_FAIL_CHECK" == "true" ]]; then exit 9; fi
        if [[ "$5" != "--one-way" ]]; then
          printf 'backup verification must ignore older remote snapshots\\n' >&2
          exit 8
        fi
        source="$1"
        target="\${2#touchline-drive:}"
        include="$4"
        cmp "$source/$include" "$TEST_DRIVE_DIR/$target/$include"
        ;;
      delete)
        printf 'retention\\n' >> "$TEST_CALL_LOG"
        ;;
      *)
        printf 'unexpected rclone command: %s\\n' "$command" >&2
        exit 2
        ;;
    esac`,
  );

  return {
    root,
    driveDir,
    logFile,
    env: {
      ...process.env,
      PATH: `${binDir}:${process.env.PATH}`,
      TEST_CALL_LOG: logFile,
      TEST_DRIVE_DIR: driveDir,
      TEST_FAIL_CHECK: String(failCheck),
      TOUCHLINE_BACKUP_DATABASE_URL:
        "postgresql://synthetic-user:synthetic-password@localhost/touchdesk",
      TOUCHLINE_BACKUP_RCLONE_CONFIG: `[touchline-drive]\ntype = ${remoteType}\ntoken = synthetic-token\n`,
      TOUCHLINE_BACKUP_RCLONE_REMOTE: "touchline-drive",
      TOUCHLINE_BACKUP_AGE_RECIPIENT: "age1synthetictestrecipient",
    },
  };
}

function runBackup(harness, env = harness.env) {
  return spawnSync("bash", [scriptPath], { encoding: "utf8", env });
}

test("uploads only an encrypted backup and applies retention after verification", () => {
  const harness = createHarness();
  try {
    const result = runBackup(harness);
    assert.equal(result.status, 0, result.stderr);
    assert.doesNotMatch(result.stdout + result.stderr, /synthetic-(?:password|token)/);

    const backups = join(harness.driveDir, "TouchDesk-Production-Backups");
    const files = readdirSync(backups);
    assert.equal(files.length, 1);
    assert.match(files[0], /^touchdesk-production-\d{4}-\d{2}-\d{2}\.dump\.age$/);
    assert.match(readFileSync(join(backups, files[0]), "utf8"), /^ENCRYPTED:/);
    assert.match(readFileSync(harness.logFile, "utf8"), /check[\s\S]*retention/);
  } finally {
    rmSync(harness.root, { recursive: true, force: true });
  }
});

test("does not apply retention when the uploaded backup fails verification", () => {
  const harness = createHarness({ failCheck: true });
  try {
    const result = runBackup(harness);
    assert.notEqual(result.status, 0);
    assert.doesNotMatch(readFileSync(harness.logFile, "utf8"), /retention/);
    assert.ok(existsSync(join(harness.driveDir, "TouchDesk-Production-Backups")));
  } finally {
    rmSync(harness.root, { recursive: true, force: true });
  }
});

test("refuses to upload to a non-Drive rclone remote", () => {
  const harness = createHarness({ remoteType: "s3" });
  try {
    const result = runBackup(harness);
    assert.notEqual(result.status, 0);
    assert.match(result.stderr, /not Google Drive/);
    assert.equal(existsSync(harness.logFile), false);
  } finally {
    rmSync(harness.root, { recursive: true, force: true });
  }
});

test("refuses a Supabase transaction-pooler database URL", () => {
  const harness = createHarness();
  const env = {
    ...harness.env,
    TOUCHLINE_BACKUP_DATABASE_URL:
      "postgresql://synthetic-user:synthetic-password@aws-0-us-east-1.pooler.supabase.com:6543/postgres",
  };
  try {
    const result = runBackup(harness, env);
    assert.notEqual(result.status, 0);
    assert.match(result.stderr, /must not use the Supabase transaction pooler/);
    assert.equal(existsSync(harness.logFile), false);
  } finally {
    rmSync(harness.root, { recursive: true, force: true });
  }
});

test("allows a Supabase session-pooler database URL", () => {
  const harness = createHarness();
  const env = {
    ...harness.env,
    TOUCHLINE_BACKUP_DATABASE_URL:
      "postgresql://synthetic-user:synthetic-password@aws-0-us-east-1.pooler.supabase.com:5432/postgres",
  };
  try {
    const result = runBackup(harness, env);
    assert.equal(result.status, 0, result.stderr);
  } finally {
    rmSync(harness.root, { recursive: true, force: true });
  }
});

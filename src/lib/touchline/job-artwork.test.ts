import assert from "node:assert/strict";
import test from "node:test";
import {
  assertCanDecideJobArtwork,
  parseJobArtworkDecision,
  validateArtworkRevisionReference,
} from "./job-artwork.ts";

test("artwork decisions accept only supported decision values", () => {
  assert.equal(parseJobArtworkDecision("approved"), "approved");
  assert.equal(parseJobArtworkDecision("changes_requested"), "changes_requested");
  assert.throws(() => parseJobArtworkDecision("signed_off"), /Invalid artwork decision/);
});

test("only the boss can record internal artwork decisions", () => {
  assert.doesNotThrow(() => assertCanDecideJobArtwork("boss"));
  assert.throws(() => assertCanDecideJobArtwork("admin"), /Only the boss/);
});

test("artwork revisions require one job file or an HTTP(S) URL", () => {
  assert.doesNotThrow(() => validateArtworkRevisionReference("file-1", ""));
  assert.doesNotThrow(() => validateArtworkRevisionReference("", "https://example.test/proof"));
  assert.throws(() => validateArtworkRevisionReference("", ""), /Select one job attachment/);
  assert.throws(() => validateArtworkRevisionReference("file-1", "https://example.test"), /Select one job attachment/);
  assert.throws(() => validateArtworkRevisionReference("", "file:///tmp/proof"), /HTTP or HTTPS/);
});

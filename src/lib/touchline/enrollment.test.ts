import assert from "node:assert/strict";
import test from "node:test";
import {
  assertCanRemoveTeammate,
  isConfiguredInitialOwner,
  resolveWorkspaceRole,
} from "./enrollment.ts";

test("initial workspace bootstrap requires the configured owner email", () => {
  assert.equal(isConfiguredInitialOwner("OWNER@example.com", " owner@example.com "), true);
  assert.equal(isConfiguredInitialOwner("staff@example.com", "owner@example.com"), false);
  assert.equal(isConfiguredInitialOwner("owner@example.com", undefined), false);
  assert.equal(isConfiguredInitialOwner("owner@example.com", " "), false);
});

test("company access requires an allow-listed role or the configured owner identity", () => {
  assert.throws(() => resolveWorkspaceRole(undefined, false), /not on the Touchline team/);
  assert.equal(resolveWorkspaceRole("viewer", false), "viewer");
  assert.equal(resolveWorkspaceRole("admin", false), "admin");
  assert.equal(resolveWorkspaceRole("sales", false), "sales");
  assert.equal(resolveWorkspaceRole("operations", false), "operations");
  assert.equal(resolveWorkspaceRole("finance", false), "finance");
  assert.equal(resolveWorkspaceRole(undefined, true), "boss");
});

test("invalid allow-listed roles fail closed", () => {
  assert.throws(() => resolveWorkspaceRole("unknown", false), /role is invalid/);
  assert.equal(resolveWorkspaceRole("field-supervisor", false, ["field-supervisor"]), "field-supervisor");
});

test("team removal protects the current owner, designated owner, and last boss", () => {
  assert.throws(
    () => assertCanRemoveTeammate({
      email: "boss@example.com",
      currentEmail: "boss@example.com",
      configuredOwnerEmail: undefined,
      role: "boss",
      bossCount: 2,
    }),
    /cannot remove your own access/,
  );
  assert.throws(
    () => assertCanRemoveTeammate({
      email: "owner@example.com",
      currentEmail: "boss@example.com",
      configuredOwnerEmail: "owner@example.com",
      role: "boss",
      bossCount: 2,
    }),
    /designated owner configuration/,
  );
  assert.throws(
    () => assertCanRemoveTeammate({
      email: "last@example.com",
      currentEmail: "boss@example.com",
      configuredOwnerEmail: undefined,
      role: "boss",
      bossCount: 1,
    }),
    /last boss account/,
  );
  assert.doesNotThrow(
    () => assertCanRemoveTeammate({
      email: "staff@example.com",
      currentEmail: "boss@example.com",
      configuredOwnerEmail: undefined,
      role: "admin",
      bossCount: 1,
    }),
  );
});

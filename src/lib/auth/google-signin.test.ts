import assert from "node:assert/strict";
import test from "node:test";
import { google } from "better-auth/social-providers";
import { googleSignInOptions } from "./google-signin.ts";

test("Google sign-in always requests account selection", async () => {
  const provider = google(googleSignInOptions("client-id", "client-secret"));
  const url = await provider.createAuthorizationURL({
    state: "state",
    codeVerifier: "verifier",
    redirectURI: "https://desk.touchlineltd.co.ke/api/auth/callback/google",
  });

  assert.equal(url.searchParams.get("prompt"), "select_account");
});

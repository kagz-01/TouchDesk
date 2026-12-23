import type { GoogleOptions } from "better-auth/social-providers";

export function googleSignInOptions(
  clientId: string,
  clientSecret: string,
): Pick<GoogleOptions, "clientId" | "clientSecret" | "prompt"> {
  return {
    clientId,
    clientSecret,
    prompt: "select_account",
  };
}

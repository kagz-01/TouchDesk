/**
 * eTIMS sits behind an adapter so the provider can be chosen later.
 * TODO: confirm with the accountant / KRA whether Touchline will use eTIMS
 * Online, a software-integrated solution, or an approved service provider
 * before switching `etimsMode` to "live". Do not invent control numbers.
 */

export type EtimsSubmitInput = {
  number: string;
  clientPin: string;
  grandCents: number;
  vatCents: number;
};

export type EtimsSubmitResult = {
  provider: string;
  controlNumber: string;
  qrPayload: string;
};

export async function submitToEtims(
  mode: string,
  input: EtimsSubmitInput,
): Promise<EtimsSubmitResult> {
  if (mode === "off") {
    return { provider: "", controlNumber: "", qrPayload: "" };
  }
  if (mode === "live") {
    throw new Error(
      "Live eTIMS is not connected yet. Leave the mode on Mock or Off until the accountant confirms the provider.",
    );
  }
  const controlNumber = `MOCK-${input.number}`;
  return {
    provider: "mock",
    controlNumber,
    qrPayload: `https://etims.kra.go.ke/mock?cu=${encodeURIComponent(controlNumber)}&pin=${encodeURIComponent(input.clientPin)}&amt=${input.grandCents}`,
  };
}

/** Daraja matching is mocked. A real callback needs the Family Bank / Safaricom credentials. */
export function matchMpesaReference(code: string): { ok: boolean; note: string } {
  const cleaned = code.trim().toUpperCase();
  if (!/^[A-Z0-9]{10}$/.test(cleaned)) {
    return {
      ok: false,
      note: "M-Pesa receipt codes are 10 letters and numbers. Live Daraja matching is not connected yet.",
    };
  }
  return {
    ok: true,
    note: "Mock match only. This does not confirm the payment with Safaricom. Record it only if you have seen the message.",
  };
}

/** Integer money and quantity helpers. No floats. */

const SMALL = [
  "Zero",
  "One",
  "Two",
  "Three",
  "Four",
  "Five",
  "Six",
  "Seven",
  "Eight",
  "Nine",
  "Ten",
  "Eleven",
  "Twelve",
  "Thirteen",
  "Fourteen",
  "Fifteen",
  "Sixteen",
  "Seventeen",
  "Eighteen",
  "Nineteen",
];

const TENS = [
  "",
  "",
  "Twenty",
  "Thirty",
  "Forty",
  "Fifty",
  "Sixty",
  "Seventy",
  "Eighty",
  "Ninety",
];

/** Half-up integer division for non-negative values. */
export function mulDivRound(a: number, b: number, d: number): number {
  if (!Number.isSafeInteger(a) || !Number.isSafeInteger(b) || !Number.isSafeInteger(d) || d <= 0) {
    throw new Error("Invalid money arithmetic");
  }
  const neg = a < 0 !== b < 0 && a !== 0 && b !== 0;
  const an = BigInt(Math.abs(a));
  const bn = BigInt(Math.abs(b));
  const dn = BigInt(d);
  const value = (an * bn + dn / 2n) / dn;
  const n = Number(value);
  return neg ? -n : n;
}

export function parseMilli(input: string): number | null {
  const t = input.replace(/[\s,]/g, "").trim();
  if (!/^\d+(\.\d{1,3})?$/.test(t)) return null;
  const [w, f = ""] = t.split(".");
  const milli = Number(w) * 1000 + Number((f + "000").slice(0, 3));
  if (!Number.isSafeInteger(milli)) return null;
  return milli;
}

export function formatMilli(m: number): string {
  const sign = m < 0 ? "-" : "";
  const a = Math.abs(Math.trunc(m));
  const w = Math.floor(a / 1000);
  const frac = String(a % 1000).padStart(3, "0").replace(/0+$/, "");
  return sign + (frac ? `${w.toLocaleString("en-US")}.${frac}` : w.toLocaleString("en-US"));
}

/** Shillings string ("1,380.40" or "850") to cents. */
export function parseKes(input: string): number | null {
  const t = input.replace(/[\s,]/g, "").replace(/^KES/i, "").trim();
  if (!/^\d+(\.\d{0,2})?$/.test(t)) return null;
  const [w, f = ""] = t.split(".");
  const cents = Number(w) * 100 + Number((f + "00").slice(0, 2));
  if (!Number.isSafeInteger(cents)) return null;
  return cents;
}

export function formatKes(cents: number): string {
  const neg = cents < 0;
  const a = Math.abs(Math.trunc(cents));
  const w = Math.floor(a / 100);
  const f = String(a % 100).padStart(2, "0");
  return `${neg ? "-" : ""}${w.toLocaleString("en-US")}.${f}`;
}

export function formatKesLabel(cents: number): string {
  return `KES ${formatKes(cents)}`;
}

export function formatCurrency(cents: number, currencyCode = "KES", customSymbol = ""): string {
  const symbol = customSymbol.trim() || new Intl.NumberFormat("en-KE", {
    style: "currency",
    currency: currencyCode,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).formatToParts(0).find((part) => part.type === "currency")?.value || currencyCode;
  const amount = formatKes(Math.abs(Math.trunc(cents)));
  return `${cents < 0 ? "-" : ""}${symbol} ${amount}`;
}

function under100(n: number): string {
  if (n < 20) return SMALL[n] ?? "Zero";
  const t = Math.floor(n / 10);
  const r = n % 10;
  return r ? `${TENS[t]} ${SMALL[r]}` : (TENS[t] ?? "");
}

function chunk(n: number): string {
  if (n < 100) return under100(n);
  const h = Math.floor(n / 100);
  const r = n % 100;
  const head = `${SMALL[h]} Hundred`;
  return r ? `${head} ${under100(r)}` : head;
}

function shillingsToWords(n: number): string {
  if (n === 0) return "Zero";
  const scales = [
    { v: 1_000_000_000, name: "Billion" },
    { v: 1_000_000, name: "Million" },
    { v: 1_000, name: "Thousand" },
  ];
  let rest = n;
  const parts: string[] = [];
  for (const s of scales) {
    if (rest >= s.v) {
      const q = Math.floor(rest / s.v);
      rest -= q * s.v;
      parts.push(`${chunk(q)} ${s.name}`);
    }
  }
  if (rest) {
    if (parts.length && rest < 100) parts.push(`and ${under100(rest)}`);
    else parts.push(chunk(rest));
  }
  return parts.join(" ");
}

const CURRENCY_WORDS: Record<string, { major: string; minor: string; minorSingular: string }> = {
  AED: { major: "UAE Dirhams", minor: "Fils", minorSingular: "Fil" },
  AUD: { major: "Australian Dollars", minor: "Cents", minorSingular: "Cent" },
  CAD: { major: "Canadian Dollars", minor: "Cents", minorSingular: "Cent" },
  EUR: { major: "Euros", minor: "Cents", minorSingular: "Cent" },
  GBP: { major: "Pounds Sterling", minor: "Pence", minorSingular: "Penny" },
  INR: { major: "Indian Rupees", minor: "Paise", minorSingular: "Paisa" },
  KES: { major: "Kenya Shillings", minor: "Cents", minorSingular: "Cent" },
  RWF: { major: "Rwanda Francs", minor: "Centimes", minorSingular: "Centime" },
  TZS: { major: "Tanzanian Shillings", minor: "Cents", minorSingular: "Cent" },
  UGX: { major: "Uganda Shillings", minor: "Cents", minorSingular: "Cent" },
  USD: { major: "US Dollars", minor: "Cents", minorSingular: "Cent" },
  ZAR: { major: "South African Rand", minor: "Cents", minorSingular: "Cent" },
};

/** "Kenya Shillings One Hundred Thirty Eight Thousand and Forty Only" */
export function amountInWords(cents: number, currencyCode = "KES"): string {
  const neg = cents < 0;
  const abs = Math.abs(Math.trunc(cents));
  const shillings = Math.floor(abs / 100);
  const cts = abs % 100;
  const words = CURRENCY_WORDS[currencyCode] ?? { major: currencyCode, minor: "Cents", minorSingular: "Cent" };
  let phrase = `${words.major} ${shillingsToWords(shillings)}`;
  if (cts) phrase += ` and ${under100(cts)} ${cts === 1 ? words.minorSingular : words.minor}`;
  phrase += " Only";
  return neg ? `Negative ${phrase}` : phrase;
}

export type DimUnit = "mm" | "cm" | "m" | "ft" | "in";

/** Convert a typed dimension to integer millimetres. */
export function dimensionToMm(input: string, unit: DimUnit): number | null {
  const milli = parseMilli(input);
  if (milli == null) return null;
  switch (unit) {
    case "mm":
      return Math.round(milli / 1000);
    case "cm":
      return Math.round(milli / 100);
    case "m":
      return milli;
    case "ft":
      return Number((BigInt(milli) * 3048n + 5000n) / 10000n);
    case "in":
      // 1 inch = 25.4 mm
      return Math.round((milli / 1000) * 25.4);
    default:
      return null;
  }
}

/** Format integer millimetres into the specified unit (clean string). */
export function mmToDimension(mm: number, unit: DimUnit): string {
  if (mm <= 0) return "";
  let val: number;
  switch (unit) {
    case "mm":
      val = mm;
      break;
    case "cm":
      val = mm / 10;
      break;
    case "m":
      val = mm / 1000;
      break;
    case "ft":
      val = mm / 304.8;
      break;
    case "in":
      val = mm / 25.4;
      break;
    default:
      val = mm;
  }
  return val % 1 === 0 ? val.toFixed(0) : val.toFixed(2).replace(/\.?0+$/, "");
}

export function todayNairobi(now = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Nairobi" }).format(now);
}

export function addDays(iso: string, days: number): string {
  const [y, m, d] = iso.split("-").map(Number);
  if (!y || !m || !d) return iso;
  const dt = new Date(Date.UTC(y, m - 1, d));
  dt.setUTCDate(dt.getUTCDate() + days);
  return dt.toISOString().slice(0, 10);
}

export function nairobiYear(now = new Date()): string {
  return new Intl.DateTimeFormat("en-KE", {
    timeZone: "Africa/Nairobi",
    year: "numeric",
  }).format(now);
}

//#region node_modules/.nitro/vite/services/ssr/assets/calc-DihF85Uf.js
/** Integer money and quantity helpers. No floats. */
var SMALL = [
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
	"Nineteen"
];
var TENS = [
	"",
	"",
	"Twenty",
	"Thirty",
	"Forty",
	"Fifty",
	"Sixty",
	"Seventy",
	"Eighty",
	"Ninety"
];
/** Half-up integer division for non-negative values. */
function mulDivRound(a, b, d) {
	if (!Number.isSafeInteger(a) || !Number.isSafeInteger(b) || !Number.isSafeInteger(d) || d <= 0) throw new Error("Invalid money arithmetic");
	const neg = a < 0 !== b < 0 && a !== 0 && b !== 0;
	const an = BigInt(Math.abs(a));
	const bn = BigInt(Math.abs(b));
	const dn = BigInt(d);
	const value = (an * bn + dn / 2n) / dn;
	const n = Number(value);
	return neg ? -n : n;
}
function formatMilli(m) {
	const sign = m < 0 ? "-" : "";
	const a = Math.abs(Math.trunc(m));
	const w = Math.floor(a / 1e3);
	const frac = String(a % 1e3).padStart(3, "0").replace(/0+$/, "");
	return sign + (frac ? `${w.toLocaleString("en-US")}.${frac}` : w.toLocaleString("en-US"));
}
function formatKes(cents) {
	const neg = cents < 0;
	const a = Math.abs(Math.trunc(cents));
	const w = Math.floor(a / 100);
	const f = String(a % 100).padStart(2, "0");
	return `${neg ? "-" : ""}${w.toLocaleString("en-US")}.${f}`;
}
function under100(n) {
	if (n < 20) return SMALL[n] ?? "Zero";
	const t = Math.floor(n / 10);
	const r = n % 10;
	return r ? `${TENS[t]} ${SMALL[r]}` : TENS[t] ?? "";
}
function chunk(n) {
	if (n < 100) return under100(n);
	const h = Math.floor(n / 100);
	const r = n % 100;
	const head = `${SMALL[h]} Hundred`;
	return r ? `${head} ${under100(r)}` : head;
}
function shillingsToWords(n) {
	if (n === 0) return "Zero";
	const scales = [
		{
			v: 1e9,
			name: "Billion"
		},
		{
			v: 1e6,
			name: "Million"
		},
		{
			v: 1e3,
			name: "Thousand"
		}
	];
	let rest = n;
	const parts = [];
	for (const s of scales) if (rest >= s.v) {
		const q = Math.floor(rest / s.v);
		rest -= q * s.v;
		parts.push(`${chunk(q)} ${s.name}`);
	}
	if (rest) {
		if (parts.length && rest < 100) parts.push(`and ${under100(rest)}`);
		else parts.push(chunk(rest));
	}
	return parts.join(" ");
}
/** "Kenya Shillings One Hundred Thirty Eight Thousand and Forty Only" */
function amountInWords(cents) {
	const neg = cents < 0;
	const abs = Math.abs(Math.trunc(cents));
	const shillings = Math.floor(abs / 100);
	const cts = abs % 100;
	let phrase = `Kenya Shillings ${shillingsToWords(shillings)}`;
	if (cts) phrase += ` and ${under100(cts)} ${cts === 1 ? "Cent" : "Cents"}`;
	phrase += " Only";
	return neg ? `Negative ${phrase}` : phrase;
}
function todayNairobi(now = /* @__PURE__ */ new Date()) {
	return new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Nairobi" }).format(now);
}
function addDays(iso, days) {
	const [y, m, d] = iso.split("-").map(Number);
	if (!y || !m || !d) return iso;
	const dt = new Date(Date.UTC(y, m - 1, d));
	dt.setUTCDate(dt.getUTCDate() + days);
	return dt.toISOString().slice(0, 10);
}
function nairobiYear(now = /* @__PURE__ */ new Date()) {
	return new Intl.DateTimeFormat("en-KE", {
		timeZone: "Africa/Nairobi",
		year: "numeric"
	}).format(now);
}
function assertInt(n, label) {
	if (!Number.isSafeInteger(n)) throw new Error(`${label} must be an integer`);
	return n;
}
function measureMilli(line) {
	const qty = assertInt(line.qtyMilli, "qty");
	switch (line.pricingType) {
		case "sqm": return mulDivRound(assertInt(line.widthMm ?? 0, "width") * assertInt(line.heightMm ?? 0, "height"), qty, 1e6);
		case "letter": return assertInt(line.letterCount ?? 0, "letters") * qty;
		case "linear": return mulDivRound(assertInt(line.lengthMm ?? 0, "length"), qty, 1e3);
		default: return qty;
	}
}
function lineRawCents(line, measure) {
	return mulDivRound(measure, assertInt(line.unitPriceCents, "price"), 1e3);
}
function applyLineDiscount(raw, line) {
	if (line.lineDiscountKind === "percent") return mulDivRound(raw, assertInt(line.lineDiscountValue, "line discount"), 1e4);
	if (line.lineDiscountKind === "fixed") return Math.min(raw, Math.max(0, assertInt(line.lineDiscountValue, "line discount")));
	return 0;
}
function allocate(total, weights) {
	const sum = weights.reduce((a, b) => a + b, 0);
	if (total <= 0 || sum <= 0) return weights.map(() => 0);
	const exact = weights.map((w) => total * w / sum);
	const floors = exact.map((n) => Math.floor(n));
	let left = total - floors.reduce((a, b) => a + b, 0);
	const order = exact.map((n, i) => ({
		i,
		frac: n - Math.floor(n)
	})).sort((a, b) => b.frac - a.frac || a.i - b.i);
	for (let k = 0; k < order.length && left > 0; k += 1) {
		floors[order[k].i] += 1;
		left -= 1;
	}
	return floors;
}
function emptyBucket() {
	return {
		netCents: 0,
		vatCents: 0,
		grossCents: 0
	};
}
function calculate(input) {
	const rate = assertInt(input.vatRateBps, "vat");
	if (rate < 0 || rate > 1e4) throw new Error("VAT rate is out of range");
	const selected = new Set(input.selectedOptions.map((s) => s.trim()).filter(Boolean));
	const prepared = input.lines.map((line) => {
		const included = !line.optional && (line.optionGroup.trim() === "" || selected.has(line.optionGroup.trim()));
		const measure = measureMilli(line);
		const raw = lineRawCents(line, measure);
		const discount = applyLineDiscount(raw, line);
		const setup = Math.max(0, assertInt(line.setupFeeCents, "setup"));
		return {
			line,
			included,
			measure,
			amount: Math.max(0, raw - discount) + setup,
			cost: mulDivRound(measure, Math.max(0, assertInt(line.unitCostCents, "cost")), 1e3)
		};
	});
	const included = prepared.filter((p) => p.included);
	const subtotal = included.reduce((a, p) => a + p.amount, 0);
	let docDiscount = 0;
	if (input.discountKind === "percent") docDiscount = mulDivRound(subtotal, assertInt(input.discountValue, "discount"), 1e4);
	else if (input.discountKind === "fixed") docDiscount = Math.min(subtotal, Math.max(0, assertInt(input.discountValue, "discount")));
	const shares = allocate(docDiscount, included.map((p) => p.amount));
	const after = /* @__PURE__ */ new Map();
	included.forEach((p, i) => after.set(p.line.id, p.amount - (shares[i] ?? 0)));
	const byVat = {
		standard: emptyBucket(),
		zero: emptyBucket(),
		exempt: emptyBucket()
	};
	for (const p of included) {
		const netOrGross = after.get(p.line.id) ?? 0;
		const bucket = byVat[p.line.vatCategory];
		if (p.line.vatCategory !== "standard" || rate === 0) {
			bucket.netCents += netOrGross;
			bucket.grossCents += netOrGross;
			continue;
		}
		if (input.vatMode === "inclusive") {
			const net = mulDivRound(netOrGross, 1e4, 1e4 + rate);
			const vat = netOrGross - net;
			bucket.netCents += net;
			bucket.vatCents += vat;
			bucket.grossCents += netOrGross;
		} else bucket.netCents += netOrGross;
	}
	if (input.vatMode === "exclusive") {
		byVat.standard.vatCents = mulDivRound(byVat.standard.netCents, rate, 1e4);
		byVat.standard.grossCents = byVat.standard.netCents + byVat.standard.vatCents;
	}
	const taxableNet = byVat.standard.netCents;
	const vat = byVat.standard.vatCents + byVat.zero.vatCents + byVat.exempt.vatCents;
	const grand = byVat.standard.grossCents + byVat.zero.grossCents + byVat.exempt.grossCents;
	const withholding = mulDivRound(taxableNet, Math.max(0, assertInt(input.withholdingBps, "wht")), 1e4);
	const withholdingVat = mulDivRound(vat, Math.max(0, assertInt(input.withholdingVatBps, "wht vat")), 1e4);
	const payments = Math.max(0, assertInt(input.paymentsCents, "payments"));
	const credits = Math.max(0, assertInt(input.creditsCents, "credits"));
	const balance = grand - withholding - withholdingVat - payments - credits;
	const cost = included.reduce((a, p) => a + p.cost, 0);
	const profit = taxableNet + byVat.zero.netCents + byVat.exempt.netCents - cost;
	const base = taxableNet + byVat.zero.netCents + byVat.exempt.netCents;
	const marginBps = base > 0 ? mulDivRound(profit, 1e4, base) : 0;
	return {
		lines: prepared.map((p) => {
			const amount = p.included ? after.get(p.line.id) ?? 0 : 0;
			let net = amount;
			let gross = amount;
			if (p.included && p.line.vatCategory === "standard" && rate > 0) {
				if (input.vatMode === "inclusive") {
					gross = amount;
					net = mulDivRound(amount, 1e4, 1e4 + rate);
				} else {
					net = amount;
					gross = amount + mulDivRound(amount, rate, 1e4);
				}
			}
			return {
				id: p.line.id,
				included: p.included,
				measureMilli: p.measure,
				netCents: net,
				grossCents: gross,
				costCents: p.included ? p.cost : 0
			};
		}),
		subtotalCents: subtotal,
		discountCents: docDiscount,
		byVat,
		taxableNetCents: taxableNet,
		vatCents: vat,
		grandCents: grand,
		withholdingCents: withholding,
		withholdingVatCents: withholdingVat,
		paymentsCents: payments,
		creditsCents: credits,
		balanceCents: balance,
		costCents: cost,
		profitCents: profit,
		marginBps
	};
}
//#endregion
export { formatMilli as a, nairobiYear as c, formatKes as i, todayNairobi as l, amountInWords as n, measureMilli as o, calculate as r, mulDivRound as s, addDays as t };

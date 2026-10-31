import { o as __toESM } from "../_runtime.mjs";
import { Z as require_react, w as require_jsx_runtime } from "../_libs/@tanstack/react-router+[...].mjs";
import { a as formatMilli, i as formatKes, l as todayNairobi, n as amountInWords, o as measureMilli, r as calculate, s as mulDivRound, t as addDays } from "./calc-DihF85Uf.mjs";
import { i as Shell, n as Field, o as TextInput, r as PageTitle, s as getWorkspace, t as Button } from "./ui-Cvc-MPG5.mjs";
//#region node_modules/.nitro/vite/services/ssr/assets/routes-CDhvfUbh.js
var import_react = /* @__PURE__ */ __toESM(require_react());
var import_jsx_runtime = require_jsx_runtime();
/** Day-month-year, same order as the Eagle fiscal slip (30-10-2026). */
function stampDate(value) {
	const raw = (value || "").trim().slice(0, 10);
	const [year, month, day] = (/^\d{4}-\d{2}-\d{2}$/.test(raw) ? raw : todayNairobi()).split("-");
	return `${day}-${month}-${year}`;
}
/** Rectangular chop. The signature is the boss's and stays in the artwork. Only the date is drawn. */
function DatedSignStamp({ date }) {
	const shown = stampDate(date);
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("figure", {
		className: "stamp-auth",
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("img", {
				src: "/brand/stamp-auth.png",
				alt: "Touchline authorised signature"
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
				className: "stamp-date",
				children: shown
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("figcaption", {
				className: "sr-only",
				children: ["Authorised on ", shown]
			})
		]
	});
}
/** Round company seal. No date — the signature is already in the centre. */
function RoundSeal() {
	return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("img", {
		src: "/brand/stamp-round.png",
		alt: "Touchline Branding Ltd company seal",
		className: "stamp-round"
	});
}
/**
* Company side only.
* Quotation, invoice, delivery (released by us) and receipt.
* Never in the customer acceptance / received-by box.
* Cheque face is not stamped with the dated chop — that waits for the cheque scan.
*/
function CompanyAuthority({ date, caption }) {
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		className: "company-authority",
		children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
			className: "font-display text-xs font-bold uppercase tracking-wide",
			children: caption || "For Touchline Branding Ltd"
		}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
			className: "stamp-pair",
			children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(DatedSignStamp, { date }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)(RoundSeal, {})]
		})]
	});
}
/** Left blank on purpose. This is the customer's chop, not ours. */
function CustomerStampBox() {
	return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
		className: "customer-stamp",
		children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", { children: "Customer stamp" })
	});
}
function logoFor(company, division) {
	if (division === "branding") return company.logoBranding || "/brand/branding-dark.png";
	return company.logoSignage || "";
}
function Letterhead({ company, division, title, number }) {
	const uploaded = logoFor(company, division);
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("header", {
		className: "flex flex-wrap items-start justify-between gap-4 border-b border-line pb-4",
		children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [
			division === "signage" && !uploaded ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "flex items-end gap-2",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("img", {
					src: "/brand/touchline-dark.png",
					alt: "Touchline",
					className: "h-12 w-auto max-w-64 object-contain"
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
					className: "font-script text-5xl leading-none text-gold",
					children: "Signage"
				})]
			}) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)("img", {
				src: uploaded || "/brand/branding-dark.png",
				alt: division === "signage" ? "Touchline Signage" : "Touchline Branding",
				className: "h-16 w-auto max-w-72 object-contain"
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
				className: "mt-2 text-xs font-semibold uppercase tracking-widest",
				children: company.legalName
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
				className: "text-xs text-muted",
				children: [
					company.poBox,
					", ",
					company.city,
					", ",
					company.country
				]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
				className: "text-xs text-muted",
				children: ["Tel: ", company.phones]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
				className: "text-xs text-muted",
				children: [
					company.email,
					" · ",
					company.website
				]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
				className: "mt-1 text-xs font-semibold tracking-wide",
				children: company.slogan
			}),
			company.kraPin ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
				className: "text-xs",
				children: ["KRA PIN: ", company.kraPin]
			}) : null,
			company.vatNumber ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
				className: "text-xs",
				children: ["VAT: ", company.vatNumber]
			}) : null
		] }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
			className: "text-right",
			children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h1", {
				className: "font-display text-3xl font-extrabold tracking-tight",
				children: title
			}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
				className: "mt-1 font-display text-lg",
				children: number
			})]
		})]
	});
}
function Meta({ rows }) {
	return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
		className: "rounded-xl border border-line p-3 text-sm",
		children: rows.filter((row) => row.value).map((row) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
			className: "flex justify-between gap-4 py-0.5",
			children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
				className: "text-muted",
				children: row.label
			}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
				className: "text-right font-medium",
				children: row.value
			})]
		}, row.label))
	});
}
function money(cents) {
	return formatKes(cents);
}
function QuotePaper({ company, quote, words, clientName }) {
	const number = quote.revision > 1 ? `${quote.number} Rev ${quote.revision}` : quote.number || "DRAFT";
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("article", {
		className: "document-sheet mx-auto max-w-4xl rounded-2xl border border-line p-6 shadow-sm sm:p-8",
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Letterhead, {
				company,
				division: quote.division,
				title: "QUOTATION",
				number
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "mt-4 grid gap-3 sm:grid-cols-2",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Meta, { rows: [
					{
						label: "Client",
						value: clientName
					},
					{
						label: "Project",
						value: quote.projectTitle
					},
					{
						label: "Reference",
						value: quote.clientRef
					},
					{
						label: "Tender",
						value: quote.tender ? "Yes" : ""
					}
				] }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Meta, { rows: [
					{
						label: "Date",
						value: quote.updatedAt?.slice(0, 10) || ""
					},
					{
						label: "Valid until",
						value: quote.validityUntil
					},
					{
						label: "Prepared by",
						value: quote.preparedBy
					},
					{
						label: "Prices",
						value: quote.vatMode === "inclusive" ? "VAT inclusive" : "VAT exclusive"
					}
				] })]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)(LineTable, {
				lines: quote.lines,
				vatMode: quote.vatMode
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Totals, {
				rows: [
					["Subtotal", quote.totals.subtotalCents],
					["Discount", quote.totals.discountCents],
					["Taxable amount", quote.totals.taxableNetCents],
					[`VAT ${company.vatRateBps / 100}%`, quote.totals.vatCents],
					["Grand total", quote.totals.grandCents]
				],
				grand: true
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
				className: "mt-3 text-sm font-medium",
				children: words
			}),
			quote.totals.byVat.exempt.netCents || quote.totals.byVat.zero.netCents ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
				className: "mt-1 text-xs text-muted",
				children: [
					"Zero-rated ",
					money(quote.totals.byVat.zero.netCents),
					" · Exempt ",
					money(quote.totals.byVat.exempt.netCents)
				]
			}) : null,
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", {
				className: "mt-4 text-sm",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h2", {
					className: "font-display text-sm font-bold uppercase tracking-wide",
					children: "Terms"
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
					className: "whitespace-pre-wrap text-pretty",
					children: quote.terms
				})]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)(PaymentBlock, { company }),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)(CompanyAuthority, {
				date: quote.updatedAt,
				caption: "For Touchline Branding Ltd"
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", {
				className: "mt-4 grid gap-3 rounded-xl border border-line p-3 text-sm sm:grid-cols-2",
				children: [
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
						className: "sm:col-span-2 text-xs font-semibold uppercase tracking-wide text-muted",
						children: "Customer acceptance — their signature and stamp, not ours"
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", { children: "Accepted by ______________________________" }),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", { children: "Date ________________" }),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", { children: "Signature ______________________________" }),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", { children: "LPO No. ________________" }),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)(CustomerStampBox, {})
				]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Footer, { company })
		]
	});
}
function InvoicePaper({ company, invoice, words }) {
	const title = invoice.kind === "proforma" ? "PROFORMA INVOICE" : "TAX INVOICE";
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("article", {
		className: "document-sheet mx-auto max-w-4xl rounded-2xl border border-line p-6 shadow-sm sm:p-8",
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Letterhead, {
				company,
				division: invoice.division,
				title,
				number: invoice.number || "DRAFT"
			}),
			!company.kraPin && invoice.kind !== "proforma" ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
				className: "mt-3 rounded-lg border border-line bg-paper px-3 py-2 text-xs",
				children: "KRA PIN is not on file yet. Add it in Settings before this is used as a tax invoice."
			}) : null,
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "mt-4 grid gap-3 sm:grid-cols-2",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Meta, { rows: [
					{
						label: "Client",
						value: invoice.clientName || ""
					},
					{
						label: "Project",
						value: invoice.projectTitle
					},
					{
						label: "LPO",
						value: invoice.lpoNumber
					},
					{
						label: "Quotation",
						value: invoice.quoteNumber || ""
					}
				] }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Meta, { rows: [
					{
						label: "Date",
						value: invoice.docDate
					},
					{
						label: "Due",
						value: invoice.dueDate
					},
					{
						label: "Kind",
						value: invoice.kind
					},
					{
						label: "Prices",
						value: invoice.vatMode === "inclusive" ? "VAT inclusive" : "VAT exclusive"
					}
				] })]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)(LineTable, {
				lines: invoice.lines,
				vatMode: invoice.vatMode
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Totals, {
				rows: [
					["Subtotal", invoice.totals.subtotalCents],
					["Discount", invoice.totals.discountCents],
					["Taxable amount", invoice.totals.taxableNetCents],
					[`VAT ${company.vatRateBps / 100}%`, invoice.totals.vatCents],
					["Grand total", invoice.totals.grandCents],
					["Withholding", invoice.totals.withholdingCents + invoice.totals.withholdingVatCents],
					["Paid", invoice.paidCents ?? 0],
					["Credits", invoice.creditedCents ?? 0],
					["Balance due", invoice.balanceCents ?? invoice.totals.balanceCents]
				],
				grand: true
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
				className: "mt-3 text-sm font-medium",
				children: words
			}),
			invoice.etimsControl ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "mt-4 flex items-center gap-4 rounded-xl border border-line p-3",
				children: [invoice.etimsQr ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("img", {
					src: invoice.etimsQr,
					alt: "eTIMS QR",
					className: "h-24 w-24"
				}) : null, /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "text-sm",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
						className: "font-semibold",
						children: ["eTIMS ", invoice.etimsProvider === "mock" ? "(mock — not a KRA invoice yet)" : ""]
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", { children: ["Control number: ", invoice.etimsControl] })]
				})]
			}) : null,
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("section", {
				className: "mt-4 text-sm whitespace-pre-wrap",
				children: invoice.terms
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)(PaymentBlock, { company }),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)(CompanyAuthority, { date: invoice.docDate }),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Footer, { company })
		]
	});
}
function DeliveryPaper({ company, note }) {
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("article", {
		className: "document-sheet landscape-sheet mx-auto max-w-5xl rounded-2xl border border-line p-6 shadow-sm",
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Letterhead, {
				company,
				division: note.division,
				title: "DELIVERY NOTE",
				number: note.number
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "mt-4 grid gap-3 sm:grid-cols-2",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Meta, { rows: [{
					label: "M/s",
					value: note.clientName || note.recipientName
				}, {
					label: "Deliver to",
					value: note.deliveryAddress
				}] }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Meta, { rows: [
					{
						label: "Date",
						value: note.docDate
					},
					{
						label: "L.P.O No.",
						value: note.lpoNumber
					},
					{
						label: "Inv. No.",
						value: note.invoiceNumber
					}
				] })]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
				className: "mt-3 text-sm",
				children: "Please receive the undermentioned goods in good order and condition."
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("table", {
				className: "mt-3 w-full border-collapse text-sm",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("thead", { children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("tr", {
					className: "border border-line",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", {
						className: "w-28 border border-line px-2 py-2 text-left",
						children: "Quantity"
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", {
						className: "border border-line px-2 py-2 text-left",
						children: "Description"
					})]
				}) }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("tbody", { children: note.lines.map((line) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("tr", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("td", {
					className: "border border-line px-2 py-2 tabular-nums",
					children: formatMilli(line.qtyMilli)
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("td", {
					className: "border border-line px-2 py-2",
					children: line.description
				})] }, line.id)) })]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "mt-4 grid gap-4 text-sm sm:grid-cols-2",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(CompanyAuthority, {
					date: note.docDate,
					caption: "Released by Touchline"
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "grid content-start gap-3",
					children: [
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
							className: "text-xs font-semibold uppercase tracking-wide text-muted",
							children: "Received by the customer"
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", { children: ["Name: ", note.signedName || "____________________"] }),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", { children: ["Signature: ", note.signatureData ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("img", {
							src: note.signatureData,
							alt: "Customer signature",
							className: "mt-1 h-16"
						}) : "____________________"] }),
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)(CustomerStampBox, {})
					]
				})]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
				className: "mt-3 text-xs font-semibold",
				children: "E&OE"
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Footer, { company })
		]
	});
}
function ReceiptPaper({ company, number, clientName, amountCents, words, method, reference, paidOn, invoiceNumber, status }) {
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("article", {
		className: "document-sheet mx-auto max-w-3xl rounded-2xl border border-line p-6 shadow-sm sm:p-8",
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Letterhead, {
				company,
				division: "branding",
				title: "RECEIPT",
				number: status === "void" ? `${number} VOID` : number
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "mt-4 grid gap-2 text-sm",
				children: [
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", { children: ["Received from ", /* @__PURE__ */ (0, import_jsx_runtime.jsx)("strong", { children: clientName })] }),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", { children: ["The sum of ", /* @__PURE__ */ (0, import_jsx_runtime.jsx)("strong", { children: words })] }),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", { children: ["Amount: ", /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("strong", { children: ["KES ", money(amountCents)] })] }),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", { children: [
						"Method: ",
						method,
						" ",
						reference ? `· ${reference}` : ""
					] }),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", { children: ["Date: ", paidOn] }),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", { children: ["For invoice: ", invoiceNumber || "—"] })
				]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)(CompanyAuthority, {
				date: paidOn,
				caption: "Received for Touchline Branding Ltd"
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Footer, { company })
		]
	});
}
function LineTable({ lines, vatMode }) {
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("table", {
		className: "mt-4 w-full border-collapse text-sm",
		children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("thead", { children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("tr", { children: [
			"No.",
			"Description",
			"Qty",
			"Unit",
			vatMode === "inclusive" ? "Price incl." : "Unit price",
			"Total"
		].map((head) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", {
			className: "border border-line px-2 py-2 text-left font-display text-xs uppercase tracking-wide",
			children: head
		}, head)) }) }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("tbody", { children: lines.map((line, index) => {
			const amount = mulDivRound(measureMilli(line), line.unitPriceCents, 1e3) + line.setupFeeCents;
			return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("tr", { children: [
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)("td", {
					className: "border border-line px-2 py-2",
					children: index + 1
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("td", {
					className: "border border-line px-2 py-2",
					children: [
						line.description,
						line.spec ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
							className: "block text-xs text-muted",
							children: line.spec
						}) : null,
						line.optional ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
							className: "block text-xs",
							children: "Optional — not in total"
						}) : null,
						line.optionGroup ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
							className: "block text-xs",
							children: ["Option ", line.optionGroup]
						}) : null,
						line.siteName ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
							className: "block text-xs",
							children: line.siteName
						}) : null
					]
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)("td", {
					className: "border border-line px-2 py-2 tabular-nums",
					children: line.pricingType === "sqm" ? `${formatMilli(line.qtyMilli)} · ${line.widthMm}×${line.heightMm} mm` : formatMilli(line.qtyMilli)
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)("td", {
					className: "border border-line px-2 py-2",
					children: line.unit
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)("td", {
					className: "border border-line px-2 py-2 text-right tabular-nums",
					children: money(line.unitPriceCents)
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)("td", {
					className: "border border-line px-2 py-2 text-right tabular-nums",
					children: money(amount)
				})
			] }, line.id);
		}) })]
	});
}
function Totals({ rows, grand }) {
	return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
		className: "mt-4 ml-auto w-full max-w-sm text-sm",
		children: rows.map(([label, value], index) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
			className: `flex justify-between gap-4 border-t border-line py-1 ${grand && index === rows.length - 1 ? "font-display text-base font-bold" : ""}`,
			children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: label }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
				className: "tabular-nums",
				children: money(value)
			})]
		}, label))
	});
}
function PaymentBlock({ company }) {
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", {
		className: "mt-4 grid gap-3 text-sm sm:grid-cols-2",
		children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
			className: "rounded-xl border border-line p-3",
			children: [
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h2", {
					className: "font-display text-xs font-bold uppercase tracking-wide",
					children: "Bank"
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", { children: [
					company.bankName,
					" · ",
					company.bankBranch
				] }),
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", { children: company.bankPoBox }),
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", { children: company.bankAccountName }),
				/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", { children: ["Account ", company.bankAccountNumber] }),
				/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", { children: ["Bank code ", company.bankCode] })
			]
		}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
			className: "rounded-xl border border-line p-3",
			children: [
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h2", {
					className: "font-display text-xs font-bold uppercase tracking-wide",
					children: "M-Pesa Lipa na Family"
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", { children: ["Paybill ", company.mpesaPaybill] }),
				/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", { children: ["Account ", company.mpesaAccount] }),
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", { children: company.mpesaBusinessName }),
				company.mpesaContact ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", { children: ["Contact centre ", company.mpesaContact] }) : null
			]
		})]
	});
}
function Footer({ company }) {
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("footer", {
		className: "mt-6 border-t border-line pt-2 text-center text-xs",
		children: [
			company.slogan,
			" · ",
			company.website,
			" · ",
			company.phones
		]
	});
}
var DOCS = [
	["invoice", "Invoice"],
	["quote", "Quotation"],
	["delivery", "Delivery"],
	["receipt", "Receipt"],
	["cheque", "Cheque"]
];
function Home() {
	return /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Shell, { children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(StampDesk, {}) });
}
function StampDesk() {
	const [company, setCompany] = (0, import_react.useState)(null);
	const [error, setError] = (0, import_react.useState)("");
	const [day, setDay] = (0, import_react.useState)(todayNairobi);
	const [kind, setKind] = (0, import_react.useState)("invoice");
	(0, import_react.useEffect)(() => {
		getWorkspace().then((ws) => setCompany(ws.company)).catch((err) => setError(err instanceof Error ? err.message : "Could not load the company"));
	}, []);
	const line = (0, import_react.useMemo)(() => ({
		id: "branding",
		description: "Branding",
		spec: "",
		pricingType: "lump",
		qtyMilli: 1e3,
		unitPriceCents: 4379e4,
		widthMm: 0,
		heightMm: 0,
		lengthMm: 0,
		letterCount: 0,
		unit: "job",
		vatCategory: "standard",
		lineDiscountKind: "none",
		lineDiscountValue: 0,
		optional: false,
		optionGroup: "",
		setupFeeCents: 0,
		unitCostCents: 0,
		siteId: "",
		siteName: "",
		apparel: []
	}), []);
	const totals = (0, import_react.useMemo)(() => calculate({
		lines: [line],
		vatMode: "inclusive",
		vatRateBps: company?.vatRateBps || 1600,
		discountKind: "none",
		discountValue: 0,
		selectedOptions: [],
		withholdingBps: 0,
		withholdingVatBps: 0,
		paymentsCents: 0,
		creditsCents: 0
	}), [company?.vatRateBps, line]);
	if (error) return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
		className: "text-sm text-danger",
		children: error
	});
	if (!company) return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
		className: "text-sm text-muted",
		children: "Opening the stamps…"
	});
	const words = amountInWords(totals.grandCents);
	const quote = {
		id: "sample",
		rootId: "sample",
		number: "TBR-Q-STAMP",
		revision: 1,
		division: "branding",
		clientId: "",
		contactId: "",
		projectTitle: "Branding",
		clientRef: "",
		status: "draft",
		vatMode: "inclusive",
		discountKind: "none",
		discountValue: 0,
		selectedOptions: [],
		validityUntil: addDays(day, company.defaultValidityDays || 14),
		terms: company.defaultTerms,
		internalNotes: "",
		costNotes: "",
		preparedBy: "Boss",
		lines: [line],
		totals,
		isTemplate: false,
		templateName: "",
		tender: false,
		updatedAt: day
	};
	const invoice = {
		id: "sample",
		number: "INV-STAMP",
		kind: "tax",
		status: "issued",
		division: "branding",
		clientId: "",
		contactId: "",
		quoteId: "",
		jobId: "",
		projectTitle: "Branding",
		lpoNumber: "",
		deliveryNoteNumber: "",
		docDate: day,
		dueDate: addDays(day, 30),
		vatMode: "inclusive",
		discountKind: "none",
		discountValue: 0,
		lines: [line],
		totals,
		terms: company.defaultTerms,
		etimsControl: "",
		etimsQr: "",
		etimsProvider: "",
		voidReason: "",
		clientName: "Customer",
		paidCents: 0,
		creditedCents: 0,
		balanceCents: totals.balanceCents
	};
	const note = {
		id: "sample",
		number: "DN-STAMP",
		jobId: "",
		clientId: "",
		division: "branding",
		status: "draft",
		docDate: day,
		lpoNumber: "",
		invoiceNumber: "",
		recipientName: "Customer",
		deliveryAddress: "Nairobi",
		lines: [{
			id: "1",
			sourceLineId: "",
			description: "Branding",
			qtyMilli: 1e3,
			orderedMilli: 1e3
		}],
		signatureData: "",
		signedName: "",
		signedAt: "",
		clientName: "Customer"
	};
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		className: "grid gap-4",
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)(PageTitle, {
				title: "Stamps",
				children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Button, {
					variant: "gold",
					onClick: () => window.print(),
					children: "Print or save PDF"
				})
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
				className: "max-w-3xl text-sm text-pretty text-muted",
				children: "The boss’s signature is already on both stamps. Touchline does not redraw it. The date on the rectangular stamp follows the document date — change the day below and it moves. The round seal has no date."
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "no-print grid gap-3 rounded-2xl border border-line bg-card p-4 sm:grid-cols-[12rem_1fr] sm:items-end",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Field, {
					label: "Document date",
					children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(TextInput, {
						type: "date",
						value: day,
						onChange: (e) => setDay(e.target.value || todayNairobi())
					})
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
					className: "flex flex-wrap gap-2",
					children: DOCS.map(([id, label]) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Button, {
						variant: kind === id ? "primary" : "ghost",
						onClick: () => setKind(id),
						children: label
					}, id))
				})]
			}),
			kind === "quote" ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(QuotePaper, {
				company,
				quote,
				words,
				clientName: "Customer"
			}) : null,
			kind === "invoice" ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(InvoicePaper, {
				company,
				invoice,
				words
			}) : null,
			kind === "delivery" ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(DeliveryPaper, {
				company,
				note
			}) : null,
			kind === "receipt" ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ReceiptPaper, {
				company,
				number: "RCT-STAMP",
				clientName: "Customer",
				amountCents: totals.grandCents,
				words,
				method: "cash",
				reference: "",
				paidOn: day,
				invoiceNumber: "INV-STAMP",
				status: "issued"
			}) : null,
			kind === "cheque" ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ChequeWait, { date: day }) : null
		]
	});
}
function ChequeWait({ date }) {
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("article", {
		className: "document-sheet mx-auto grid max-w-3xl gap-4 rounded-2xl border border-line p-6 shadow-sm sm:p-8",
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("header", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h2", {
				className: "font-display text-2xl font-extrabold",
				children: "Cheque — waiting for your extract"
			}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
				className: "mt-2 text-sm text-pretty",
				children: "Send a clear photo of a company cheque, face up. If you also stamp the back, send that too. The layout will follow Family Bank’s lines, not a made-up cheque."
			})] }),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("ul", {
				className: "grid gap-2 text-sm",
				children: [
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("li", { children: "Round seal: beside the signature. It must not cover the amount in words, the figures, or the numbers along the bottom." }),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("li", { children: "Dated signature stamp: not on the cheque. It goes on the payment voucher, dated the cheque date." }),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("li", { children: "The signature stays the one already in the stamp." })
				]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)(CompanyAuthority, {
				date,
				caption: "Payment voucher — for Touchline Branding Ltd"
			})
		]
	});
}
//#endregion
export { Home as component };

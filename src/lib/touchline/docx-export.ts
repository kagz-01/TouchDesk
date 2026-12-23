import {
  Document,
  Packer,
  Paragraph,
  TextRun,
  Table,
  TableRow,
  TableCell,
  WidthType,
  AlignmentType,
  BorderStyle,
  ShadingType,
  ImageRun,
} from "docx";
import type { Company, DocLine, Quotation } from "./types.ts";
import type { DocumentPrintOptions } from "@/components/paper";
import { formatCurrency, formatMilli, mulDivRound, amountInWords } from "./money.ts";
import { measureMilli } from "./calc.ts";
import {
  customerVisibleBreakdownItems,
  quotationPriceModeLabel,
  quotationSignoffRows,
  quotationVatLabel,
} from "./quote-document.ts";

const GOLD = "C4962C";
const DARK = "1C1914";
const GRAY = "666666";
const LIGHT_BG = "F7F6F3";
const BORDER_COLOR = "DDDDDD";

const thinBorder = {
  style: BorderStyle.SINGLE,
  size: 1,
  color: BORDER_COLOR,
};

const cellBorders = {
  top: thinBorder,
  bottom: thinBorder,
  left: thinBorder,
  right: thinBorder,
};

const noBorder = {
  style: BorderStyle.NONE,
  size: 0,
  color: "auto",
};

const transparentBorders = {
  top: noBorder,
  bottom: noBorder,
  left: noBorder,
  right: noBorder,
};

async function quotationLogo(company: Company, division: Quotation["division"]): Promise<ImageRun> {
  const source = division === "branding"
    ? company.logoBranding || "/brand/branding-dark.png"
    : company.logoSignage || "/brand/signage-dark.png";
  const image = new Image();
  image.src = source;
  await image.decode();
  if (!image.naturalWidth || !image.naturalHeight) {
    throw new Error("The company logo has invalid image dimensions.");
  }

  const maxWidth = 240;
  const maxHeight = 64;
  const scale = Math.min(1, maxWidth / image.naturalWidth, maxHeight / image.naturalHeight);
  const width = Math.max(1, Math.round(image.naturalWidth * scale));
  const height = Math.max(1, Math.round(image.naturalHeight * scale));
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Could not prepare the company logo for the Word quotation.");
  context.drawImage(image, 0, 0, width, height);

  const base64 = canvas.toDataURL("image/png").split(",")[1];
  if (!base64) throw new Error("Could not encode the company logo for the Word quotation.");
  const data = Uint8Array.from(atob(base64), (character) => character.charCodeAt(0));
  return new ImageRun({
    data,
    type: "png",
    transformation: { width, height },
  });
}

function quotationAcceptanceImage(dataUrl: string, width: number, height: number): ImageRun {
  const match = /^data:image\/png;base64,([A-Za-z0-9+/=]+)$/.exec(dataUrl);
  if (!match?.[1]) throw new Error("The customer signature or stamp image is invalid.");
  return new ImageRun({
    data: Uint8Array.from(atob(match[1]), (character) => character.charCodeAt(0)),
    type: "png",
    transformation: { width, height },
  });
}

export async function generateQuotationDocxBlob(
  quote: Quotation,
  company: Company,
  clientName: string,
  printOptions?: DocumentPrintOptions
): Promise<Blob> {
  const showTerms = printOptions?.showTerms ?? true;
  const showBankDetails = printOptions?.showBankDetails ?? true;
  const showCustomerStamp = printOptions?.showCustomerStamp ?? true;
  const showItemSpecs = printOptions?.showItemSpecs ?? true;
  const showUnitPrice = printOptions?.showUnitPrice ?? true;
  const showLineTotal = printOptions?.showLineTotal ?? true;
  const signoffRows = quotationSignoffRows(
    printOptions?.preparedBy ?? quote.preparedBy,
    printOptions?.approvedByName ?? quote.approvedByName,
  ).filter(({ label }) =>
    label === "Prepared by"
      ? (printOptions?.showPreparedBy ?? true)
      : (printOptions?.showApprovedBy ?? true),
  );
  const number = quote.revision > 1 ? `${quote.number} Rev ${quote.revision}` : quote.number || "DRAFT";
  const dateStr = quote.updatedAt ? quote.updatedAt.slice(0, 10) : new Date().toISOString().slice(0, 10);
  const words = amountInWords(quote.totals.grandCents, company.currencyCode);
  const logo = await quotationLogo(company, quote.division);

  // Group lines by sectionTitle
  const sections: { title: string | null; lines: DocLine[] }[] = [];
  let currentSection: { title: string | null; lines: DocLine[] } | null = null;
  for (const line of quote.lines) {
    const title = line.sectionTitle || null;
    if (!currentSection || currentSection.title !== title) {
      currentSection = { title, lines: [] };
      sections.push(currentSection);
    }
    currentSection.lines.push(line);
  }

  // 1. Header Paragraphs
  const companyTaxDetails = [
    company.kraPin ? `KRA PIN: ${company.kraPin}` : "",
    company.vatNumber ? `VAT No: ${company.vatNumber}` : "",
  ].filter(Boolean).join(" · ");
  const quoteTerms = quote.terms.trim() || company.defaultTerms.trim();
  const paymentDetails = [
    company.bankName ? `Bank: ${company.bankName}` : "",
    company.bankBranch ? `Branch: ${company.bankBranch}` : "",
    company.bankAccountName ? `Account name: ${company.bankAccountName}` : "",
    company.bankAccountNumber ? `Account: ${company.bankAccountNumber}` : "",
    company.mpesaBusinessName ? `M-Pesa: ${company.mpesaBusinessName}` : "",
    company.mpesaPaybill ? `Paybill: ${company.mpesaPaybill}` : "",
    company.mpesaAccount ? `Account: ${company.mpesaAccount}` : "",
  ].filter(Boolean).join(" · ");
  const headerElements = [
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { after: 100 },
      children: [logo],
    }),
    new Paragraph({
      alignment: AlignmentType.CENTER,
      children: [
        new TextRun({
          text: company.tradingName || company.legalName,
          bold: true,
          size: 32, // 16pt
          color: GOLD,
          font: "Arial",
        }),
      ],
    }),
    new Paragraph({
      alignment: AlignmentType.CENTER,
      children: [
        new TextRun({
          text: company.slogan,
          italics: true,
          bold: true,
          size: 20, // 10pt
          color: DARK,
          font: "Arial",
        }),
      ],
    }),
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { after: 200 },
      children: [
        new TextRun({
          text: [
            [company.poBox, company.city].filter(Boolean).join(" "),
            company.phones ? `Tel: ${company.phones}` : "",
            company.email ? `Email: ${company.email}` : "",
          ].filter(Boolean).join(" · "),
          size: 16,
          color: GRAY,
          font: "Arial",
        }),
        ...(companyTaxDetails ? [new TextRun({
          text: `\n${companyTaxDetails}`,
          size: 16,
          color: GRAY,
          font: "Arial",
        })] : []),
      ],
    }),
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { after: 200 },
      children: [
        new TextRun({
          text: `QUOTATION — ${number}`,
          bold: true,
          size: 26,
          color: DARK,
          font: "Arial",
        }),
      ],
    }),
  ];

  // 2. Metadata Table
  const metaTable = new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    borders: transparentBorders,
    rows: [
      new TableRow({
        children: [
          new TableCell({
            width: { size: 50, type: WidthType.PERCENTAGE },
            borders: transparentBorders,
            children: [
              new Paragraph({
                children: [
                  new TextRun({ text: "Client: ", bold: true, size: 18, font: "Arial" }),
                  new TextRun({ text: clientName, size: 18, font: "Arial" }),
                ],
              }),
              new Paragraph({
                children: [
                  new TextRun({ text: "Project: ", bold: true, size: 18, font: "Arial" }),
                  new TextRun({ text: quote.projectTitle || "—", size: 18, font: "Arial" }),
                ],
              }),
              new Paragraph({
                children: [
                  new TextRun({ text: "Reference: ", bold: true, size: 18, font: "Arial" }),
                  new TextRun({ text: quote.clientRef || "—", size: 18, font: "Arial" }),
                ],
              }),
              quote.tender
                ? new Paragraph({
                    children: [
                      new TextRun({ text: "Tender / RFQ: ", bold: true, size: 18, font: "Arial" }),
                      new TextRun({ text: "Yes", bold: true, color: GOLD, size: 18, font: "Arial" }),
                    ],
                  })
                : new Paragraph({ children: [] }),
            ],
          }),
          new TableCell({
            width: { size: 50, type: WidthType.PERCENTAGE },
            borders: transparentBorders,
            children: [
              new Paragraph({
                children: [
                  new TextRun({ text: "Date: ", bold: true, size: 18, font: "Arial" }),
                  new TextRun({ text: dateStr, size: 18, font: "Arial" }),
                ],
              }),
              new Paragraph({
                children: [
                  new TextRun({ text: "Valid until: ", bold: true, size: 18, font: "Arial" }),
                  new TextRun({ text: quote.validityUntil || "—", size: 18, font: "Arial" }),
                ],
              }),
              ...signoffRows.map(({ label, value }) =>
                new Paragraph({
                  children: [
                    new TextRun({ text: `${label}: `, bold: true, size: 18, font: "Arial" }),
                    new TextRun({ text: value, size: 18, font: "Arial" }),
                  ],
                }),
              ),
              ...(!showUnitPrice && !showLineTotal ? [] : [new Paragraph({
                children: [
                  new TextRun({ text: "Price Mode: ", bold: true, size: 18, font: "Arial" }),
                  new TextRun({
                    text: quotationPriceModeLabel(quote.vatMode),
                    size: 18,
                    font: "Arial",
                  }),
                ],
              })]),
            ],
          }),
        ],
      }),
    ],
  });

  // 3. Line Items Table
  const tableRows: TableRow[] = [
    // Header Row
    new TableRow({
      tableHeader: true,
      children: [
        new TableCell({
          width: { size: 6, type: WidthType.PERCENTAGE },
          shading: { fill: DARK, type: ShadingType.CLEAR },
          borders: cellBorders,
          children: [new Paragraph({ children: [new TextRun({ text: "No.", bold: true, color: "FFFFFF", size: 17, font: "Arial" })] })],
        }),
        new TableCell({
          width: { size: 48, type: WidthType.PERCENTAGE },
          shading: { fill: DARK, type: ShadingType.CLEAR },
          borders: cellBorders,
          children: [new Paragraph({ children: [new TextRun({ text: "Description & Specifications", bold: true, color: "FFFFFF", size: 17, font: "Arial" })] })],
        }),
        new TableCell({
          width: { size: 10, type: WidthType.PERCENTAGE },
          shading: { fill: DARK, type: ShadingType.CLEAR },
          borders: cellBorders,
          children: [new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun({ text: "Qty", bold: true, color: "FFFFFF", size: 17, font: "Arial" })] })],
        }),
        new TableCell({
          width: { size: 8, type: WidthType.PERCENTAGE },
          shading: { fill: DARK, type: ShadingType.CLEAR },
          borders: cellBorders,
          children: [new Paragraph({ children: [new TextRun({ text: "Unit", bold: true, color: "FFFFFF", size: 17, font: "Arial" })] })],
        }),
        ...(showUnitPrice ? [new TableCell({
          width: { size: 14, type: WidthType.PERCENTAGE },
          shading: { fill: DARK, type: ShadingType.CLEAR },
          borders: cellBorders,
          children: [new Paragraph({ alignment: AlignmentType.RIGHT, children: [new TextRun({ text: quote.vatMode === "inclusive" ? "Price (incl)" : "Unit Price", bold: true, color: "FFFFFF", size: 17, font: "Arial" })] })],
        })] : []),
        ...(showLineTotal ? [new TableCell({
          width: { size: 14, type: WidthType.PERCENTAGE },
          shading: { fill: DARK, type: ShadingType.CLEAR },
          borders: cellBorders,
          children: [new Paragraph({ alignment: AlignmentType.RIGHT, children: [new TextRun({ text: `Total (${company.currencyCode})`, bold: true, color: "FFFFFF", size: 17, font: "Arial" })] })],
        })] : []),
      ],
    }),
  ];

  let itemCounter = 1;
  for (const section of sections) {
    const sectionTotal = section.lines.reduce((sum, l) => {
      const amt = mulDivRound(measureMilli(l), l.unitPriceCents, 1000) + l.setupFeeCents;
      return sum + amt;
    }, 0);

    // Section Header row
    if (section.title) {
      tableRows.push(
        new TableRow({
          children: [
            new TableCell({
              columnSpan: 4 + (showUnitPrice ? 1 : 0) + (showLineTotal ? 1 : 0),
              shading: { fill: LIGHT_BG, type: ShadingType.CLEAR },
              borders: cellBorders,
              children: [
                new Paragraph({
                  children: [
                    new TextRun({
                      text: section.title,
                      bold: true,
                      color: GOLD,
                      size: 19,
                      font: "Arial",
                    }),
                  ],
                }),
              ],
            }),
          ],
        })
      );
    }

    // Line rows
    for (const line of section.lines) {
      const amount = mulDivRound(measureMilli(line), line.unitPriceCents, 1000) + line.setupFeeCents;
      const descRuns = [
        new TextRun({ text: line.description, bold: true, size: 18, font: "Arial" }),
      ];
      if (showItemSpecs && line.spec) {
        descRuns.push(new TextRun({ text: `\n${line.spec}`, size: 16, color: GRAY, font: "Arial" }));
      }
      if (showItemSpecs && line.siteName) {
        descRuns.push(new TextRun({ text: `\n📍 Site: ${line.siteName}`, size: 16, color: GRAY, font: "Arial" }));
      }
      if (line.optional) {
        descRuns.push(new TextRun({ text: "\n(Optional line — excluded from total)", italics: true, size: 15, color: "B25E00", font: "Arial" }));
      }

      tableRows.push(
        new TableRow({
          children: [
            new TableCell({
              borders: cellBorders,
              children: [new Paragraph({ children: [new TextRun({ text: String(itemCounter++), size: 18, color: GRAY, font: "Arial" })] })],
            }),
            new TableCell({
              borders: cellBorders,
              children: [new Paragraph({ children: descRuns })],
            }),
            new TableCell({
              borders: cellBorders,
              children: [
                new Paragraph({
                  alignment: AlignmentType.CENTER,
                  children: [
                    new TextRun({
                      text: showItemSpecs && line.pricingType === "sqm"
                        ? `${formatMilli(line.qtyMilli)} (${line.widthMm}×${line.heightMm}mm)`
                        : formatMilli(line.qtyMilli),
                      size: 18,
                      font: "Arial",
                    }),
                  ],
                }),
              ],
            }),
            new TableCell({
              borders: cellBorders,
              children: [new Paragraph({ children: [new TextRun({ text: line.unit, size: 18, color: GRAY, font: "Arial" })] })],
            }),
            ...(showUnitPrice ? [new TableCell({
              borders: cellBorders,
              children: [new Paragraph({ alignment: AlignmentType.RIGHT, children: [new TextRun({ text: formatCurrency(line.unitPriceCents, company.currencyCode, company.currencySymbol), size: 18, font: "Arial" })] })],
            })] : []),
            ...(showLineTotal ? [new TableCell({
              borders: cellBorders,
              children: [new Paragraph({ alignment: AlignmentType.RIGHT, children: [new TextRun({ text: formatCurrency(amount, company.currencyCode, company.currencySymbol), bold: true, size: 18, font: "Arial" })] })],
            })] : []),
          ],
        })
      );

      // Component Breakdown lines (if detailed mode is chosen by boss)
      if (quote.breakdownDisplayMode === "detailed" && line.breakdownItems && line.breakdownItems.length > 0) {
        for (const bi of customerVisibleBreakdownItems(line.breakdownItems)) {
          tableRows.push(
            new TableRow({
              children: [
                new TableCell({ borders: cellBorders, children: [new Paragraph("")] }),
                new TableCell({
                  borders: cellBorders,
                  children: [
                    new Paragraph({
                      indent: { left: 300 },
                      children: [
                        new TextRun({ text: "★ ", color: GOLD, size: 16 }),
                        new TextRun({ text: bi.name, size: 16, color: GRAY, font: "Arial" }),
                      ],
                    }),
                  ],
                }),
                new TableCell({
                  borders: cellBorders,
                  children: [new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun({ text: `${bi.qty} ${bi.unit}`, size: 16, color: GRAY, font: "Arial" })] })],
                }),
                new TableCell({ borders: cellBorders, children: [new Paragraph("")] }),
                ...(showUnitPrice ? [new TableCell({ borders: cellBorders, children: [new Paragraph("")] })] : []),
                ...(showLineTotal ? [new TableCell({ borders: cellBorders, children: [new Paragraph("")] })] : []),
              ],
            })
          );
        }
      }
    }

    // Section subtotal bar
    if (section.title) {
      tableRows.push(
        new TableRow({
          children: showLineTotal ? [
            new TableCell({
              columnSpan: 3 + (showUnitPrice ? 1 : 0),
              shading: { fill: LIGHT_BG, type: ShadingType.CLEAR },
              borders: cellBorders,
              children: [
                new Paragraph({
                  alignment: AlignmentType.RIGHT,
                  children: [
                    new TextRun({
                      text: `Subtotal — ${section.title}:`,
                      bold: true,
                      size: 17,
                      color: GRAY,
                      font: "Arial",
                    }),
                  ],
                }),
              ],
            }),
            new TableCell({
              shading: { fill: LIGHT_BG, type: ShadingType.CLEAR },
              borders: cellBorders,
              children: [
                new Paragraph({
                  alignment: AlignmentType.RIGHT,
                  children: [
                    new TextRun({
                      text: formatCurrency(sectionTotal, company.currencyCode, company.currencySymbol),
                      bold: true,
                      size: 18,
                      color: DARK,
                      font: "Arial",
                    }),
                  ],
                }),
              ],
            }),
          ] : [
            new TableCell({
              columnSpan: 4 + (showUnitPrice ? 1 : 0),
              shading: { fill: LIGHT_BG, type: ShadingType.CLEAR },
              borders: cellBorders,
              children: [
                new Paragraph({
                  alignment: AlignmentType.RIGHT,
                  children: [
                    new TextRun({
                      text: `Subtotal — ${section.title}: ${formatCurrency(sectionTotal, company.currencyCode, company.currencySymbol)}`,
                      bold: true,
                      size: 17,
                      color: GRAY,
                      font: "Arial",
                    }),
                  ],
                }),
              ],
            }),
          ],
        })
      );
    }
  }

  const itemsTable = new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    rows: tableRows,
  });

  // 4. Financial Totals Table
  const totalsRows: TableRow[] = [
    new TableRow({
      children: [
        new TableCell({
          borders: transparentBorders,
          children: [new Paragraph({ children: [new TextRun({ text: "Subtotal:", bold: true, size: 18, font: "Arial" })] })],
        }),
        new TableCell({
          borders: transparentBorders,
          children: [new Paragraph({ alignment: AlignmentType.RIGHT, children: [new TextRun({ text: formatCurrency(quote.totals.subtotalCents, company.currencyCode, company.currencySymbol), bold: true, size: 18, font: "Arial" })] })],
        }),
      ],
    }),
  ];

  if (quote.totals.discountCents > 0) {
    totalsRows.push(
      new TableRow({
        children: [
          new TableCell({
            borders: transparentBorders,
            children: [new Paragraph({ children: [new TextRun({ text: "Discount:", bold: true, size: 18, color: "B25E00", font: "Arial" })] })],
          }),
          new TableCell({
            borders: transparentBorders,
            children: [new Paragraph({ alignment: AlignmentType.RIGHT, children: [new TextRun({ text: formatCurrency(-quote.totals.discountCents, company.currencyCode, company.currencySymbol), bold: true, color: "B25E00", size: 18, font: "Arial" })] })],
          }),
        ],
      })
    );
  }

  const vatLabel = quotationVatLabel(quote.vatMode, company.vatRateBps);
  if (vatLabel) {
    totalsRows.push(new TableRow({
      children: [
        new TableCell({
          borders: transparentBorders,
          children: [new Paragraph({ children: [new TextRun({ text: vatLabel, size: 18, color: GRAY, font: "Arial" })] })],
        }),
        new TableCell({
          borders: transparentBorders,
          children: [new Paragraph({ alignment: AlignmentType.RIGHT, children: [new TextRun({ text: formatCurrency(quote.totals.vatCents, company.currencyCode, company.currencySymbol), size: 18, color: GRAY, font: "Arial" })] })],
        }),
      ],
    }));
  }
  totalsRows.push(new TableRow({
      children: [
        new TableCell({
          shading: { fill: LIGHT_BG, type: ShadingType.CLEAR },
          borders: cellBorders,
          children: [new Paragraph({ children: [new TextRun({ text: "GRAND TOTAL:", bold: true, size: 22, color: DARK, font: "Arial" })] })],
        }),
        new TableCell({
          shading: { fill: LIGHT_BG, type: ShadingType.CLEAR },
          borders: cellBorders,
          children: [new Paragraph({ alignment: AlignmentType.RIGHT, children: [new TextRun({ text: formatCurrency(quote.totals.grandCents, company.currencyCode, company.currencySymbol), bold: true, size: 22, color: GOLD, font: "Arial" })] })],
        }),
      ],
    }));

  const totalsTable = new Table({
    width: { size: 50, type: WidthType.PERCENTAGE },
    alignment: AlignmentType.RIGHT,
    borders: transparentBorders,
    rows: totalsRows,
  });

  // 5. Build Document
  const doc = new Document({
    sections: [
      {
        properties: {
          page: {
            margin: {
              top: 720,    // 0.5 in
              right: 720,
              bottom: 720,
              left: 720,
            },
          },
        },
        children: [
          ...headerElements,
          metaTable,
          new Paragraph({ spacing: { before: 200 } }),
          itemsTable,
          ...(showLineTotal ? [
            new Paragraph({ spacing: { before: 200 } }),
            totalsTable,
          ] : []),
          new Paragraph({
            spacing: { before: 200, after: 300 },
            children: [
              new TextRun({ text: "Amount in words: ", bold: true, size: 18, font: "Arial" }),
              new TextRun({ text: words, bold: true, italics: true, color: DARK, size: 18, font: "Arial" }),
            ],
          }),

          // Terms
          ...(showTerms && quoteTerms
            ? [
                new Paragraph({
                  children: [new TextRun({ text: "TERMS & CONDITIONS", bold: true, size: 18, color: GOLD, font: "Arial" })],
                }),
                new Paragraph({
                  spacing: { after: 200 },
                  children: [new TextRun({ text: quoteTerms, size: 16, color: GRAY, font: "Arial" })],
                }),
              ]
            : []),

          // Payment Details
          ...(showBankDetails && paymentDetails
            ? [
                new Paragraph({
                  children: [new TextRun({ text: "PAYMENT INSTRUCTIONS", bold: true, size: 18, color: GOLD, font: "Arial" })],
                }),
                new Paragraph({
                  spacing: { after: 300 },
                  children: [
                    new TextRun({
                      text: paymentDetails,
                      size: 16,
                      font: "Arial",
                    }),
                  ],
                }),
              ]
            : []),

          // Acceptance Box
          ...(showCustomerStamp
            ? [
                new Paragraph({
                  children: [new TextRun({ text: "CUSTOMER ACCEPTANCE — SIGNATURE & STAMP", bold: true, size: 18, color: DARK, font: "Arial" })],
                }),
                new Paragraph({
                  children: [
                    new TextRun({ text: `Accepted By: ${quote.acceptedBy || "__________________________________"}        Date: ${quote.acceptedAt ? new Date(quote.acceptedAt).toLocaleDateString("en-KE", { timeZone: "Africa/Nairobi" }) : "______________________"}\n`, size: 16, font: "Arial" }),
                    new TextRun({ text: `LPO No: ${quote.acceptedLpo || "____________________"}\n`, size: 16, font: "Arial" }),
                  ],
                }),
                new Paragraph({
                  children: [
                    new TextRun({ text: "Signature: ", size: 16, font: "Arial" }),
                    ...(quote.acceptedSignature
                      ? [quotationAcceptanceImage(quote.acceptedSignature, 180, 48)]
                      : [new TextRun({ text: "__________________________________", size: 16, font: "Arial" })]),
                  ],
                }),
                new Paragraph({
                  children: [
                    new TextRun({ text: "Customer Company Stamp:\n", size: 16, font: "Arial" }),
                    ...(quote.acceptedStampData
                      ? [quotationAcceptanceImage(quote.acceptedStampData, 100, 70)]
                      : [new TextRun({ text: "\n\n\n", size: 16, font: "Arial" })]),
                  ],
                }),
              ]
            : []),
        ],
      },
    ],
  });

  return Packer.toBlob(doc);
}

/** 1-Click Browser Download Helper for Word (.docx) */
export async function downloadQuotationDocx(
  quote: Quotation,
  company: Company,
  clientName: string,
  printOptions?: DocumentPrintOptions
): Promise<void> {
  const blob = await generateQuotationDocxBlob(quote, company, clientName, printOptions);
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  const safeNumber = (quote.number || "Draft").replace(/[^a-zA-Z0-9_-]/g, "_");
  a.download = `Quotation_${safeNumber}_Touchline.docx`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

/** Generic Word (.docx) export for Invoices, Delivery Notes, Job Cards, Receipts & Rate Cards */
export async function downloadDocumentDocx(opts: {
  docTitle: string;
  docNumber: string;
  company: Company;
  clientName?: string;
  meta?: Array<[string, string]>;
  columns: string[];
  rows: string[][];
  totals?: Array<[string, string]>;
  notes?: string;
}): Promise<void> {
  const { docTitle, docNumber, company, clientName, meta = [], columns, rows, totals = [], notes } = opts;
  const colWidth = Math.floor(100 / Math.max(columns.length, 1));

  const tableHeader = new TableRow({
    tableHeader: true,
    children: columns.map(
      (col) =>
        new TableCell({
          borders: cellBorders,
          shading: { type: ShadingType.CLEAR, fill: DARK },
          width: { size: colWidth, type: WidthType.PERCENTAGE },
          children: [
            new Paragraph({
              children: [new TextRun({ text: col, bold: true, color: "FFFFFF", size: 18 })],
            }),
          ],
        }),
    ),
  });

  const tableRows = rows.map(
    (row, rIdx) =>
      new TableRow({
        children: row.map(
          (cell) =>
            new TableCell({
              borders: cellBorders,
              shading: rIdx % 2 === 1 ? { type: ShadingType.CLEAR, fill: LIGHT_BG } : undefined,
              width: { size: colWidth, type: WidthType.PERCENTAGE },
              children: [
                new Paragraph({
                  children: [new TextRun({ text: cell || "—", size: 18, color: DARK })],
                }),
              ],
            }),
        ),
      }),
  );

  const doc = new Document({
    sections: [
      {
        properties: {
          page: {
            margin: { top: 720, bottom: 720, left: 720, right: 720 },
          },
        },
        children: [
          new Paragraph({
            children: [
              new TextRun({ text: company.legalName || "TOUCHLINE BRANDING LIMITED", bold: true, size: 28, color: DARK }),
            ],
          }),
          new Paragraph({
            spacing: { after: 180 },
            children: [
              new TextRun({ text: `${docTitle.toUpperCase()} · ${docNumber}`, bold: true, size: 24, color: GOLD }),
            ],
          }),
          ...(clientName
            ? [
                new Paragraph({
                  spacing: { after: 120 },
                  children: [
                    new TextRun({ text: "Client: ", bold: true, size: 20, color: GRAY }),
                    new TextRun({ text: clientName, bold: true, size: 20, color: DARK }),
                  ],
                }),
              ]
            : []),
          ...meta.map(
            ([k, v]) =>
              new Paragraph({
                spacing: { after: 60 },
                children: [
                  new TextRun({ text: `${k}: `, bold: true, size: 18, color: GRAY }),
                  new TextRun({ text: v || "—", size: 18, color: DARK }),
                ],
              }),
          ),
          new Paragraph({ spacing: { before: 140, after: 80 }, children: [] }),
          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            rows: [tableHeader, ...tableRows],
          }),
          ...totals.map(
            ([label, val]) =>
              new Paragraph({
                alignment: AlignmentType.RIGHT,
                spacing: { before: 80 },
                children: [
                  new TextRun({ text: `${label}: `, bold: true, size: 20, color: GRAY }),
                  new TextRun({ text: val, bold: true, size: 20, color: DARK }),
                ],
              }),
          ),
          ...(notes
            ? [
                new Paragraph({
                  spacing: { before: 200 },
                  children: [new TextRun({ text: notes, size: 18, color: GRAY })],
                }),
              ]
            : []),
        ],
      },
    ],
  });

  const blob = await Packer.toBlob(doc);
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  const safeDoc = docTitle.replace(/[^a-zA-Z0-9_-]/g, "_");
  const safeNum = (docNumber || "Draft").replace(/[^a-zA-Z0-9_-]/g, "_");
  a.download = `${safeDoc}_${safeNum}_Touchline.docx`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

import { useState } from "react";
import { Printer, Sliders, RotateCcw, Download, MessageSquare, Check } from "lucide-react";
import { BottomSheet, Button } from "./ui";

export type PaperSizeKey = "a4" | "a3" | "a5" | "a1" | "letter" | "legal" | "custom";
export type Orientation = "portrait" | "landscape";

export interface PrintVisibility {
  showCompanyStamp: boolean;   // Authority stamp / seal
  showClientStamp: boolean;    // Client chop box
  showTerms: boolean;          // Terms & Conditions block
  showItemSpecs: boolean;      // Item descriptions / technical specs
  showVolumeTiers: boolean;    // Volume discount breaks
  showBankDetails: boolean;    // Bank & M-Pesa details
  showInternalCosts: boolean;  // Floor cost & Margin (internal staff audit copy only)
}

export interface PrintSettings {
  paperSize: PaperSizeKey;
  customWidthMm: number;
  customHeightMm: number;
  orientation: Orientation;
  marginMm: number;
  scale: number;
  fitToOnePage: boolean;
  visibility: PrintVisibility;
}

export const PAPER_SIZE_SPECS: Record<
  PaperSizeKey,
  { label: string; widthMm: number; heightMm: number; description: string }
> = {
  a4: { label: "A4", widthMm: 210, heightMm: 297, description: "210 × 297 mm · Standard Office" },
  a3: { label: "A3", widthMm: 297, heightMm: 420, description: "297 × 420 mm · Double Size / Signage Plan" },
  a5: { label: "A5", widthMm: 148, heightMm: 210, description: "148 × 210 mm · Compact Voucher" },
  a1: { label: "A1", widthMm: 594, heightMm: 841, description: "594 × 841 mm · Large Plotter Format" },
  letter: { label: "Letter", widthMm: 216, heightMm: 279, description: "8.5 × 11 in · US Standard" },
  legal: { label: "Legal", widthMm: 216, heightMm: 356, description: "8.5 × 14 in · Extended Legal" },
  custom: { label: "Custom", widthMm: 210, heightMm: 297, description: "Fluid Custom Dimensions" },
};

export const DEFAULT_PRINT_VISIBILITY: PrintVisibility = {
  showCompanyStamp: true,
  showClientStamp: true,
  showTerms: true,
  showItemSpecs: true,
  showVolumeTiers: true,
  showBankDetails: true,
  showInternalCosts: false,
};

export const DEFAULT_PRINT_SETTINGS: PrintSettings = {
  paperSize: "a4",
  customWidthMm: 210,
  customHeightMm: 297,
  orientation: "portrait",
  marginMm: 8,
  scale: 92,
  fitToOnePage: true,
  visibility: DEFAULT_PRINT_VISIBILITY,
};

export function cleanWhatsAppNumber(phone?: string): string {
  if (!phone) return "254722668696";
  const first = phone.split(/[/,;]/)[0]?.trim() || "";
  const digits = first.replace(/[^0-9]/g, "");
  if (digits.startsWith("0")) return `254${digits.slice(1)}`;
  if (digits.startsWith("254")) return digits;
  if (digits.length >= 9) return `254${digits.slice(-9)}`;
  return "254722668696";
}

export function touchlineWhatsAppUrl({
  phone,
  text,
}: {
  phone?: string;
  text: string;
}): string {
  const num = cleanWhatsAppNumber(phone);
  return `https://wa.me/${num}?text=${encodeURIComponent(text)}`;
}

export function applyPrintStyles(settings: PrintSettings) {
  let styleEl = document.getElementById("touchline-print-settings") as HTMLStyleElement | null;
  if (!styleEl) {
    styleEl = document.createElement("style");
    styleEl.id = "touchline-print-settings";
    document.head.appendChild(styleEl);
  }

  const spec = PAPER_SIZE_SPECS[settings.paperSize];
  const widthMm = settings.paperSize === "custom" ? settings.customWidthMm : spec.widthMm;
  const heightMm = settings.paperSize === "custom" ? settings.customHeightMm : spec.heightMm;

  // In portrait: width x height. In landscape: height x width.
  const pageDimensions =
    settings.orientation === "landscape"
      ? `${heightMm}mm ${widthMm}mm`
      : `${widthMm}mm ${heightMm}mm`;

  const scaleFactor = settings.fitToOnePage
    ? Math.min(settings.scale, 92) / 100
    : settings.scale / 100;

  styleEl.textContent = `
    @page {
      size: ${pageDimensions};
      margin: 0 !important;
    }
    @media print {
      html, body, main, #root, #app {
        margin: 0 !important;
        padding: 0 !important;
        min-height: 0 !important;
        height: auto !important;
        background: #ffffff !important;
        color: #1c1914 !important;
        -webkit-print-color-adjust: exact !important;
        print-color-adjust: exact !important;
      }
      .no-print {
        display: none !important;
      }
      .document-sheet {
        margin: 0 auto !important;
        padding: ${settings.marginMm}mm !important;
        box-shadow: none !important;
        border: none !important;
        border-radius: 0 !important;
        background: #ffffff !important;
        color: #1c1914 !important;
        box-sizing: border-box !important;
        width: 100% !important;
        max-width: 100% !important;
        zoom: ${scaleFactor};
        -moz-transform: scale(${scaleFactor});
        -moz-transform-origin: top center;
        page-break-after: avoid !important;
        break-after: avoid !important;
        page-break-inside: avoid !important;
        break-inside: avoid !important;
      }
      ${
        settings.fitToOnePage
          ? `
        .document-sheet {
          max-height: 99vh !important;
          overflow: hidden !important;
          page-break-after: avoid !important;
          break-after: avoid !important;
        }
        .document-sheet header {
          padding-bottom: 0.5rem !important;
          margin-bottom: 0.5rem !important;
        }
        .document-sheet header img {
          max-height: 2.75rem !important;
        }
        .document-sheet header h1 {
          font-size: 1.35rem !important;
          margin-top: 0.2rem !important;
        }
        .document-sheet .mt-5 {
          margin-top: 0.55rem !important;
        }
        .document-sheet .mt-4 {
          margin-top: 0.45rem !important;
        }
        .document-sheet .mt-3 {
          margin-top: 0.35rem !important;
        }
        .document-sheet table th,
        .document-sheet table td {
          padding-top: 0.25rem !important;
          padding-bottom: 0.25rem !important;
          font-size: 0.8rem !important;
        }
        .document-sheet .customer-stamp {
          min-height: 5rem !important;
        }
        .document-sheet footer {
          margin-top: 0.4rem !important;
          padding-top: 0.4rem !important;
          font-size: 0.65rem !important;
        }
      `
          : ""
      }
      header,
      footer,
      .stamp-auth,
      .customer-stamp,
      .print-avoid-break,
      table,
      tr {
        break-inside: avoid !important;
        page-break-inside: avoid !important;
      }

      /* Visibility Controls (Client vs Internal) */
      ${!settings.visibility?.showCompanyStamp ? ".print-company-stamp, .authority-stamp, .company-authority { display: none !important; }" : ""}
      ${!settings.visibility?.showClientStamp ? ".customer-stamp, .client-chop { display: none !important; }" : ""}
      ${!settings.visibility?.showTerms ? ".print-terms, .document-terms, .terms-box { display: none !important; }" : ""}
      ${!settings.visibility?.showItemSpecs ? ".print-item-specs, .item-spec, .item-details { display: none !important; }" : ""}
      ${!settings.visibility?.showVolumeTiers ? ".print-volume-tiers, .volume-tiers, .tiers-col { display: none !important; }" : ""}
      ${!settings.visibility?.showBankDetails ? ".print-bank-details, .bank-details, .payment-instructions { display: none !important; }" : ""}
      ${!settings.visibility?.showInternalCosts ? ".print-internal-costs, .floor-cost-col { display: none !important; }" : ".print-internal-costs, .floor-cost-col { display: table-cell !important; }"}
    }
  `;
}

/**
 * 1-Tap direct Save PDF helper:
 * Instantly applies optimized single-page A4 print configuration and invokes native PDF/print dialog.
 */
export function triggerSavePdf(customSettings?: Partial<PrintSettings>) {
  const settings: PrintSettings = {
    ...DEFAULT_PRINT_SETTINGS,
    marginMm: 6,
    scale: 92,
    fitToOnePage: true,
    ...customSettings,
  };
  applyPrintStyles(settings);
  setTimeout(() => {
    window.print();
  }, 100);
}

export function PrintSetupModal({
  isOpen,
  onClose,
}: {
  isOpen: boolean;
  onClose: () => void;
}) {
  const [settings, setSettings] = useState<PrintSettings>(DEFAULT_PRINT_SETTINGS);

  const handlePrint = (customSettings?: PrintSettings) => {
    const s = customSettings || settings;
    applyPrintStyles(s);
    onClose();
    // Small timeout to allow the stylesheet to update before opening print
    setTimeout(() => {
      window.print();
    }, 150);
  };

  const handleReset = () => {
    setSettings(DEFAULT_PRINT_SETTINGS);
  };

  const currentSpec = PAPER_SIZE_SPECS[settings.paperSize];

  return (
    <BottomSheet isOpen={isOpen} onClose={onClose} title="Print & PDF Layout Setup">
      <div className="grid gap-5 p-5 text-sm max-h-[80vh] overflow-y-auto">
        {/* Anti-Header Notice */}
        <div className="rounded-xl border border-emerald-500/30 bg-emerald-50/60 dark:bg-emerald-950/20 px-3.5 py-2.5 text-xs text-emerald-800 dark:text-emerald-300 flex items-center gap-2">
          <Check className="size-4 shrink-0 text-emerald-600" />
          <span>Browser URLs, page numbers, and timestamps are stripped clean. Only official Touchline letterhead will print.</span>
        </div>

        {/* 1. Paper Size Selector */}
        <div>
          <label className="block text-xs font-bold uppercase tracking-wider text-muted mb-2">
            Paper Size
          </label>
          <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
            {(Object.keys(PAPER_SIZE_SPECS) as PaperSizeKey[]).map((key) => {
              const spec = PAPER_SIZE_SPECS[key];
              const isSelected = settings.paperSize === key;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => setSettings((s) => ({ ...s, paperSize: key }))}
                  className={`rounded-xl border px-3 py-2 text-center transition-all ${
                    isSelected
                      ? "border-action bg-action/10 font-bold text-action shadow-xs"
                      : "border-line bg-background/40 hover:border-action/40 text-muted"
                  }`}
                >
                  <div className="font-display text-sm font-black text-ink">{spec.label}</div>
                  <div className="text-[10px] text-muted truncate">
                    {key === "custom" ? "Custom mm" : `${spec.widthMm}×${spec.heightMm}`}
                  </div>
                </button>
              );
            })}
          </div>

          {/* Custom Size Fluid Inputs */}
          {settings.paperSize === "custom" && (
            <div className="mt-3 rounded-xl border border-line bg-background/30 p-3 grid grid-cols-2 gap-3 animate-in fade-in">
              <div>
                <label className="block text-[11px] font-bold text-muted mb-1">
                  Width (mm)
                </label>
                <input
                  type="number"
                  min="50"
                  max="2000"
                  value={settings.customWidthMm}
                  onChange={(e) =>
                    setSettings((s) => ({ ...s, customWidthMm: Number(e.target.value) || 210 }))
                  }
                  className="w-full rounded-lg border border-line bg-card px-3 py-1.5 text-sm font-bold text-ink"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-muted mb-1">
                  Height (mm)
                </label>
                <input
                  type="number"
                  min="50"
                  max="2000"
                  value={settings.customHeightMm}
                  onChange={(e) =>
                    setSettings((s) => ({ ...s, customHeightMm: Number(e.target.value) || 297 }))
                  }
                  className="w-full rounded-lg border border-line bg-card px-3 py-1.5 text-sm font-bold text-ink"
                />
              </div>
            </div>
          )}
        </div>

        {/* 2. Orientation */}
        <div>
          <label className="block text-xs font-bold uppercase tracking-wider text-muted mb-2">
            Orientation
          </label>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setSettings((s) => ({ ...s, orientation: "portrait" }))}
              className={`flex items-center justify-center gap-2 rounded-xl border py-2.5 font-bold transition-all ${
                settings.orientation === "portrait"
                  ? "border-action bg-action/10 text-action"
                  : "border-line bg-background/40 text-muted"
              }`}
            >
              <div className="h-4 w-3 rounded-xs border-2 border-current" />
              <span>Portrait (Tall)</span>
            </button>
            <button
              type="button"
              onClick={() => setSettings((s) => ({ ...s, orientation: "landscape" }))}
              className={`flex items-center justify-center gap-2 rounded-xl border py-2.5 font-bold transition-all ${
                settings.orientation === "landscape"
                  ? "border-action bg-action/10 text-action"
                  : "border-line bg-background/40 text-muted"
              }`}
            >
              <div className="h-3 w-4 rounded-xs border-2 border-current" />
              <span>Landscape (Wide)</span>
            </button>
          </div>
        </div>

        {/* 3. Fluid Margins */}
        <div>
          <div className="flex items-center justify-between mb-2">
            <label className="text-xs font-bold uppercase tracking-wider text-muted">
              Fluid Print Margin
            </label>
            <span className="font-mono text-xs font-bold text-ink">{settings.marginMm} mm</span>
          </div>

          <div className="flex gap-2 mb-2">
            {[
              { label: "Zero", val: 0 },
              { label: "Compact", val: 6 },
              { label: "Standard", val: 10 },
              { label: "Spacious", val: 18 },
            ].map((p) => (
              <button
                key={p.label}
                type="button"
                onClick={() => setSettings((s) => ({ ...s, marginMm: p.val }))}
                className={`flex-1 rounded-lg border py-1 text-xs font-semibold ${
                  settings.marginMm === p.val
                    ? "border-action bg-action text-on-action"
                    : "border-line bg-background/40 text-muted"
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>

          <input
            type="range"
            min="0"
            max="30"
            step="1"
            value={settings.marginMm}
            onChange={(e) => setSettings((s) => ({ ...s, marginMm: Number(e.target.value) }))}
            className="w-full accent-action"
          />
        </div>

        {/* 4. Fit to 1 Page & Scale */}
        <div className="rounded-xl border border-line bg-background/30 p-3.5 space-y-3">
          <label className="flex items-center gap-2.5 cursor-pointer">
            <input
              type="checkbox"
              checked={settings.fitToOnePage}
              onChange={(e) => setSettings((s) => ({ ...s, fitToOnePage: e.target.checked }))}
              className="size-4 accent-action rounded"
            />
            <div>
              <span className="font-bold text-ink text-xs block">
                ⚡ Auto-Fit Single Page (No spillover)
              </span>
              <span className="text-[11px] text-muted block">
                Optimizes spacing so quotes, invoices, and delivery notes print cleanly on 1 sheet.
              </span>
            </div>
          </label>

          <div>
            <div className="flex justify-between items-center text-xs mb-1">
              <span className="text-muted">Document Scale</span>
              <span className="font-mono font-bold text-ink">{settings.scale}%</span>
            </div>
            <input
              type="range"
              min="75"
              max="125"
              step="1"
              value={settings.scale}
              onChange={(e) => setSettings((s) => ({ ...s, scale: Number(e.target.value) }))}
              className="w-full accent-action"
            />
          </div>
        </div>

        {/* 5. Document Elements Visibility (Client vs Internal) */}
        <div className="rounded-xl border border-line bg-background/30 p-3.5 space-y-3">
          <div className="flex items-center justify-between">
            <label className="text-xs font-bold uppercase tracking-wider text-muted flex items-center gap-1.5">
              <span>👁️ What to Show Client on Document</span>
            </label>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setSettings((s) => ({ ...s, visibility: DEFAULT_PRINT_VISIBILITY }))}
                className="text-2xs font-semibold text-action hover:underline"
              >
                Reset to Client Default
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
            <label className="flex items-center gap-2 cursor-pointer p-2 rounded-lg border border-line/60 bg-card hover:border-action/40">
              <input
                type="checkbox"
                checked={settings.visibility.showCompanyStamp}
                onChange={(e) =>
                  setSettings((s) => ({
                    ...s,
                    visibility: { ...s.visibility, showCompanyStamp: e.target.checked },
                  }))
                }
                className="size-4 accent-action rounded"
              />
              <span className="text-ink">Company Authority Stamp &amp; Seal</span>
            </label>

            <label className="flex items-center gap-2 cursor-pointer p-2 rounded-lg border border-line/60 bg-card hover:border-action/40">
              <input
                type="checkbox"
                checked={settings.visibility.showClientStamp}
                onChange={(e) =>
                  setSettings((s) => ({
                    ...s,
                    visibility: { ...s.visibility, showClientStamp: e.target.checked },
                  }))
                }
                className="size-4 accent-action rounded"
              />
              <span className="text-ink">Client Chop &amp; Signature Box</span>
            </label>

            <label className="flex items-center gap-2 cursor-pointer p-2 rounded-lg border border-line/60 bg-card hover:border-action/40">
              <input
                type="checkbox"
                checked={settings.visibility.showTerms}
                onChange={(e) =>
                  setSettings((s) => ({
                    ...s,
                    visibility: { ...s.visibility, showTerms: e.target.checked },
                  }))
                }
                className="size-4 accent-action rounded"
              />
              <span className="text-ink">Terms &amp; Framework Conditions</span>
            </label>

            <label className="flex items-center gap-2 cursor-pointer p-2 rounded-lg border border-line/60 bg-card hover:border-action/40">
              <input
                type="checkbox"
                checked={settings.visibility.showItemSpecs}
                onChange={(e) =>
                  setSettings((s) => ({
                    ...s,
                    visibility: { ...s.visibility, showItemSpecs: e.target.checked },
                  }))
                }
                className="size-4 accent-action rounded"
              />
              <span className="text-ink">Item Descriptions &amp; Specs</span>
            </label>

            <label className="flex items-center gap-2 cursor-pointer p-2 rounded-lg border border-line/60 bg-card hover:border-action/40">
              <input
                type="checkbox"
                checked={settings.visibility.showVolumeTiers}
                onChange={(e) =>
                  setSettings((s) => ({
                    ...s,
                    visibility: { ...s.visibility, showVolumeTiers: e.target.checked },
                  }))
                }
                className="size-4 accent-action rounded"
              />
              <span className="text-ink">Volume Discount Breaks</span>
            </label>

            <label className="flex items-center gap-2 cursor-pointer p-2 rounded-lg border border-line/60 bg-card hover:border-action/40">
              <input
                type="checkbox"
                checked={settings.visibility.showBankDetails}
                onChange={(e) =>
                  setSettings((s) => ({
                    ...s,
                    visibility: { ...s.visibility, showBankDetails: e.target.checked },
                  }))
                }
                className="size-4 accent-action rounded"
              />
              <span className="text-ink">Bank &amp; M-Pesa Instructions</span>
            </label>
          </div>

          {/* Admin Floor Cost & Margin Toggle */}
          <div className="pt-2 border-t border-line/60">
            <label className="flex items-center gap-2.5 cursor-pointer p-2.5 rounded-xl border border-amber-500/30 bg-amber-500/10 hover:bg-amber-500/15">
              <input
                type="checkbox"
                checked={settings.visibility.showInternalCosts}
                onChange={(e) =>
                  setSettings((s) => ({
                    ...s,
                    visibility: { ...s.visibility, showInternalCosts: e.target.checked },
                  }))
                }
                className="size-4 accent-amber-600 rounded"
              />
              <div>
                <span className="font-bold text-amber-900 dark:text-amber-200 text-xs block">
                  🔒 Include Internal Floor Cost &amp; Gross Margin (Staff Audit Copy)
                </span>
                <span className="text-[11px] text-amber-800/80 dark:text-amber-300/80 block">
                  Off by default. When enabled, prints production costs and margins for internal shop-floor meetings.
                </span>
              </div>
            </label>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex flex-col gap-2 pt-2 border-t border-line">
          <Button
            variant="gold"
            onClick={() => handlePrint()}
            className="w-full py-3 text-base shadow-md flex items-center justify-center gap-2"
          >
            <Printer className="size-4" />
            <span>
              Print / Save PDF ({currentSpec.label} {settings.orientation})
            </span>
          </Button>

          <div className="flex gap-2">
            <Button
              variant="ghost"
              onClick={handleReset}
              className="flex-1 text-xs text-muted flex items-center justify-center gap-1.5"
            >
              <RotateCcw className="size-3.5" />
              <span>Reset Defaults</span>
            </Button>
            <Button
              variant="ghost"
              onClick={() => handlePrint(DEFAULT_PRINT_SETTINGS)}
              className="flex-1 text-xs text-ink font-semibold"
            >
              ⚡ Quick Print (Standard A4)
            </Button>
          </div>
        </div>
      </div>
    </BottomSheet>
  );
}

/**
 * Reusable PrintButton that seamlessly integrates with all TouchDesk documents.
 * Directly opens the Print Setup Modal where size, fluid margins and 1-page fit can be customized.
 */
export function PrintButton({
  variant = "gold",
  className = "",
  label = "Print or save PDF",
}: {
  variant?: "gold" | "primary" | "ghost" | "danger";
  className?: string;
  label?: string;
}) {
  const [modalOpen, setModalOpen] = useState(false);

  return (
    <>
      <Button
        variant={variant}
        onClick={() => setModalOpen(true)}
        className={`inline-flex items-center gap-1.5 ${className}`}
        title="Print or export PDF with custom paper size (A1, A3, A4, Custom) and fluid margins"
      >
        <Printer className="size-4" />
        <span>{label}</span>
      </Button>

      <PrintSetupModal isOpen={modalOpen} onClose={() => setModalOpen(false)} />
    </>
  );
}

export interface DocumentActionsBarProps {
  title: string;
  docKind?: "delivery" | "quote" | "invoice" | "receipt" | "statement" | "jobcard";
  docNumber?: string;
  clientName?: string;
  companyPhones?: string;
  isSigned?: boolean;
  signerName?: string;
  signedAt?: string;
  customWhatsAppText?: string;
  onCustomSavePdf?: () => void;
  onDownloadDocx?: () => void;
  className?: string;
  showSavePdf?: boolean;
  showPrintSetup?: boolean;
  showWhatsApp?: boolean;
}

/**
 * Clean Document Actions Bar providing distinct, high-clarity UX for:
 * 1. 📥 Direct "Save PDF to Phone" (1-tap single-page fit)
 * 2. 🖨️ "Print Setup" (A1, A3, A4, Custom sizes & margins)
 * 3. 📲 "Send to Touchline Desk" (WhatsApp link back to staff)
 */
export function DocumentActionsBar({
  title,
  docKind,
  docNumber,
  clientName,
  companyPhones,
  isSigned,
  signerName,
  signedAt,
  customWhatsAppText,
  onCustomSavePdf,
  onDownloadDocx,
  className = "",
  showSavePdf = true,
  showPrintSetup = true,
  showWhatsApp = true,
}: DocumentActionsBarProps) {
  const [modalOpen, setModalOpen] = useState(false);

  const handleSavePdf = () => {
    if (onCustomSavePdf) {
      onCustomSavePdf();
    } else {
      triggerSavePdf();
    }
  };

  const currentUrl = typeof window !== "undefined" ? window.location.href : "";

  const defaultWaText = isSigned
    ? `*Touchline Document Service — ${docKind === "jobcard" ? "Job Card Approved & Signed" : "Delivery Handover Confirmed"}*
📄 *Document:* ${title} ${docNumber ? `(${docNumber})` : ""}
🏢 *Client:* ${clientName || "Client"}
👤 *${docKind === "jobcard" ? "Approved by" : "Received by"}:* ${signerName || "Client"}${signedAt ? ` · ${new Date(signedAt).toLocaleString("en-KE", { timeZone: "Africa/Nairobi" })}` : ""}
✅ *Status:* Officially Signed & Acknowledged
🔗 *View Signed Copy:* ${currentUrl}`
    : `*Touchline Document Service — Document Inquiry*
📄 *Document:* ${title} ${docNumber ? `(${docNumber})` : ""}
🏢 *Client:* ${clientName || "Client"}
🔗 *Link:* ${currentUrl}`;

  const waHref = touchlineWhatsAppUrl({
    phone: companyPhones,
    text: customWhatsAppText || defaultWaText,
  });

  return (
    <div className={`no-print flex flex-wrap items-center justify-between gap-2.5 rounded-2xl border border-line/80 bg-card/95 backdrop-blur-md p-2.5 sm:p-3 shadow-md ${className}`}>
      <div className="flex items-center gap-2">
        <span className="size-2 rounded-full bg-gold" />
        <span className="text-xs font-bold text-ink truncate max-w-[180px] sm:max-w-xs">{title}</span>
        {isSigned && (
          <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-black uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
            ✓ Signed
          </span>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {onDownloadDocx && (
          <button
            type="button"
            onClick={onDownloadDocx}
            className="inline-flex items-center gap-1.5 rounded-xl border border-line bg-background/60 px-3 py-2 text-xs font-bold text-ink shadow-xs hover:border-gold/50 hover:bg-gold/10 transition-all active:scale-95 cursor-pointer"
            title="Download editable Microsoft Word (.docx) document"
          >
            <span>📄</span>
            <span>Word (.docx)</span>
          </button>
        )}

        {showSavePdf && (
          <button
            type="button"
            onClick={handleSavePdf}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#c4962c] px-3.5 py-2 text-xs font-extrabold text-[#1c1914] shadow-xs hover:bg-[#b08422] transition-all active:scale-95"
            title="Download clean 1-page PDF directly to device"
          >
            <Download className="size-3.5 stroke-[2.5]" />
            <span>Save PDF to Phone</span>
          </button>
        )}

        {showWhatsApp && (
          <a
            href={waHref}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3 py-2 text-xs font-bold text-white shadow-xs hover:bg-emerald-700 transition-all active:scale-95"
            title="Send document confirmation or inquiry directly to Touchline Desk on WhatsApp"
          >
            <MessageSquare className="size-3.5" />
            <span className="hidden xs:inline">Send to Touchline</span>
            <span className="xs:hidden">WhatsApp</span>
          </a>
        )}

        {showPrintSetup && (
          <button
            type="button"
            onClick={() => setModalOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-line bg-background/60 px-3 py-2 text-xs font-semibold text-muted hover:border-gold/50 hover:text-ink transition-all active:scale-95"
            title="Configure paper size (A1, A3, A4, Custom) and fluid margins"
          >
            <Sliders className="size-3.5" />
            <span className="hidden sm:inline">Print Options</span>
            <span className="sm:hidden">Print</span>
          </button>
        )}
      </div>

      <PrintSetupModal isOpen={modalOpen} onClose={() => setModalOpen(false)} />
    </div>
  );
}


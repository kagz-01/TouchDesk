import { useState, useRef, useEffect } from "react";
import { Printer, Download, MessageSquare, SlidersHorizontal } from "lucide-react";
import { Button } from "./ui";
import type { DocumentPrintOptions } from "./paper";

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
      /* Hide ALL app chrome — only the document-sheet prints */
      body, #root, #app, html {
        margin: 0 !important;
        padding: 0 !important;
        min-height: 0 !important;
        height: auto !important;
        overflow: visible !important;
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
      }
      ${
        settings.fitToOnePage
          ? `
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
      .company-authority,
      .customer-stamp,
      .print-avoid-break,
      .payment-block,
      .doc-footer-block,
      tfoot,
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
  // Call window.print() synchronously inside the click gesture so mobile browsers (iOS/Android) do not block it
  window.print();
}

// Deprecated: Kept as no-op stub for backward compatibility. Direct printing replaces intrusive modals.
export function PrintSetupModal({
  isOpen: _isOpen,
  onClose: _onClose,
}: {
  isOpen: boolean;
  onClose: () => void;
}) {
  return null;
}

/**
 * Global SaveDropdown component (unified across Quotes, Invoices, Rate Cards)
 * - 1-Click primary action: Save PDF directly
 * - Chevron dropdown: Save as PDF, Save as Word (.docx), or Direct Print
 */
export function SaveDropdown({
  onSavePdf,
  onSaveWord,
  onPrint,
  label = "Save PDF",
  className = "",
  disabled = false,
}: {
  onSavePdf?: () => void;
  onSaveWord?: () => void;
  onPrint?: () => void;
  label?: string;
  className?: string;
  disabled?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [alignLeft, setAlignLeft] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const handler = (e: PointerEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", handler);
    return () => document.removeEventListener("pointerdown", handler);
  }, [open]);

  const toggleOpen = () => {
    if (disabled) return;
    if (!open && ref.current) {
      const rect = ref.current.getBoundingClientRect();
      setAlignLeft(rect.right < 180);
    }
    setOpen((v) => !v);
  };

  const handlePdf = () => {
    setOpen(false);
    if (onSavePdf) onSavePdf();
    else triggerSavePdf();
  };

  const handlePrint = () => {
    setOpen(false);
    if (onPrint) onPrint();
    else triggerSavePdf();
  };

  return (
    <div ref={ref} className={`relative inline-block ${className}`}>
      <div className="inline-flex rounded-xl overflow-hidden border border-[#c4962c] shadow-xs">
        {/* Primary action: PDF */}
        <button
          type="button"
          disabled={disabled}
          onClick={handlePdf}
          className="inline-flex items-center gap-1.5 bg-[#c4962c] px-3 py-1.5 sm:px-3.5 sm:py-2 text-xs font-extrabold text-[#1c1914] hover:bg-[#b08422] transition-colors active:scale-95 cursor-pointer disabled:pointer-events-none disabled:opacity-50"
          title="Save clean 1-page PDF directly to device"
        >
          <span>⬇️</span>
          <span>{label}</span>
        </button>
        {/* Chevron to open dropdown */}
        <button
          type="button"
          disabled={disabled}
          onClick={toggleOpen}
          aria-expanded={open}
          className="inline-flex items-center border-l border-[#b08422] bg-[#c4962c] px-2.5 py-1.5 sm:px-2 sm:py-2 text-[#1c1914] hover:bg-[#b08422] transition-colors active:scale-95 cursor-pointer disabled:pointer-events-none disabled:opacity-50"
          title="More export options"
          aria-label="Save options"
        >
          <svg className="size-3" viewBox="0 0 12 12" fill="currentColor">
            <path d="M2 4l4 4 4-4" stroke="currentColor" strokeWidth="1.5" fill="none" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>
      </div>

      {open && (
        <div
          className={[
            "absolute top-full mt-1 z-50 min-w-[170px] max-w-[calc(100vw-2rem)] rounded-xl border border-line bg-card shadow-xl overflow-hidden animate-in fade-in zoom-in-95",
            alignLeft ? "left-0" : "right-0",
          ].join(" ")}
        >
          <button
            type="button"
            disabled={disabled}
            onClick={handlePdf}
            className="flex w-full items-center gap-2.5 px-4 py-2.5 text-xs font-bold text-ink hover:bg-action/10 transition-colors cursor-pointer text-left disabled:pointer-events-none disabled:opacity-50"
          >
            <span>📄</span>
            <span>Save as PDF</span>
          </button>
          {onSaveWord && (
            <button
              type="button"
              disabled={disabled}
              onClick={() => {
                setOpen(false);
                onSaveWord();
              }}
              className="flex w-full items-center gap-2.5 border-t border-line/60 px-4 py-2.5 text-xs font-bold text-ink hover:bg-action/10 transition-colors cursor-pointer text-left disabled:pointer-events-none disabled:opacity-50"
            >
              <span>📝</span>
              <span>Save as Word (.docx)</span>
            </button>
          )}
          <button
            type="button"
            disabled={disabled}
            onClick={handlePrint}
            className="flex w-full items-center gap-2.5 border-t border-line/60 px-4 py-2.5 text-xs font-bold text-ink hover:bg-action/10 transition-colors cursor-pointer text-left disabled:pointer-events-none disabled:opacity-50"
          >
            <span>🖨️</span>
            <span>Print directly</span>
          </button>
        </div>
      )}
    </div>
  );
}

export interface GenerateOption {
  id: string;
  label: string;
  icon?: string;
  description?: string;
  onClick: () => void;
  disabled?: boolean;
}

/**
 * Unified GenerateDropdown — groups all downstream document creation
 * (e.g. Delivery Note, Job Card, Invoice, Quotation, Receipt) into one intentional menu.
 */
export function GenerateDropdown({
  options,
  label = "Generate",
  className = "",
}: {
  options: GenerateOption[];
  label?: string;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const [alignLeft, setAlignLeft] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const handler = (e: PointerEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", handler);
    return () => document.removeEventListener("pointerdown", handler);
  }, [open]);

  if (options.length === 0) return null;

  return (
    <div ref={ref} className={`relative inline-block ${className}`}>
      <button
        type="button"
        onClick={() => {
          if (!open && ref.current) {
            setAlignLeft(ref.current.getBoundingClientRect().right < 230);
          }
          setOpen((v) => !v);
        }}
        className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-action/40 bg-action/10 px-3 text-xs font-extrabold text-action hover:bg-action/20 transition-colors active:scale-95 cursor-pointer"
        title="Generate a downstream document from this record"
      >
        <span>⚡</span>
        <span>{label}</span>
        <svg className="size-3 opacity-80" viewBox="0 0 12 12" fill="currentColor">
          <path d="M2 4l4 4 4-4" stroke="currentColor" strokeWidth="1.5" fill="none" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>

      {open && (
        <div
          className={[
            "absolute top-full mt-1 z-50 min-w-[210px] max-w-[calc(100vw-2rem)] rounded-xl border border-line bg-card shadow-xl overflow-hidden animate-in fade-in zoom-in-95",
            alignLeft ? "left-0" : "right-0",
          ].join(" ")}
        >
          <div className="px-3.5 py-2 border-b border-line/60 bg-background/50">
            <p className="text-[10px] font-bold uppercase tracking-wider text-muted">
              Generate from document
            </p>
          </div>
          {options.map((opt, idx) => (
            <button
              key={opt.id}
              type="button"
              disabled={opt.disabled}
              onClick={() => {
                setOpen(false);
                opt.onClick();
              }}
              className={[
                "flex w-full items-start gap-2.5 px-3.5 py-2.5 text-left transition-colors cursor-pointer",
                idx > 0 ? "border-t border-line/50" : "",
                opt.disabled
                  ? "opacity-40 cursor-not-allowed"
                  : "hover:bg-action/10 text-ink",
              ].join(" ")}
            >
              {opt.icon && <span className="text-sm leading-tight mt-0.5">{opt.icon}</span>}
              <div className="min-w-0">
                <p className="text-xs font-bold text-ink">{opt.label}</p>
                {opt.description && (
                  <p className="text-[10px] text-muted leading-snug">{opt.description}</p>
                )}
              </div>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

/**
 * Frictionless PrintButton that seamlessly integrates across all TouchDesk documents.
 * Directly triggers native print / PDF save with optimal styling applied — zero intrusive modals.
 */
export function PrintButton({
  variant = "gold",
  className = "",
  label = "Print / PDF",
  onClick,
}: {
  variant?: "gold" | "primary" | "ghost" | "danger";
  className?: string;
  label?: string;
  onClick?: () => void;
}) {
  return (
    <Button
      variant={variant}
      onClick={() => {
        if (onClick) {
          onClick();
        } else {
          triggerSavePdf();
        }
      }}
      className={`inline-flex items-center gap-1.5 ${className}`}
      title="Direct Print or Save clean PDF"
    >
      <Printer className="size-4" />
      <span>{label}</span>
    </Button>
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
            onClick={() => triggerSavePdf()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-line bg-background/60 px-3 py-2 text-xs font-semibold text-muted hover:border-gold/50 hover:text-ink transition-all active:scale-95"
            title="Direct Print or Save clean PDF"
          >
            <Printer className="size-3.5" />
            <span>Print</span>
          </button>
        )}
      </div>
    </div>
  );
}

export const DEFAULT_DOC_PRINT_OPTIONS: Required<DocumentPrintOptions> = {
  showTerms: true,
  showBankDetails: true,
  showAuthorityStamp: true,
  showCustomerStamp: true,
  showItemSpecs: true,
  showPreparedBy: true,
  showApprovedBy: true,
  preparedBy: "",
  approvedByName: "",
};

type PrintVisibilityKey = Exclude<keyof DocumentPrintOptions, "preparedBy" | "approvedByName">;

const PRINT_OPTION_LABELS: Array<{ key: PrintVisibilityKey; label: string }> = [
  { key: "showItemSpecs", label: "Item specs & dimensions" },
  { key: "showTerms", label: "Terms & Conditions" },
  { key: "showBankDetails", label: "Bank / M-Pesa details" },
  { key: "showAuthorityStamp", label: "Authority stamp (Touchline)" },
  { key: "showCustomerStamp", label: "Customer acceptance block" },
  { key: "showPreparedBy", label: "Show Prepared by" },
  { key: "showApprovedBy", label: "Show Approved by" },
];

/**
 * Unified Print & View Options Dropdown:
 * - Houses Summary / Detailed breakdown toggle (when supported)
 * - Houses real-time section visibility checkboxes (specs, terms, bank, stamps)
 * - Closes on outside click
 */
export function PrintOptionsDropdown({
  options,
  onChange,
  breakdownMode,
  onBreakdownChange,
  pricingMode,
  onPricingModeChange,
  onSignoffChange,
  signoffDisabled = false,
  fields = ["showItemSpecs", "showTerms", "showBankDetails", "showAuthorityStamp", "showCustomerStamp", "showPreparedBy", "showApprovedBy"],
}: {
  options: Required<DocumentPrintOptions>;
  onChange: (next: Required<DocumentPrintOptions>) => void;
  breakdownMode?: "summary" | "detailed";
  onBreakdownChange?: (mode: "summary" | "detailed") => void;
  pricingMode?: "with_prices" | "technical_no_prices";
  onPricingModeChange?: (mode: "with_prices" | "technical_no_prices") => void;
  onSignoffChange?: (field: "preparedBy" | "approvedByName", value: string) => void;
  signoffDisabled?: boolean;
  fields?: PrintVisibilityKey[];
}) {
  const [open, setOpen] = useState(false);
  const [alignLeft, setAlignLeft] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const handler = (e: PointerEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", handler);
    return () => document.removeEventListener("pointerdown", handler);
  }, [open]);

  const visibleItems = PRINT_OPTION_LABELS.filter((item) => fields.includes(item.key));
  const hiddenCount = visibleItems.filter((item) => !options[item.key]).length;
  const showSignoffInputs = fields.includes("showPreparedBy") || fields.includes("showApprovedBy");

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => {
          if (!open && ref.current) {
            setAlignLeft(ref.current.getBoundingClientRect().right < 270);
          }
          setOpen((v) => !v);
        }}
        aria-expanded={open}
        className={[
          "inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-all cursor-pointer",
          open || hiddenCount > 0
            ? "border-gold/60 bg-gold/10 text-ink"
            : "border-line/70 bg-background/60 text-muted hover:text-ink hover:border-line",
        ].join(" ")}
        title="View & Print Options"
      >
        <SlidersHorizontal className="size-3.5" />
        <span className="hidden sm:inline">Print options</span>
        {hiddenCount > 0 && (
          <span className="rounded-full bg-gold/25 px-1.5 py-0.2 text-[10px] font-bold text-ink tabular-nums">
            {visibleItems.length - hiddenCount}/{visibleItems.length}
          </span>
        )}
      </button>

      {open && (
        <div
          className={[
            "absolute top-full z-50 mt-1.5 w-72 max-w-[calc(100vw-2rem)] rounded-xl border border-line bg-card p-3 shadow-xl",
            alignLeft ? "left-0" : "right-0",
          ].join(" ")}
        >
          {showSignoffInputs && (
            <div className="mb-3 space-y-2 border-b border-line/60 pb-3">
              <p className="text-[10px] font-bold uppercase tracking-wider text-muted">
                Document sign-off
              </p>
              <p className="text-[10px] leading-relaxed text-muted">
                Printed names only; setting them does not approve the document.
              </p>
              {fields.includes("showPreparedBy") && (
                <label className="block text-xs font-medium text-ink">
                  Prepared by
                  <input
                    type="text"
                    value={options.preparedBy}
                    onChange={(e) => onChange({ ...options, preparedBy: e.target.value.slice(0, 120) })}
                    onBlur={(e) => onSignoffChange?.("preparedBy", e.currentTarget.value)}
                    disabled={signoffDisabled}
                    maxLength={120}
                    placeholder="Name"
                    className="mt-1 w-full rounded-lg border border-line bg-background px-2.5 py-1.5 text-xs text-ink outline-none focus:border-gold/60 disabled:opacity-60"
                  />
                </label>
              )}
              {fields.includes("showApprovedBy") && (
                <label className="block text-xs font-medium text-ink">
                  Approved by
                  <input
                    type="text"
                    value={options.approvedByName}
                    onChange={(e) => onChange({ ...options, approvedByName: e.target.value.slice(0, 120) })}
                    onBlur={(e) => onSignoffChange?.("approvedByName", e.currentTarget.value)}
                    disabled={signoffDisabled}
                    maxLength={120}
                    placeholder="Name"
                    className="mt-1 w-full rounded-lg border border-line bg-background px-2.5 py-1.5 text-xs text-ink outline-none focus:border-gold/60 disabled:opacity-60"
                  />
                </label>
              )}
            </div>
          )}
          {onPricingModeChange && (
            <div className="mb-3 border-b border-line/60 pb-3">
              <p className="mb-1.5 text-[10px] font-bold uppercase tracking-wider text-muted">
                Pricing Display
              </p>
              <div className="grid grid-cols-2 gap-1 rounded-lg border border-line bg-background p-0.5">
                <button
                  type="button"
                  onClick={() => { if (pricingMode === "technical_no_prices") onPricingModeChange("with_prices"); }}
                  className={[
                    "rounded-md px-2 py-1.5 text-xs font-bold transition-all flex items-center justify-center gap-1 cursor-pointer",
                    pricingMode !== "technical_no_prices"
                      ? "bg-[#c4962c] text-[#1c1914] shadow-xs"
                      : "text-muted hover:text-ink",
                  ].join(" ")}
                >
                  <span>💰</span>
                  <span>Commercial</span>
                </button>
                <button
                  type="button"
                  onClick={() => { if (pricingMode !== "technical_no_prices") onPricingModeChange("technical_no_prices"); }}
                  className={[
                    "rounded-md px-2 py-1.5 text-xs font-bold transition-all flex items-center justify-center gap-1 cursor-pointer",
                    pricingMode === "technical_no_prices"
                      ? "bg-[#c4962c] text-[#1c1914] shadow-xs"
                      : "text-muted hover:text-ink",
                  ].join(" ")}
                >
                  <span>🔧</span>
                  <span>Technical</span>
                </button>
              </div>
              <p className="mt-1 text-[10px] text-muted">
                {pricingMode === "technical_no_prices"
                  ? "Quantities only — prices hidden for workshop"
                  : "Showing unit rates & KSHS totals"}
              </p>
            </div>
          )}

          {onBreakdownChange && (
            <div className="mb-3 border-b border-line/60 pb-3">
              <p className="mb-1.5 text-[10px] font-bold uppercase tracking-wider text-muted">
                Line Breakdown View
              </p>
              <div className="grid grid-cols-2 gap-1 rounded-lg border border-line bg-background p-0.5">
                <button
                  type="button"
                  onClick={() => onBreakdownChange("summary")}
                  className={[
                    "rounded-md px-2 py-1.5 text-xs font-bold transition-all flex items-center justify-center gap-1 cursor-pointer",
                    (breakdownMode ?? "summary") === "summary"
                      ? "bg-[#c4962c] text-[#1c1914] shadow-xs"
                      : "text-muted hover:text-ink",
                  ].join(" ")}
                >
                  <span>📦</span>
                  <span>Summary</span>
                </button>
                <button
                  type="button"
                  onClick={() => onBreakdownChange("detailed")}
                  className={[
                    "rounded-md px-2 py-1.5 text-xs font-bold transition-all flex items-center justify-center gap-1 cursor-pointer",
                    breakdownMode === "detailed"
                      ? "bg-[#c4962c] text-[#1c1914] shadow-xs"
                      : "text-muted hover:text-ink",
                  ].join(" ")}
                >
                  <span>📑</span>
                  <span>Detailed</span>
                </button>
              </div>
              <p className="mt-1 text-[10px] text-muted">
                {breakdownMode === "detailed"
                  ? "Showing component & material breakdown"
                  : "Lump-sum view (client-facing)"}
              </p>
            </div>
          )}

          <div className="flex items-center justify-between mb-1.5">
            <p className="text-[10px] font-bold uppercase tracking-wider text-muted">
              Sections to print / export
            </p>
            {hiddenCount > 0 && (
              <button
                type="button"
                onClick={() => onChange({
                  ...DEFAULT_DOC_PRINT_OPTIONS,
                  preparedBy: options.preparedBy,
                  approvedByName: options.approvedByName,
                })}
                className="text-[10px] font-semibold text-gold-deep hover:underline cursor-pointer"
              >
                Reset
              </button>
            )}
          </div>

          <div className="space-y-0.5">
            {visibleItems.map(({ key, label }) => (
              <label
                key={key}
                className="flex cursor-pointer items-center gap-2 rounded-lg px-1.5 py-1 text-xs text-ink hover:bg-background/60 transition-colors"
              >
                <input
                  type="checkbox"
                  className="accent-[#c4962c] h-3.5 w-3.5 cursor-pointer"
                  checked={options[key]}
                  onChange={(e) =>
                    onChange({ ...options, [key]: e.target.checked })
                  }
                />
                <span>{label}</span>
              </label>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}


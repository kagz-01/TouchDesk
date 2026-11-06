import { useState } from "react";
import { Printer, Sliders, Maximize2, Check, RotateCcw } from "lucide-react";
import { BottomSheet, Button } from "./ui";

export type PaperSizeKey = "a4" | "a3" | "a5" | "a1" | "letter" | "legal" | "custom";
export type Orientation = "portrait" | "landscape";

export interface PrintSettings {
  paperSize: PaperSizeKey;
  customWidthMm: number;
  customHeightMm: number;
  orientation: Orientation;
  marginMm: number;
  scale: number;
  fitToOnePage: boolean;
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

const DEFAULT_PRINT_SETTINGS: PrintSettings = {
  paperSize: "a4",
  customWidthMm: 210,
  customHeightMm: 297,
  orientation: "portrait",
  marginMm: 10,
  scale: 96,
  fitToOnePage: true,
};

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
    ? Math.min(settings.scale, 95) / 100
    : settings.scale / 100;

  styleEl.textContent = `
    @page {
      size: ${pageDimensions};
      margin: 0 !important;
    }
    @media print {
      html, body {
        margin: 0 !important;
        padding: 0 !important;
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
        transform: scale(${scaleFactor});
        transform-origin: top center;
      }
      ${
        settings.fitToOnePage
          ? `
        .document-sheet {
          page-break-after: avoid !important;
          break-after: avoid !important;
        }
        .document-sheet section,
        .document-sheet table,
        .document-sheet .grid {
          margin-top: 0.75rem !important;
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
    }
  `;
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
                    ? "border-action bg-action text-white dark:text-ink"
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


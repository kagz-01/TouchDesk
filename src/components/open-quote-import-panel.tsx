import { useMemo, useState } from "react";
import { Link } from "@tanstack/react-router";
import { Download, FileSpreadsheet, X } from "lucide-react";
import { serializeCsv } from "@/lib/csv-export";
import {
  MAX_OPEN_QUOTES_PER_IMPORT,
  MAX_OPEN_QUOTE_IMPORT_LINES,
  parseOpenQuoteCsv,
  type ReviewedOpenQuoteImportRow,
} from "@/lib/touchline/open-quote-import";
import { importOpenQuotes, previewOpenQuoteImport } from "@/lib/touchline/api";
import type { Company } from "@/lib/touchline/types";
import { Button, Money, Panel, Pill, Spinner } from "./ui";

type Props = {
  company?: Company;
  onClose: () => void;
  onImported: () => void;
};

const TEMPLATE_HEADERS = [
  "Source quote ref",
  "Client name",
  "Division",
  "Project title",
  "Source status",
  "Line description",
  "Quantity",
  "Unit",
  "Unit price",
  "VAT mode",
  "VAT category",
  "Setup fee",
  "Source total",
];

const STATUS_TONE = {
  ready: "gold",
  duplicate: "danger",
  invalid: "danger",
} as const;

export function OpenQuoteImportPanel({ company, onClose, onImported }: Props) {
  const [fileName, setFileName] = useState("");
  const [preview, setPreview] = useState<ReviewedOpenQuoteImportRow[] | null>(null);
  const [error, setError] = useState("");
  const [loadingPreview, setLoadingPreview] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [saving, setSaving] = useState(false);
  const [result, setResult] = useState<Awaited<ReturnType<typeof importOpenQuotes>> | null>(null);

  const counts = useMemo(
    () => ({
      ready: preview?.filter((row) => row.status === "ready").length ?? 0,
      duplicate: preview?.filter((row) => row.status === "duplicate").length ?? 0,
      invalid: preview?.filter((row) => row.status === "invalid").length ?? 0,
    }),
    [preview],
  );

  const loadPreview = async (file: File) => {
    setError("");
    setPreview(null);
    setResult(null);
    setConfirming(false);
    setFileName(file.name);
    if (!file.name.toLowerCase().endsWith(".csv")) {
      setError("Choose a .csv file.");
      return;
    }
    if (file.size > 2_000_000) {
      setError("The CSV is too large. Keep the file under 2 MB.");
      return;
    }

    setLoadingPreview(true);
    try {
      const candidates = parseOpenQuoteCsv(await file.text(), company);
      setPreview(await previewOpenQuoteImport({ data: candidates }));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not read the CSV file.");
    } finally {
      setLoadingPreview(false);
    }
  };

  const downloadTemplate = () => {
    const csv = serializeCsv(TEMPLATE_HEADERS, []);
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = "touchdesk-open-quotation-import-template.csv";
    document.body.append(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 0);
  };

  const runImport = async () => {
    if (!preview || counts.ready === 0) return;
    setSaving(true);
    setError("");
    try {
      const response = await importOpenQuotes({
        data: preview
          .filter((row) => row.status === "ready")
          .map(({ rowNumber, rowNumbers, values, issues }) => ({
            rowNumber,
            rowNumbers,
            values,
            issues,
          })),
      });
      setResult(response);
      setConfirming(false);
      onImported();
    } catch {
      onImported();
      setError(
        "The import result could not be confirmed. Some drafts may already exist; refresh Quotations and review them before retrying.",
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <Panel
      title="Import open quotations for review"
      action={
        <Button
          variant="ghost"
          className="min-h-9 px-2"
          aria-label="Close quotation import"
          onClick={onClose}
        >
          <X className="size-4" />
        </Button>
      }
    >
      <div className="grid gap-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="max-w-3xl text-sm text-muted">
            <p>
              Import up to {MAX_OPEN_QUOTE_IMPORT_LINES} quotation lines across{" "}
              {MAX_OPEN_QUOTES_PER_IMPORT} source quotations. Lines are grouped by source reference
              and client; each client must already exist exactly once in this company.
            </p>
            <p className="mt-1">
              Every imported quotation is created as a new TouchDesk draft. Source status is kept
              in its internal notes only; nothing is marked sent, approved, or accepted, and no
              jobs are opened.
            </p>
            <p className="mt-1">
              Imported lines preserve description, quantity, unit, unit price, VAT mode/category,
              and setup fee. Source total is optional for reconciliation. Prices are treated as per
              listed unit; dimensional specifications, discounts, original terms/validity, jobs,
              deliveries, invoices, payments, attachments, and source-system history are not
              migrated. Review totals, tax, terms, validity, and client links before sending or
              opening any work.
            </p>
            <p className="mt-1">
              Prices are interpreted in the active company's currency (
              {company?.currencyCode ?? "company currency"}). Division values should match{" "}
              {company?.divisionBrandingLabel ?? "Branding"} or{" "}
              {company?.divisionSignageLabel ?? "Signage"}.
            </p>
          </div>
          <Button variant="ghost" className="min-h-9 px-3" onClick={downloadTemplate}>
            <Download className="size-4" /> CSV template
          </Button>
        </div>

        <label className="grid gap-2 text-sm font-medium text-ink">
          Select a CSV file
          <input
            type="file"
            accept=".csv,text/csv"
            disabled={loadingPreview || saving}
            className="block min-h-12 w-full rounded-xl border border-line bg-paper px-3 py-2 text-sm text-muted file:mr-3 file:rounded-lg file:border-0 file:bg-action/10 file:px-3 file:py-1.5 file:font-semibold file:text-action"
            onChange={(event) => {
              const file = event.currentTarget.files?.[0];
              event.currentTarget.value = "";
              if (file) void loadPreview(file);
            }}
          />
        </label>

        {fileName && <p className="text-xs text-muted">Selected: {fileName}</p>}
        {loadingPreview && (
          <span className="inline-flex items-center gap-2 text-sm text-muted" role="status">
            <Spinner className="size-4" /> Matching clients and checking source references…
          </span>
        )}
        {error && (
          <p role="alert" className="text-sm text-danger">
            {error}
          </p>
        )}

        {preview && (
          <div className="grid gap-3">
            <div className="flex flex-wrap gap-2 text-sm">
              <Pill tone="gold">{counts.ready} ready as drafts</Pill>
              <Pill tone="danger">{counts.duplicate} duplicates</Pill>
              <Pill tone="danger">{counts.invalid} invalid</Pill>
            </div>
            <div className="grid gap-2">
              {preview.slice(0, 10).map((row) => (
                <div
                  key={`${row.rowNumber}-${row.values.sourceReference}-${row.values.clientName}`}
                  className="flex flex-wrap items-start justify-between gap-2 rounded-xl border border-line bg-paper px-3 py-2.5"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-ink">
                      Rows {row.rowNumbers.join(", ")}: {row.values.sourceReference || "No source ref"}
                      {" · "}{row.values.clientName || "No client"}
                    </p>
                    <p className="mt-0.5 text-xs text-muted">
                      {row.issues.join(" ") ||
                        row.duplicateReason ||
                        `${row.values.projectTitle} · ${row.values.lines.length} lines · source status: ${row.values.sourceStatus}`}
                    </p>
                    {row.values.sourceTotalCents !== undefined && (
                      <p className="mt-0.5 text-xs text-muted">
                        Source total:{" "}
                        <Money
                          cents={row.values.sourceTotalCents}
                          currencyCode={company?.currencyCode}
                          currencySymbol={company?.currencySymbol}
                        />
                      </p>
                    )}
                  </div>
                  <Pill tone={STATUS_TONE[row.status]}>{row.status}</Pill>
                </div>
              ))}
            </div>
            {preview.length > 10 && (
              <p className="text-xs text-muted">
                Showing the first 10 of {preview.length} source quotations.
              </p>
            )}
          </div>
        )}

        {preview && counts.ready > 0 && !result && !confirming && (
          <div>
            <Button
              variant="gold"
              disabled={saving || loadingPreview}
              onClick={() => setConfirming(true)}
            >
              <FileSpreadsheet className="size-4" /> Review import of {counts.ready} drafts
            </Button>
          </div>
        )}

        {confirming && !result && (
          <div className="grid gap-3 rounded-xl border border-action/30 bg-action/5 p-3">
            <p className="text-sm text-ink">
              This creates {counts.ready} new quotations as drafts in the active company.
              Existing records are not updated. No jobs or production work will be opened.
            </p>
            <div className="flex flex-wrap gap-2">
              <Button variant="gold" disabled={saving} onClick={() => void runImport()}>
                {saving ? (
                  <>
                    <Spinner className="size-4" /> Creating drafts…
                  </>
                ) : (
                  `Confirm draft import (${counts.ready})`
                )}
              </Button>
              <Button variant="ghost" disabled={saving} onClick={() => setConfirming(false)}>
                Cancel
              </Button>
            </div>
          </div>
        )}

        {result && (
          <div className="grid gap-2" role="status">
            <p className="text-sm font-semibold text-ink">
              Created {result.importedCount} {result.importedCount === 1 ? "draft" : "drafts"}.
            </p>
            <div className="grid gap-1">
              {result.results
                .filter((row) => row.status !== "imported")
                .map((row) => (
                  <p key={`${row.rowNumber}-${row.status}`} className="text-xs text-muted">
                    Rows {row.rowNumbers.join(", ")}: {row.status} — {row.message}
                  </p>
                ))}
              {result.results
                .filter((row) => row.status === "imported" && row.quoteId)
                .map((row) => {
                  if (!row.quoteId) return null;
                  return (
                    <div key={`${row.rowNumber}-created`} className="text-xs text-muted">
                      <p>
                        Rows {row.rowNumbers.join(", ")}: created{" "}
                        <Link
                          to="/quotes/$quoteId"
                          params={{ quoteId: row.quoteId }}
                          className="font-semibold text-action underline"
                        >
                          draft {row.quoteNumber}
                        </Link>
                      </p>
                      {row.sourceTotalCents !== undefined &&
                        row.importedTotalCents !== undefined && (
                          <p>
                            Source total:{" "}
                            <Money
                              cents={row.sourceTotalCents}
                              currencyCode={company?.currencyCode}
                              currencySymbol={company?.currencySymbol}
                            />
                            {" · "}Imported draft total:{" "}
                            <Money
                              cents={row.importedTotalCents}
                              currencyCode={company?.currencyCode}
                              currencySymbol={company?.currencySymbol}
                            />
                          </p>
                        )}
                    </div>
                  );
                })}
            </div>
            {result.results.some(
              (row) => row.status === "failed" || row.status === "not_attempted",
            ) && (
              <p className="text-xs font-medium text-danger">
                Review Quotations before retrying this batch.
              </p>
            )}
          </div>
        )}
      </div>
    </Panel>
  );
}

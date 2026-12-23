import { useMemo, useState } from "react";
import { Download, FileSpreadsheet, X } from "lucide-react";
import { serializeCsv } from "@/lib/csv-export";
import {
  MAX_CATALOG_IMPORT_ROWS,
  parseCatalogCsv,
  reviewCatalogImport,
  type ReviewedCatalogImportRow,
} from "@/lib/touchline/catalog-import";
import { divisionDisplayName } from "@/lib/touchline/division-labels";
import { importCatalogItems, listCatalog } from "@/lib/touchline/api";
import type { Company } from "@/lib/touchline/types";
import { Button, Money, Panel, Pill, Spinner } from "./ui";

type Props = {
  company?: Company;
  canEditCosts: boolean;
  onClose: () => void;
  onImported: () => void;
};

const TEMPLATE_HEADERS = [
  "Division",
  "Item name",
  "Description",
  "Category",
  "Pricing type",
  "Unit",
  "Default price",
  "Default cost",
  "VAT category",
  "Setup fee",
  "Active",
  "BOM",
];

const STATUS_TONE = {
  ready: "gold",
  duplicate: "danger",
  invalid: "danger",
} as const;

export function CatalogImportPanel({ company, canEditCosts, onClose, onImported }: Props) {
  const [fileName, setFileName] = useState("");
  const [preview, setPreview] = useState<ReviewedCatalogImportRow[] | null>(null);
  const [error, setError] = useState("");
  const [loadingPreview, setLoadingPreview] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [saving, setSaving] = useState(false);
  const [result, setResult] = useState<Awaited<ReturnType<typeof importCatalogItems>> | null>(null);

  const counts = useMemo(
    () => ({
      ready: preview?.filter((row) => row.status === "ready").length ?? 0,
      duplicate: preview?.filter((row) => row.status === "duplicate").length ?? 0,
      invalid: preview?.filter((row) => row.status === "invalid").length ?? 0,
    }),
    [preview],
  );
  const containsCostData =
    preview?.some(
      (row) =>
        row.status === "ready" &&
        (row.values.defaultCostCents > 0 || row.values.breakdownItems.length > 0),
    ) ?? false;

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
      setError(
        `The CSV is too large. Keep it under 2 MB and import at most ${MAX_CATALOG_IMPORT_ROWS} items.`,
      );
      return;
    }

    setLoadingPreview(true);
    try {
      const candidates = parseCatalogCsv(await file.text(), company);
      const existing = await listCatalog();
      setPreview(
        reviewCatalogImport(
          candidates,
          existing.map((item) => ({ division: item.division, name: item.name })),
        ),
      );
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
    link.download = "touchdesk-catalog-import-template.csv";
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
      const response = await importCatalogItems({
        data: preview
          .filter((row) => row.status === "ready")
          .map(({ rowNumber, values }) => ({ rowNumber, values })),
      });
      setResult(response);
      setConfirming(false);
      onImported();
    } catch {
      onImported();
      setError(
        "The import result could not be confirmed. Some items may already exist; refresh the Catalog and review it before retrying.",
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <Panel
      title="Import catalog items from CSV"
      action={
        <Button
          variant="ghost"
          className="min-h-9 px-2"
          aria-label="Close catalog import"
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
              Import up to {MAX_CATALOG_IMPORT_ROWS} new items. Existing items with the same name
              and division are skipped; this import never updates existing records.
            </p>
            <p className="mt-1">
              Division values should use {divisionDisplayName("branding", company)} or{" "}
              {divisionDisplayName("signage", company)}. Default price is required; VAT defaults to
              standard, setup fee to zero, and Active to true.
            </p>
            <p className="mt-1">
              Default cost is optional. BOM is an optional JSON array, for example{" "}
              <code>{'[{"name":"Vinyl","qty":2,"unit":"m","unitPrice":3.5}]'}</code>; components
              include their unit cost. Price breaks, photos, and linked work are not imported. Rows
              are saved one at a time; if a save fails, review the Catalog before retrying.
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
            <Spinner className="size-4" /> Checking catalog item names…
          </span>
        )}
        {error && (
          <p role="alert" className="text-sm text-danger">
            {error}
          </p>
        )}

        {containsCostData && !canEditCosts && (
          <p role="alert" className="text-sm text-danger">
            This file contains internal cost or BOM data. Use an account with cost-edit permission
            to import these rows.
          </p>
        )}

        {preview && (
          <div className="grid gap-3">
            <div className="flex flex-wrap gap-2 text-sm">
              <Pill tone="gold">{counts.ready} ready to add</Pill>
              <Pill tone="danger">{counts.duplicate} duplicates</Pill>
              <Pill tone="danger">{counts.invalid} invalid</Pill>
            </div>
            <div className="grid gap-2">
              {preview.slice(0, 10).map((row) => (
                <div
                  key={row.rowNumber}
                  className="flex flex-wrap items-start justify-between gap-2 rounded-xl border border-line bg-paper px-3 py-2.5"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-ink">
                      Row {row.rowNumber}: {row.values.name || "Unnamed item"}
                    </p>
                    <p className="mt-0.5 text-xs text-muted">
                      {row.issues.join(" ") ||
                        row.duplicateReason ||
                        `${divisionDisplayName(row.values.division, company)} · ${row.values.pricingType} · ${row.values.unit} · `}
                      {!row.issues.length && row.status === "ready" && (
                        <Money
                          cents={row.values.defaultPriceCents}
                          currencyCode={company?.currencyCode}
                          currencySymbol={company?.currencySymbol}
                        />
                      )}
                    </p>
                  </div>
                  <Pill tone={STATUS_TONE[row.status]}>{row.status}</Pill>
                </div>
              ))}
            </div>
            {preview.length > 10 && (
              <p className="text-xs text-muted">Showing the first 10 of {preview.length} rows.</p>
            )}
          </div>
        )}

        {preview && counts.ready > 0 && !result && !confirming && (
          <div>
            <Button
              variant="gold"
              disabled={saving || loadingPreview || (containsCostData && !canEditCosts)}
              onClick={() => setConfirming(true)}
            >
              <FileSpreadsheet className="size-4" /> Review import of {counts.ready} new items
            </Button>
          </div>
        )}

        {confirming && !result && (
          <div className="grid gap-3 rounded-xl border border-action/30 bg-action/5 p-3">
            <p className="text-sm text-ink">
              This will create {counts.ready} new catalog items in the active company. Existing
              records will not be changed. Duplicate and invalid rows will be skipped.
            </p>
            <div className="flex flex-wrap gap-2">
              <Button variant="gold" disabled={saving} onClick={() => void runImport()}>
                {saving ? (
                  <>
                    <Spinner className="size-4" /> Importing items…
                  </>
                ) : (
                  `Confirm import (${counts.ready})`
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
              Created {result.importedCount} {result.importedCount === 1 ? "item" : "items"}.
            </p>
            <p className="text-xs text-muted">
              Preview skipped {counts.duplicate} duplicates and {counts.invalid} invalid rows.
            </p>
            <div className="grid gap-1">
              {result.results
                .filter((row) => row.status !== "imported")
                .map((row) => (
                  <p key={`${row.rowNumber}-${row.status}`} className="text-xs text-muted">
                    Row {row.rowNumber}: {row.status} — {row.message}
                  </p>
                ))}
            </div>
            {result.results.some(
              (row) => row.status === "failed" || row.status === "not_attempted",
            ) && (
              <p className="text-xs font-medium text-danger">Review the Catalog before retrying.</p>
            )}
          </div>
        )}
      </div>
    </Panel>
  );
}

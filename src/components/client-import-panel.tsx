import { useMemo, useRef, useState } from "react";
import { Download, FileSpreadsheet, X } from "lucide-react";
import { Button, Panel, Pill, Spinner } from "./ui";
import { serializeCsv } from "@/lib/csv-export";
import { importClients, listClients } from "@/lib/touchline/api";
import {
  MAX_CLIENT_IMPORT_ROWS,
  parseClientCsv,
  reviewClientImport,
  type ReviewedClientImportRow,
} from "@/lib/touchline/client-import";

type Props = {
  onClose: () => void;
  onImported: () => void;
};

const TEMPLATE_HEADERS = [
  "Client name",
  "Trading name",
  "KRA PIN",
  "Client type",
  "Physical address",
  "Postal address",
  "Town",
  "Industry",
  "Notes",
  "Payment terms days",
  "Contact name",
  "Phone",
  "Email",
];

const STATUS_TONE = {
  ready: "gold",
  duplicate: "danger",
  invalid: "danger",
} as const;

export function ClientImportPanel({ onClose, onImported }: Props) {
  const fileInput = useRef<HTMLInputElement>(null);
  const [fileName, setFileName] = useState("");
  const [preview, setPreview] = useState<ReviewedClientImportRow[] | null>(null);
  const [error, setError] = useState("");
  const [loadingPreview, setLoadingPreview] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [saving, setSaving] = useState(false);
  const [result, setResult] = useState<Awaited<ReturnType<typeof importClients>> | null>(null);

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
      setError("The CSV is too large. Keep the file under 2 MB and import at most 500 clients.");
      return;
    }

    setLoadingPreview(true);
    try {
      const candidates = parseClientCsv(await file.text());
      const existing = await listClients({ data: "" });
      setPreview(
        reviewClientImport(
          candidates,
          existing.map((client) => ({ name: client.name, kraPin: client.kraPin })),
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
    link.download = "touchdesk-client-import-template.csv";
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
      const response = await importClients({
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
        "The import result could not be confirmed. Some rows may already exist; refresh the Clients register and review it before retrying.",
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <Panel
      title="Import clients from CSV"
      action={
        <Button
          variant="ghost"
          className="min-h-9 px-2"
          aria-label="Close client import"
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
              Import up to {MAX_CLIENT_IMPORT_ROWS} new clients from a CSV. Existing clients that
              match by name or KRA PIN are skipped; this import never updates existing records.
            </p>
            <p className="mt-1">
              Rows are saved one at a time. If a save fails, earlier rows may already exist; review
              the Clients register before retrying.
            </p>
            <p className="mt-1">
              Supported fields: client and trading names, KRA PIN, type, addresses, town, industry,
              notes, payment terms, and one primary contact. Credit limits, withholding-tax
              settings, logos, and linked work are not imported.
            </p>
          </div>
          <Button variant="ghost" className="min-h-9 px-3" onClick={downloadTemplate}>
            <Download className="size-4" /> CSV template
          </Button>
        </div>

        <label className="grid gap-2 text-sm font-medium text-ink">
          Select a CSV file
          <input
            ref={fileInput}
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
            <Spinner className="size-4" /> Checking client names and KRA PINs…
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
                      Row {row.rowNumber}: {row.values.name || "Unnamed client"}
                    </p>
                    <p className="mt-0.5 text-xs text-muted">
                      {row.issues.join(" ") ||
                        row.duplicateReason ||
                        "Will be created as a new client."}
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
              disabled={saving || loadingPreview}
              onClick={() => setConfirming(true)}
            >
              <FileSpreadsheet className="size-4" /> Review import of {counts.ready} new clients
            </Button>
          </div>
        )}

        {confirming && !result && (
          <div className="grid gap-3 rounded-xl border border-action/30 bg-action/5 p-3">
            <p className="text-sm text-ink">
              This will create {counts.ready} new client records in the active company. Existing
              client records will not be changed. Duplicate and invalid rows will be skipped.
            </p>
            <div className="flex flex-wrap gap-2">
              <Button variant="gold" disabled={saving} onClick={() => void runImport()}>
                {saving ? (
                  <>
                    <Spinner className="size-4" /> Importing clients…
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
              Created {result.importedCount} {result.importedCount === 1 ? "client" : "clients"}.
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
              <p className="text-xs font-medium text-danger">
                Review the Clients register before retrying this file.
              </p>
            )}
          </div>
        )}
      </div>
    </Panel>
  );
}

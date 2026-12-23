import { useMemo, useState } from "react";
import { Link } from "@tanstack/react-router";
import { Download, FileSpreadsheet, X } from "lucide-react";
import { serializeCsv } from "@/lib/csv-export";
import {
  MAX_OPEN_JOBS_PER_IMPORT,
  parseOpenJobCsv,
  type ReviewedOpenJobImportRow,
} from "@/lib/touchline/open-job-import";
import { importOpenJobs, previewOpenJobImport } from "@/lib/touchline/api";
import { Button, Panel, Pill, Spinner } from "./ui";

type Props = {
  onClose: () => void;
  onImported: () => void;
};

const TEMPLATE_HEADERS = [
  "Source job ref",
  "Source quote ref",
  "Client name",
  "Job title",
  "Source stage",
  "LPO",
  "Deadline",
  "Priority",
  "Assignee",
  "Notes",
];

const STATUS_TONE = {
  ready: "gold",
  duplicate: "danger",
  invalid: "danger",
} as const;

export function OpenJobImportPanel({ onClose, onImported }: Props) {
  const [fileName, setFileName] = useState("");
  const [preview, setPreview] = useState<ReviewedOpenJobImportRow[] | null>(null);
  const [error, setError] = useState("");
  const [loadingPreview, setLoadingPreview] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [saving, setSaving] = useState(false);
  const [result, setResult] = useState<Awaited<ReturnType<typeof importOpenJobs>> | null>(null);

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
      setError("The CSV is too large. Keep it under 2 MB and import at most 100 jobs.");
      return;
    }

    setLoadingPreview(true);
    try {
      const candidates = parseOpenJobCsv(await file.text());
      setPreview(await previewOpenJobImport({ data: candidates }));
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
    link.download = "touchdesk-open-job-import-template.csv";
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
      const response = await importOpenJobs({
        data: preview
          .filter((row) => row.status === "ready")
          .map(({ rowNumber, values, issues }) => ({ rowNumber, values, issues })),
      });
      setResult(response);
      setConfirming(false);
      onImported();
    } catch {
      onImported();
      setError(
        "The import result could not be confirmed. Some jobs may already exist; refresh Jobs and Quotations before retrying.",
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <Panel
      title="Import open jobs for review"
      action={
        <Button
          variant="ghost"
          className="min-h-9 px-2"
          aria-label="Close job import"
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
              Import up to {MAX_OPEN_JOBS_PER_IMPORT} jobs, each linked to one existing client and
              source quotation. A quotation can be used by only one imported job in this workflow;
              all its included, unallocated line quantities are reserved for that job.
            </p>
            <p className="mt-1">
              Imported jobs always start <strong>On Hold</strong>. Source stage and assignee are
              saved as notes for reconciliation only; the importing team member becomes the
              TouchDesk assignee. No job cards, deliveries, invoices, payments, files, readiness
              decisions, or artwork approvals are imported.
            </p>
            <p className="mt-1">
              The matching quotation must already exist in TouchDesk with the same client and
              source quote reference. Verify allocations and job details before moving any imported
              job out of On Hold.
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
            <Spinner className="size-4" /> Matching clients, quotations, and job references…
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
              <Pill tone="gold">{counts.ready} ready On Hold</Pill>
              <Pill tone="danger">{counts.duplicate} duplicates</Pill>
              <Pill tone="danger">{counts.invalid} invalid</Pill>
            </div>
            <div className="grid gap-2">
              {preview.slice(0, 10).map((row) => (
                <div
                  key={`${row.rowNumber}-${row.values.sourceJobRef}`}
                  className="flex flex-wrap items-start justify-between gap-2 rounded-xl border border-line bg-paper px-3 py-2.5"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-ink">
                      Row {row.rowNumber}: {row.values.sourceJobRef || "No source ref"} ·{" "}
                      {row.values.title || "Untitled job"}
                    </p>
                    <p className="mt-0.5 text-xs text-muted">
                      {row.issues.join(" ") ||
                        row.duplicateReason ||
                        `${row.values.clientName} · ${row.matchedQuote?.number} · ${row.matchedQuote?.lineCount} quote lines · source stage: ${row.values.sourceStage}`}
                    </p>
                  </div>
                  <Pill tone={STATUS_TONE[row.status]}>{row.status}</Pill>
                </div>
              ))}
            </div>
            {preview.length > 10 && (
              <p className="text-xs text-muted">Showing the first 10 of {preview.length} jobs.</p>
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
              <FileSpreadsheet className="size-4" /> Review import of {counts.ready} jobs
            </Button>
          </div>
        )}

        {confirming && !result && (
          <div className="grid gap-3 rounded-xl border border-action/30 bg-action/5 p-3">
            <p className="text-sm text-ink">
              This creates {counts.ready} new jobs in the active company, all set to On Hold and
              linked to their matched quotations. No job will enter active production.
            </p>
            <div className="flex flex-wrap gap-2">
              <Button variant="gold" disabled={saving} onClick={() => void runImport()}>
                {saving ? (
                  <>
                    <Spinner className="size-4" /> Creating jobs…
                  </>
                ) : (
                  `Confirm On Hold import (${counts.ready})`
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
              Created {result.importedCount} {result.importedCount === 1 ? "job" : "jobs"} On Hold.
            </p>
            <div className="grid gap-1">
              {result.results.map((row) => (
                <p key={`${row.rowNumber}-${row.status}`} className="text-xs text-muted">
                  Row {row.rowNumber}:{" "}
                  {row.status === "imported" && row.jobId ? (
                    <>
                      created{" "}
                      <Link
                        to="/jobs/$jobId"
                        params={{ jobId: row.jobId }}
                        className="font-semibold text-action underline"
                      >
                        {row.jobNumber}
                      </Link>{" "}
                      · {row.message}
                    </>
                  ) : (
                    `${row.status} — ${row.message}`
                  )}
                </p>
              ))}
            </div>
            {result.results.some(
              (row) => row.status === "failed" || row.status === "not_attempted",
            ) && (
              <p className="text-xs font-medium text-danger">
                Review Jobs and Quotations before retrying this batch.
              </p>
            )}
          </div>
        )}
      </div>
    </Panel>
  );
}

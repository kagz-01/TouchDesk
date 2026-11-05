import { useCallback, useEffect, useState } from "react";
import { Camera, Download, Paperclip } from "lucide-react";
import { toast } from "sonner";
import { getFile, listFiles, uploadFile } from "@/lib/touchline/api";
import type { FileMeta } from "@/lib/touchline/types";
import { Panel, run } from "./ui";

/** Files attached to one record (job, invoice, delivery, client). */
export function AttachmentsPanel({ entity, entityId }: { entity: string; entityId: string }) {
  const [files, setFiles] = useState<FileMeta[]>([]);
  const [busy, setBusy] = useState(false);

  const refresh = useCallback(() => {
    listFiles({ data: { entity, entityId } })
      .then(setFiles)
      .catch(() => setFiles([]));
  }, [entity, entityId]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const pick = async (input: HTMLInputElement) => {
    const file = input.files?.[0];
    input.value = "";
    if (!file) return;
    if (file.size > 4 * 1024 * 1024) {
      toast.error("File is too large (max about 4 MB).");
      return;
    }
    setBusy(true);
    try {
      const dataUrl = await readFile(file);
      const base64 = dataUrl.slice(dataUrl.indexOf(",") + 1);
      await run("File attached", () =>
        uploadFile({ data: { entity, entityId, filename: file.name, mime: file.type || "application/octet-stream", dataBase64: base64 } }),
      );
      refresh();
    } catch {
      toast.error("Could not read that file.");
    } finally {
      setBusy(false);
    }
  };

  const download = (meta: FileMeta) =>
    run("", async () => {
      const file = await getFile({ data: meta.id });
      const url = `data:${file.mime};base64,${file.dataBase64}`;
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = file.filename || meta.filename || "attachment";
      anchor.click();
      return file;
    });

  return (
    <Panel title="Attachments">
      {files.length ? (
        <ul className="grid gap-2">
          {files.map((file) => (
            <li key={file.id} className="flex items-center justify-between gap-3 rounded-xl border border-line px-3 py-2 text-sm">
              <span className="min-w-0 truncate">{file.label || file.filename}</span>
              <button
                type="button"
                className="inline-flex shrink-0 items-center gap-1 text-sm font-semibold text-gold-deep hover:underline"
                onClick={() => void download(file)}
              >
                <Download className="size-4" /> Save
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="rounded-xl border border-dashed border-line px-4 py-6 text-center text-sm text-muted">
          No files yet. Attach artwork, LPOs or site photos.
        </p>
      )}
      <div className="mt-3 flex flex-wrap gap-2">
        <label className="inline-flex">
          <input
            type="file"
            accept="image/*"
            capture="environment"
            className="sr-only"
            disabled={busy}
            onChange={(e) => {
              const input = e.currentTarget;
              void pick(input);
            }}
          />
          <span className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-xl border border-line bg-card px-4 font-display text-sm font-semibold tracking-wide hover:opacity-90">
            <Camera className="size-4 text-action" /> {busy ? "Uploading…" : "Take Photo"}
          </span>
        </label>
        <label className="inline-flex">
          <input
            type="file"
            className="sr-only"
            disabled={busy}
            onChange={(e) => {
              const input = e.currentTarget;
              void pick(input);
            }}
          />
          <span className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-xl border border-line bg-card px-4 font-display text-sm font-semibold tracking-wide hover:opacity-90">
            <Paperclip className="size-4" /> Attach File
          </span>
        </label>
      </div>
    </Panel>
  );
}

function readFile(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result ?? ""));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}

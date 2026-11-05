import { useState } from "react";
import { Button, TextInput } from "./ui";

export function ConfirmDeleteDialog({
  isOpen,
  title,
  message,
  confirmWord,
  warningDetails,
  onConfirm,
  onCancel,
  loading = false,
}: {
  isOpen: boolean;
  title: string;
  message: string;
  confirmWord?: string;
  warningDetails?: string[];
  onConfirm: () => void | Promise<void>;
  onCancel: () => void;
  loading?: boolean;
}) {
  const [typedConfirm, setTypedConfirm] = useState("");

  if (!isOpen) return null;

  const requiresMatch = Boolean(confirmWord && confirmWord.trim());
  const canProceed = !requiresMatch || typedConfirm.trim().toUpperCase() === confirmWord?.trim().toUpperCase();

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-xs animate-in fade-in duration-150"
      onClick={loading ? undefined : onCancel}
    >
      <div
        className="w-full max-w-md rounded-2xl border border-red-500/30 bg-card p-6 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start gap-3 mb-4">
          <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-red-500/15 text-red-600 text-xl font-bold">
            ⚠️
          </div>
          <div>
            <h3 className="font-display text-lg font-black text-ink">{title}</h3>
            <p className="mt-1 text-xs text-muted leading-relaxed">{message}</p>
          </div>
        </div>

        {warningDetails && warningDetails.length > 0 && (
          <div className="mb-4 rounded-xl border border-line/80 bg-background/50 p-3 text-xs text-muted">
            <p className="font-semibold text-ink mb-1">Impact &amp; Dependencies:</p>
            <ul className="list-disc pl-4 space-y-1">
              {warningDetails.map((w, idx) => (
                <li key={idx}>{w}</li>
              ))}
            </ul>
          </div>
        )}

        {requiresMatch && (
          <div className="mb-4">
            <label className="block text-xs font-semibold text-muted mb-1">
              Type <strong className="text-red-600 font-mono select-all">{confirmWord}</strong> to confirm:
            </label>
            <TextInput
              value={typedConfirm}
              onChange={(e) => setTypedConfirm(e.target.value)}
              placeholder={confirmWord}
              className="border-red-500/40 focus:border-red-600 font-mono text-sm"
              autoFocus
            />
          </div>
        )}

        <div className="flex items-center justify-end gap-2 pt-3 border-t border-line/60">
          <Button variant="ghost" onClick={onCancel} disabled={loading}>
            Cancel
          </Button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={!canProceed || loading}
            className={[
              "rounded-xl px-4 py-2 text-xs font-bold transition-all shadow-xs",
              canProceed && !loading
                ? "bg-red-600 text-white hover:bg-red-700 cursor-pointer"
                : "bg-red-950/20 text-red-400 opacity-50 cursor-not-allowed",
            ].join(" ")}
          >
            {loading ? "Deleting…" : "Confirm Delete"}
          </button>
        </div>
      </div>
    </div>
  );
}

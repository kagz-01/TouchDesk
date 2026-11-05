import { useState } from "react";
import { Button, BottomSheet, TextInput } from "./ui";

/**
 * ConfirmDeleteDialog
 *
 * On mobile (< sm breakpoint) renders as a bottom sheet that slides up.
 * On desktop renders inside the BottomSheet which centres itself (sm:items-center).
 * Optionally requires the user to type a confirmation word before the delete
 * button activates — used for destructive actions with downstream dependencies.
 */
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

  const requiresMatch = Boolean(confirmWord && confirmWord.trim());
  const canProceed = !requiresMatch || typedConfirm.trim().toUpperCase() === confirmWord?.trim().toUpperCase();

  // Reset typed value when closed
  if (!isOpen && typedConfirm) setTypedConfirm("");

  return (
    <BottomSheet isOpen={isOpen} onClose={loading ? () => undefined : onCancel} title={title}>
      {/* Icon + message */}
      <div className="flex items-start gap-3 mb-4">
        <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-red-500/15 text-xl">
          ⚠️
        </div>
        <p className="text-sm text-muted leading-relaxed pt-1">{message}</p>
      </div>

      {/* Impact details */}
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

      {/* Confirmation input */}
      {requiresMatch && (
        <div className="mb-4">
          <label className="block text-xs font-semibold text-muted mb-1">
            Type <strong className="text-red-600 font-mono select-all">{confirmWord}</strong> to confirm:
          </label>
          <TextInput
            value={typedConfirm}
            onChange={(e) => setTypedConfirm(e.target.value)}
            placeholder={confirmWord}
            className="border-red-500/40 focus:border-red-600 font-mono"
            autoFocus
          />
        </div>
      )}

      {/* Actions */}
      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end pt-3 border-t border-line/60">
        <Button variant="ghost" onClick={onCancel} disabled={loading} className="w-full sm:w-auto">
          Cancel
        </Button>
        <button
          type="button"
          onClick={() => void onConfirm()}
          disabled={!canProceed || loading}
          className={[
            "w-full sm:w-auto rounded-xl px-5 py-3 text-sm font-bold transition-all shadow-xs",
            canProceed && !loading
              ? "bg-red-600 text-white hover:bg-red-700 active:scale-95 cursor-pointer"
              : "bg-red-950/20 text-red-400 opacity-50 cursor-not-allowed",
          ].join(" ")}
        >
          {loading ? "Deleting…" : "Confirm Delete"}
        </button>
      </div>
    </BottomSheet>
  );
}

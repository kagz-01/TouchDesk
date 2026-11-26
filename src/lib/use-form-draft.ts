import { useEffect, useState } from "react";

/**
 * useFormDraft
 * Manages form state and reset helpers. New forms always start in a clean
 * empty state without silently pre-populating stale localStorage drafts.
 */
export function useFormDraft<T extends Record<string, unknown>>(
  key: string,
  initialState: T,
  _options?: {
    debounceMs?: number;
    onRestore?: (restored: T) => void;
  }
) {
  const [state, setState] = useState<T>(initialState);
  const [hasDraft, setHasDraft] = useState(false);

  // Purge any legacy localStorage draft on mount so new forms always start empty
  useEffect(() => {
    try {
      localStorage.removeItem(`tl-draft-${key}`);
      setHasDraft(false);
    } catch {
      // Ignore
    }
  }, [key]);

  const clearDraft = () => {
    try {
      localStorage.removeItem(`tl-draft-${key}`);
      setHasDraft(false);
    } catch {
      // Ignore
    }
  };

  const updateField = <K extends keyof T>(field: K, value: T[K]) => {
    setState((prev) => ({ ...prev, [field]: value }));
  };

  const resetForm = () => {
    clearDraft();
    setState(initialState);
  };

  return {
    state,
    setState,
    updateField,
    clearDraft,
    resetForm,
    hasDraft,
  };
}


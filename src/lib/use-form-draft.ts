import { useEffect, useState } from "react";

/**
 * useFormDraft
 * Synchronizes form state to localStorage with debounced saving.
 * Automatically restores previous inputs when returning after an interruption.
 */
export function useFormDraft<T extends Record<string, unknown>>(
  key: string,
  initialState: T,
  options?: {
    debounceMs?: number;
    onRestore?: (restored: T) => void;
  }
) {
  const debounceMs = options?.debounceMs ?? 600;
  const [state, setState] = useState<T>(() => {
    if (typeof window === "undefined") return initialState;
    try {
      const stored = localStorage.getItem(`tl-draft-${key}`);
      if (stored) {
        return { ...initialState, ...JSON.parse(stored) };
      }
    } catch {
      // Ignore parse failure
    }
    return initialState;
  });

  const [hasDraft, setHasDraft] = useState(false);

  // Check if draft was loaded on mount
  useEffect(() => {
    try {
      const stored = localStorage.getItem(`tl-draft-${key}`);
      if (stored) {
        setHasDraft(true);
      }
    } catch {
      // Ignore
    }
  }, [key]);

  // Debounce write to localStorage
  useEffect(() => {
    const timer = setTimeout(() => {
      try {
        // Only save if there is non-default data
        const isModified = Object.entries(state).some(([k, v]) => {
          return v !== initialState[k as keyof T] && v !== "" && v !== null && v !== undefined;
        });

        if (isModified) {
          localStorage.setItem(`tl-draft-${key}`, JSON.stringify(state));
          setHasDraft(true);
        }
      } catch {
        // Quota full
      }
    }, debounceMs);

    return () => clearTimeout(timer);
  }, [key, state, initialState, debounceMs]);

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


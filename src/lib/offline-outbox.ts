/**
 * Offline Sync Queue (Outbox Pattern)
 * Records offline actions when connection drops, and replays them
 * automatically once connection returns.
 */

type PendingAction = {
  id: string;
  name: string;
  timestamp: number;
  payload: Record<string, unknown>;
  actionType: "saveDeliverySignature" | "recordExpense" | "generic";
};

const QUEUE_KEY = "tl-offline-outbox";

export function getPendingQueue(): PendingAction[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(QUEUE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

export function queueAction(action: Omit<PendingAction, "id" | "timestamp">): void {
  if (typeof window === "undefined") return;
  try {
    const queue = getPendingQueue();
    const entry: PendingAction = {
      ...action,
      id: crypto.randomUUID(),
      timestamp: Date.now(),
    };
    queue.push(entry);
    localStorage.setItem(QUEUE_KEY, JSON.stringify(queue));
    window.dispatchEvent(new CustomEvent("tl-outbox-updated"));
  } catch {
    // Quota reached
  }
}

export function clearQueueItem(id: string): void {
  if (typeof window === "undefined") return;
  try {
    const queue = getPendingQueue().filter((item) => item.id !== id);
    localStorage.setItem(QUEUE_KEY, JSON.stringify(queue));
    window.dispatchEvent(new CustomEvent("tl-outbox-updated"));
  } catch {
    // Ignore
  }
}


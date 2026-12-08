/**
 * Offline Sync Queue (Outbox Pattern)
 * Records offline actions when connection drops, and replays them
 * for supported actions once connection returns.
 */

export type PendingAction = {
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

export async function flushOutbox(): Promise<{ synced: number; failed: number }> {
  if (typeof window === "undefined" || !navigator.onLine) {
    return { synced: 0, failed: 0 };
  }
  const queue = getPendingQueue();
  if (queue.length === 0) return { synced: 0, failed: 0 };

  let synced = 0;
  let failed = 0;

  for (const item of queue) {
    try {
      if (item.actionType === "saveDeliverySignature") {
        const { signDelivery, publicSignDelivery } = await import("./touchline/api");
        if (item.payload.shareToken) {
          await publicSignDelivery({ data: item.payload as any });
        } else {
          await signDelivery({ data: item.payload as any });
        }
        clearQueueItem(item.id);
        synced++;
      } else if (item.actionType === "recordExpense") {
        const { addExpense } = await import("./touchline/api");
        await addExpense({ data: item.payload as any });
        clearQueueItem(item.id);
        synced++;
      }
    } catch (err) {
      console.warn("[Outbox] failed to replay item", item.id, err);
      failed++;
    }
  }

  return { synced, failed };
}

import type { AlarmCategory } from "./types.ts";

export const PUSH_EVENT_TYPES = [
  "delivery_accepted",
  "payment_recorded",
  "payment_verified",
  "goods_received",
  "job_completed",
  "quote_accepted",
] as const;

export type PushEventType = (typeof PUSH_EVENT_TYPES)[number];

export type PushEvent = {
  id: string;
  type: PushEventType;
  targetPath: string;
};

export function canReceiveBackgroundPush(role: unknown): boolean {
  return role === "boss" || role === "admin";
}

export function validatePushEndpoint(endpoint: unknown): string {
  if (typeof endpoint !== "string") throw new Error("Push endpoint is required.");
  const value = endpoint.trim();
  if (value.length > 2048) throw new Error("Push endpoint is too long.");
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    throw new Error("Push endpoint is not a valid URL.");
  }
  const allowedProvider =
    url.hostname === "fcm.googleapis.com" ||
    url.hostname === "push.services.mozilla.com" ||
    url.hostname.endsWith(".push.services.mozilla.com") ||
    url.hostname === "web.push.apple.com" ||
    url.hostname.endsWith(".notify.windows.com");
  if (
    url.protocol !== "https:" ||
    url.username ||
    url.password ||
    (url.port && url.port !== "443") ||
    !allowedProvider
  ) {
    throw new Error("Push endpoint must use HTTPS and a supported browser push provider.");
  }
  return url.toString();
}

const EVENT_DETAILS: Record<PushEventType, { category: AlarmCategory; title: string }> = {
  delivery_accepted: { category: "delivery", title: "Delivery note accepted" },
  payment_recorded: { category: "invoice", title: "Payment received" },
  payment_verified: { category: "invoice", title: "Payment verified" },
  goods_received: { category: "purchase", title: "Goods received" },
  job_completed: { category: "job", title: "Job completed" },
  quote_accepted: { category: "quote", title: "Quotation accepted" },
};

export function pushCategoryForEvent(type: PushEventType): AlarmCategory {
  return EVENT_DETAILS[type].category;
}

export function buildPushPayload(event: PushEvent) {
  if (!event.targetPath.startsWith("/") || event.targetPath.startsWith("//")) {
    throw new Error("Push notification links must be same-origin paths.");
  }
  return {
    title: EVENT_DETAILS[event.type].title,
    body: "A company activity needs your attention. Tap to review it in TouchDesk.",
    url: event.targetPath,
    tag: `touchdesk-${event.id}`,
  };
}

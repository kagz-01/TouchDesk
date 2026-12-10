import type { AlarmCategory, AlarmItem } from "./types";

export type NotificationPreferences = {
  enabled: boolean;
  categories: AlarmCategory[];
};

export type NotificationScope = {
  email: string;
  companyId: string;
};

const CATEGORIES: AlarmCategory[] = [
  "invoice",
  "job",
  "quote",
  "compliance",
  "delivery",
  "job_card",
  "purchase",
];

const DEFAULT_PREFERENCES: NotificationPreferences = {
  enabled: false,
  categories: CATEGORIES,
};

function preferencesKey(scope: NotificationScope) {
  return `touchdesk:notifications:preferences:${encodeURIComponent(scope.email.toLowerCase())}:${encodeURIComponent(scope.companyId)}`;
}

function snapshotKey(scope: NotificationScope) {
  return `touchdesk:notifications:alarms:${encodeURIComponent(scope.email.toLowerCase())}:${encodeURIComponent(scope.companyId)}`;
}

export function readNotificationPreferences(scope: NotificationScope): NotificationPreferences {
  const stored = localStorage.getItem(preferencesKey(scope));
  if (!stored) return { ...DEFAULT_PREFERENCES, categories: [...CATEGORIES] };

  const parsed: unknown = JSON.parse(stored);
  if (
    typeof parsed !== "object" ||
    parsed === null ||
    !("enabled" in parsed) ||
    typeof parsed.enabled !== "boolean" ||
    !("categories" in parsed) ||
    !Array.isArray(parsed.categories)
  ) {
    throw new Error("Saved notification settings are invalid. Update them in Settings.");
  }
  return {
    enabled: parsed.enabled,
    categories: parsed.categories.filter(
      (category): category is AlarmCategory =>
        typeof category === "string" && CATEGORIES.includes(category as AlarmCategory),
    ),
  };
}

export function saveNotificationPreferences(
  scope: NotificationScope,
  preferences: NotificationPreferences,
): void {
  localStorage.setItem(preferencesKey(scope), JSON.stringify(preferences));
}

export function newAlarmNotifications(
  scope: NotificationScope,
  alarms: AlarmItem[],
): AlarmItem[] {
  const key = snapshotKey(scope);
  const previous = localStorage.getItem(key);
  const currentIds = alarms.map((alarm) => alarm.id);

  // The first observation is a baseline, so enabling notifications never floods
  // a device with alerts that were already present.
  const previousIds: string[] = previous ? JSON.parse(previous) as string[] : currentIds;
  localStorage.setItem(key, JSON.stringify(currentIds));

  const preferences = readNotificationPreferences(scope);
  if (!preferences.enabled) return [];

  const seen = new Set(previousIds);
  return alarms.filter(
    (alarm) =>
      !seen.has(alarm.id) &&
      alarm.severity !== "info" &&
      preferences.categories.includes(alarm.category),
  );
}

export async function showTouchDeskNotification(
  title: string,
  body: string,
  data: { url: string },
): Promise<void> {
  if (!("Notification" in window) || Notification.permission !== "granted") {
    throw new Error("Notifications are not enabled for this browser.");
  }

  const safeUrl = new URL(data.url, window.location.origin);
  if (safeUrl.origin !== window.location.origin) {
    throw new Error("Notification links must stay within TouchDesk.");
  }

  const options: NotificationOptions = {
    body,
    icon: "/__app/icon-192.png",
    badge: "/__app/icon-192.png",
    data: { url: `${safeUrl.pathname}${safeUrl.search}${safeUrl.hash}` },
    tag: `touchdesk-${crypto.randomUUID()}`,
  };

  if ("serviceWorker" in navigator) {
    const registration = await navigator.serviceWorker.ready;
    await registration.showNotification(title, options);
    return;
  }

  new Notification(title, options);
}

export async function notifyNewAlarms(
  scope: NotificationScope,
  alarms: AlarmItem[],
): Promise<void> {
  const freshAlarms = newAlarmNotifications(scope, alarms);
  for (const alarm of freshAlarms) {
    const titleByCategory: Record<AlarmCategory, string> = {
      invoice: "Finance alert",
      job: "Job alert",
      quote: "Quotation alert",
      compliance: "Compliance alert",
      delivery: "Delivery alert",
      job_card: "Job card alert",
      purchase: "Purchase alert",
    };
    await showTouchDeskNotification(
      titleByCategory[alarm.category],
      "A new item needs attention. Open TouchDesk to review it.",
      { url: alarm.href },
    );
  }
}

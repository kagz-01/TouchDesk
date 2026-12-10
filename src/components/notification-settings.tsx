import { useEffect, useMemo, useState } from "react";
import { Bell, CheckCircle2 } from "lucide-react";
import {
  getPushBackgroundEligibility,
  getPushSubscriptionStatus,
  getPushVapidPublicKey,
  removePushSubscription,
  savePushSubscription,
  sendPushTestNotification,
  updatePushPreferences,
} from "@/lib/touchline/api";
import {
  readNotificationPreferences,
  saveNotificationPreferences,
  showTouchDeskNotification,
  type NotificationPreferences,
  type NotificationScope,
} from "@/lib/touchline/browser-notifications";
import type { AlarmCategory } from "@/lib/touchline/types";
import { Button, Panel } from "./ui";

const CATEGORIES: { id: AlarmCategory; label: string; description: string }[] = [
  { id: "invoice", label: "Invoices & payments", description: "Payments recorded or verified, and invoice follow-ups" },
  { id: "job", label: "Jobs", description: "Jobs marked complete and due-date alerts" },
  { id: "quote", label: "Quotations", description: "Accepted quotations and follow-ups" },
  { id: "delivery", label: "Deliveries", description: "Delivery notes accepted or signed" },
  { id: "purchase", label: "Goods received", description: "Purchase orders marked as received" },
  { id: "job_card", label: "Job cards", description: "Job-card actions and approvals" },
  { id: "compliance", label: "Compliance", description: "Expiring or missing compliance records" },
];

type Props = { scope: NotificationScope };

function vapidApplicationKey(value: string): Uint8Array<ArrayBuffer> {
  const base64 = value.replace(/-/g, "+").replace(/_/g, "/");
  const padded = base64.padEnd(Math.ceil(base64.length / 4) * 4, "=");
  const bytes = Uint8Array.from(window.atob(padded), (char) => char.charCodeAt(0));
  return bytes as Uint8Array<ArrayBuffer>;
}

function browserSupportsPush(): boolean {
  return (
    "Notification" in window &&
    "serviceWorker" in navigator &&
    "PushManager" in window &&
    window.isSecureContext
  );
}

export function NotificationSettings({ scope }: Props) {
  const stableScope = useMemo(
    () => ({ email: scope.email, companyId: scope.companyId }),
    [scope.companyId, scope.email],
  );
  const [preferences, setPreferences] = useState<NotificationPreferences | null>(null);
  const [permission, setPermission] = useState<NotificationPermission | "unsupported">("unsupported");
  const [pushSubscription, setPushSubscription] = useState<PushSubscription | null>(null);
  const [subscriptionRegistered, setSubscriptionRegistered] = useState(false);
  const [pushConfigured, setPushConfigured] = useState<boolean | null>(null);
  const [pushEligible, setPushEligible] = useState(false);
  const [subscriptionChecked, setSubscriptionChecked] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setPreferences(null);
    setPushSubscription(null);
    setSubscriptionRegistered(false);
    setPushConfigured(null);
    setPushEligible(false);
    setSubscriptionChecked(false);
    setError("");

    const load = async () => {
      try {
        setPreferences(readNotificationPreferences(stableScope));
        setPermission("Notification" in window ? Notification.permission : "unsupported");
        const publicKey = await getPushVapidPublicKey();
        if (cancelled) return;
        setPushConfigured(Boolean(publicKey));
        const eligible = await getPushBackgroundEligibility();
        if (cancelled) return;
        setPushEligible(eligible);
        if (browserSupportsPush()) {
          const registration = await navigator.serviceWorker.ready;
          const subscription = await registration.pushManager.getSubscription();
          if (!cancelled) setPushSubscription(subscription);
          if (subscription && publicKey) {
            try {
              const status = await getPushSubscriptionStatus({ data: subscription.endpoint });
              if (!cancelled) setSubscriptionRegistered(status.enabled);
            } catch (reason) {
              if (!cancelled) {
                setError(
                  reason instanceof Error
                    ? reason.message
                    : "Could not check this device's background notification status.",
                );
              }
            }
          }
        }
      } catch (reason) {
        if (!cancelled) {
          setError(reason instanceof Error ? reason.message : "Could not load notification settings.");
          setPushConfigured(false);
        }
      } finally {
        if (!cancelled) setSubscriptionChecked(true);
      }
    };

    void load();
    return () => {
      cancelled = true;
    };
  }, [stableScope]);

  const save = (next: NotificationPreferences): boolean => {
    try {
      saveNotificationPreferences(stableScope, next);
      setPreferences(next);
      setError("");
      return true;
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not save notification settings.");
      return false;
    }
  };

  const enable = async () => {
    if (!("Notification" in window)) {
      setError("This browser does not support desktop or phone notifications.");
      return;
    }
    if (!window.isSecureContext) {
      setError("Notifications require a secure connection. Open TouchDesk using its secure company link.");
      return;
    }
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const result = await Notification.requestPermission();
      setPermission(result);
      if (result !== "granted") {
        setMessage(
          result === "denied"
            ? "Notifications are blocked in this browser. Change the site permission in your browser settings, then try again."
            : "No permission was granted. You can enable notifications whenever you are ready.",
        );
        return;
      }

      const currentPreferences = preferences ?? {
        enabled: false,
        categories: CATEGORIES.map(({ id }) => id),
      };
      if (pushConfigured && pushEligible && browserSupportsPush()) {
        const nextPreferences = { ...currentPreferences, enabled: true };
        if (!save(nextPreferences)) return;
        const publicKey = await getPushVapidPublicKey();
        if (!publicKey) throw new Error("Background push is not configured on the TouchDesk server.");
        const registration = await navigator.serviceWorker.ready;
        const subscription =
          (await registration.pushManager.getSubscription()) ??
          (await registration.pushManager.subscribe({
            userVisibleOnly: true,
            applicationServerKey: vapidApplicationKey(publicKey),
          }));
        const serialized = subscription.toJSON();
        if (!serialized.endpoint || !serialized.keys?.auth || !serialized.keys.p256dh) {
          throw new Error("This browser returned an incomplete push subscription.");
        }
        await savePushSubscription({
          data: {
            endpoint: serialized.endpoint,
            keys: { auth: serialized.keys.auth, p256dh: serialized.keys.p256dh },
            categories: currentPreferences.categories,
          },
        });
        setPushSubscription(subscription);
        setSubscriptionRegistered(true);
        setMessage("Background notifications are on for this device.");
      } else {
        if (!save({ ...currentPreferences, enabled: true })) return;
        setMessage(
          !pushConfigured
            ? "Notifications are on while TouchDesk is open. Background push is not configured for this workspace yet."
            : !pushEligible
              ? "Notifications are on while TouchDesk is open. Background event alerts are available to Boss/Admin accounts only."
              : "Notifications are on while TouchDesk is open. This browser does not support background push.",
        );
      }
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not enable notifications.");
    } finally {
      setBusy(false);
    }
  };

  const sendTest = async () => {
    setBusy(true);
    setError("");
    setMessage("");
    try {
      if (pushSubscription && subscriptionRegistered) {
        await sendPushTestNotification({ data: pushSubscription.endpoint });
      } else {
        await showTouchDeskNotification(
          "TouchDesk test notification",
          "Notifications are working on this device.",
          { url: "/settings" },
        );
      }
      setMessage("Test notification sent.");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not send a test notification.");
    } finally {
      setBusy(false);
    }
  };

  const changeCategories = async (categories: AlarmCategory[]) => {
    if (!preferences) return;
    const previous = preferences;
    const next = { ...preferences, categories };
    if (!save(next)) return;
    if (!pushSubscription || !subscriptionRegistered || !next.enabled) return;

    setBusy(true);
    try {
      await updatePushPreferences({
        data: {
          endpoint: pushSubscription.endpoint,
          categories,
          enabled: next.enabled,
        },
      });
      setSubscriptionRegistered(true);
    } catch (reason) {
      save(previous);
      setError(reason instanceof Error ? reason.message : "Could not update push notification preferences.");
    } finally {
      setBusy(false);
    }
  };

  const turnOff = async () => {
    if (!preferences) return;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      if (pushSubscription) {
        await removePushSubscription({ data: pushSubscription.endpoint });
      }
      setSubscriptionRegistered(false);
      if (save({ ...preferences, enabled: false })) {
        setMessage("Notifications are off for this account and company on this device.");
      }
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not turn off notifications.");
    } finally {
      setBusy(false);
    }
  };

  if (!preferences) {
    return (
      <Panel title="Notifications">
        {error ? <p role="alert" className="text-sm text-danger">{error}</p> : <p className="text-sm text-muted">Loading notification settings…</p>}
      </Panel>
    );
  }

  const supported = permission !== "unsupported";
  const enabled = preferences.enabled && permission === "granted";
  const backgroundEnabled = enabled && subscriptionRegistered;
  const canEnableBackground =
    pushConfigured === true && pushEligible && browserSupportsPush();
  const showEnableButton =
    !enabled || (canEnableBackground && (!pushSubscription || !subscriptionRegistered));

  return (
    <div className="grid gap-4">
      <Panel title="Notifications on this device">
        <div className="flex items-start gap-3">
          <div className="grid size-10 shrink-0 place-items-center rounded-xl bg-action/10 text-action">
            {enabled ? <CheckCircle2 className="size-5" /> : <Bell className="size-5" />}
          </div>
          <div className="min-w-0">
            <p className="font-semibold text-ink">
              {backgroundEnabled
                ? "Background notifications are on"
                : enabled
                  ? "Notifications are on while TouchDesk is open"
                  : "Notifications are off"}
            </p>
            <p className="mt-1 text-sm text-muted">
              {backgroundEnabled
                ? "Selected company events can notify this device while it is online, even if TouchDesk is closed."
                : "This device can show notifications while TouchDesk is open. Background delivery is not currently enabled."}{" "}
              Dashboard reminders still refresh while the app is open.
            </p>
            <p className="mt-2 text-xs text-muted">
              Browser permission:{" "}
              {permission === "unsupported"
                ? "Not supported"
                : permission === "granted"
                  ? "Allowed"
                  : permission === "denied"
                    ? "Blocked in browser settings"
                    : "Not requested"}
              {" · "}Preference applies to this signed-in account and company on this device.
            </p>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap gap-2">
          {showEnableButton ? (
            <Button onClick={() => void enable()} disabled={busy || !supported || !subscriptionChecked}>
              {busy
                ? "Enabling…"
                : enabled
                  ? "Turn on background push"
                  : "Enable notifications"}
            </Button>
          ) : (
            <>
              <Button onClick={() => void sendTest()} disabled={busy || !subscriptionChecked}>
                {busy ? "Sending…" : "Send a test notification"}
              </Button>
              <Button
                variant="danger"
                onClick={() => void turnOff()}
                disabled={busy}
              >
                Turn off
              </Button>
            </>
          )}
        </div>

        {!supported ? (
          <p className="mt-3 text-sm text-muted">
            This browser does not support notifications. Try a current browser; on iPhone or iPad, add TouchDesk to the Home Screen first.
          </p>
        ) : permission === "denied" ? (
          <p className="mt-3 text-sm text-muted">
            Your browser currently blocks notifications. Change the site permission in browser settings; TouchDesk cannot override that choice.
          </p>
        ) : null}
        {pushConfigured === false ? (
          <p className="mt-3 text-sm text-muted">
            Background push is not configured on the server yet. You can still receive alerts while TouchDesk is open.
          </p>
        ) : null}
        {pushConfigured && !browserSupportsPush() ? (
          <p className="mt-3 text-sm text-muted">
            This browser can show alerts while open but does not support background push. On iPhone or iPad, add TouchDesk to the Home Screen and use a supported iOS version.
          </p>
        ) : null}
        {pushConfigured && !pushEligible ? (
          <p className="mt-3 text-sm text-muted">
            Background event alerts are available to Boss/Admin accounts only. You can still receive notifications while TouchDesk is open.
          </p>
        ) : null}
        {message ? <p role="status" className="mt-3 text-sm text-emerald-700 dark:text-emerald-300">{message}</p> : null}
        {error ? <p role="alert" className="mt-3 text-sm text-danger">{error}</p> : null}
      </Panel>

      <Panel title="Choose the alerts you want">
        <p className="text-sm text-muted">
          Choose which categories can alert you. Changes save automatically. Notification text stays general so financial or client details are not shown on your lock screen.
        </p>
        <div className="mt-3 grid gap-2 sm:grid-cols-2">
          {CATEGORIES.map((category) => {
            const checked = preferences.categories.includes(category.id);
            return (
              <label
                key={category.id}
                className="flex cursor-pointer items-start gap-3 rounded-xl border border-line bg-background/50 p-3"
              >
                <input
                  type="checkbox"
                  className="mt-1 size-4 accent-action"
                  checked={checked}
                  disabled={busy}
                  onChange={() => {
                    const categories = checked
                      ? preferences.categories.filter((id) => id !== category.id)
                      : [...preferences.categories, category.id];
                    void changeCategories(categories);
                  }}
                  aria-label={category.label}
                />
                <span>
                  <span className="block text-sm font-semibold text-ink">{category.label}</span>
                  <span className="block text-xs text-muted">{category.description}</span>
                </span>
              </label>
            );
          })}
        </div>
      </Panel>
    </div>
  );
}

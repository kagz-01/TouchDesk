import { getSql, type Sql } from "@/lib/db";
import { sendNotification, setVapidDetails } from "web-push";
import {
  buildPushPayload,
  pushCategoryForEvent,
  type PushEvent,
  type PushEventType,
} from "./push-notifications.ts";

type Row = Record<string, unknown>;

function text(row: Row, key: string): string {
  return row[key] == null ? "" : String(row[key]);
}

function vapidConfig() {
  const publicKey = process.env.VAPID_PUBLIC_KEY?.trim() ?? "";
  const privateKey = process.env.VAPID_PRIVATE_KEY?.trim() ?? "";
  const subject = process.env.VAPID_SUBJECT?.trim() ?? "";
  if (!publicKey || !privateKey || !subject) return null;
  return { publicKey, privateKey, subject };
}

function configureWebPush() {
  const config = vapidConfig();
  if (!config) throw new Error("Web Push is not configured on the server.");
  setVapidDetails(config.subject, config.publicKey, config.privateKey);
}

export function getConfiguredVapidPublicKey(): string | null {
  const config = vapidConfig();
  const cronSecret = process.env.CRON_SECRET?.trim() ?? "";
  return config && cronSecret.length >= 32 ? config.publicKey : null;
}

export async function queuePushEvent(
  companyId: string,
  event: Omit<PushEvent, "id"> & { recordId: string },
): Promise<void> {
  if (!getConfiguredVapidPublicKey()) return;

  try {
    const sql = await getSql();
    const id = crypto.randomUUID();
    const inserted = await sql<Row>`
      insert into push_notification_outbox
        (id, company_id, event_type, record_id, target_path)
      values
        (${id}, ${companyId}, ${event.type}, ${event.recordId}, ${event.targetPath})
      on conflict (company_id, event_type, record_id) do nothing
      returning id
    `;
    if (inserted.length) await dispatchPushNotifications(id);
  } catch (error) {
    console.error(
      `Could not queue ${event.type} push notification:`,
      error instanceof Error ? error.message : "Push notification queue failed.",
    );
  }
}

function statusCode(error: unknown): number | null {
  if (typeof error !== "object" || error === null || !("statusCode" in error)) return null;
  const value = Number(error.statusCode);
  return Number.isInteger(value) ? value : null;
}

function categoriesForSubscription(row: Row): string[] {
  try {
    const parsed: unknown = JSON.parse(text(row, "categories_json"));
    return Array.isArray(parsed)
      ? parsed.filter((category): category is string => typeof category === "string")
      : [];
  } catch {
    return [];
  }
}

async function dispatchEvent(sql: Sql, eventId: string) {
  const claimed = await sql<Row>`
    update push_notification_outbox
    set attempts = attempts + 1, locked_until = now() + interval '1 minute'
    where id = ${eventId}
      and sent_at is null and failed_at is null
      and (locked_until is null or locked_until < now())
      and created_at > now() - interval '1 day'
      and attempts < 5
    returning *
  `;
  const eventRow = claimed[0];
  if (!eventRow) return { sent: 0, skipped: 1 };

  const event: PushEvent = {
    id: text(eventRow, "id"),
    type: text(eventRow, "event_type") as PushEventType,
    targetPath: text(eventRow, "target_path"),
  };
  const payload = JSON.stringify(buildPushPayload(event));
  const category = pushCategoryForEvent(event.type);
  const subscriptions = await sql<Row>`
    select subscription.*
    from push_subscriptions subscription
    join memberships membership
      on membership.company_id = subscription.company_id
      and membership.user_id = subscription.user_id
    where subscription.company_id = ${text(eventRow, "company_id")}
      and membership.role in ('boss', 'admin')
      and subscription.enabled = true
  `;
  const targets = subscriptions.filter((subscription) =>
    categoriesForSubscription(subscription).includes(category),
  );
  if (!targets.length) {
    await sql`update push_notification_outbox
      set sent_at = now(), locked_until = null, last_error = ''
      where id = ${event.id}`;
    return { sent: 0, skipped: 0 };
  }

  configureWebPush();
  const results = await Promise.allSettled(
    targets.map((subscription) =>
      sendNotification(
        {
          endpoint: text(subscription, "endpoint"),
          keys: {
            p256dh: text(subscription, "p256dh"),
            auth: text(subscription, "auth"),
          },
        },
        payload,
        { TTL: 60 * 60, urgency: "high" },
      ),
    ),
  );

  const failures: string[] = [];
  let sent = 0;
  for (const [index, result] of results.entries()) {
    const subscription = targets[index];
    if (result.status === "fulfilled") {
      sent += 1;
      continue;
    }

    if ([404, 410].includes(statusCode(result.reason) ?? 0)) {
      await sql`delete from push_subscriptions where id = ${text(subscription, "id")}`;
      continue;
    }
    failures.push(
      result.reason instanceof Error ? result.reason.message.slice(0, 300) : "Push delivery failed.",
    );
  }

  if (failures.length) {
    const attempts = Number(eventRow.attempts);
    await sql`update push_notification_outbox
      set locked_until = null,
          failed_at = case when ${attempts} >= 5 then now() else null end,
          last_error = ${failures.join("; ").slice(0, 1000)}
      where id = ${event.id}`;
    return { sent, failed: failures.length };
  }

  await sql`update push_notification_outbox
    set sent_at = now(), locked_until = null, last_error = ''
    where id = ${event.id}`;
  return { sent, failed: 0 };
}

export async function dispatchPushNotifications(onlyEventId?: string) {
  configureWebPush();
  const sql = await getSql();
  await sql`
    update push_notification_outbox
    set failed_at = now(), last_error = 'Expired before delivery.'
    where sent_at is null and failed_at is null
      and created_at <= now() - interval '1 day'
  `;
  const pending = onlyEventId
    ? await sql<Row>`select id from push_notification_outbox
        where id = ${onlyEventId} and sent_at is null and failed_at is null`
    : await sql<Row>`select id from push_notification_outbox
        where sent_at is null and failed_at is null
          and attempts < 5 and (locked_until is null or locked_until < now())
        order by created_at limit 50`;

  const results = [];
  for (const row of pending) results.push(await dispatchEvent(sql, text(row, "id")));
  return {
    queued: pending.length,
    sent: results.reduce((total, result) => total + (result.sent ?? 0), 0),
    failed: results.reduce((total, result) => total + (result.failed ?? 0), 0),
  };
}

export async function sendPushTest(
  sql: Sql,
  companyId: string,
  userId: string,
  endpoint: string,
): Promise<void> {
  const subscription = (
    await sql<Row>`select * from push_subscriptions
      where company_id = ${companyId} and user_id = ${userId}
        and endpoint = ${endpoint} and enabled = true`
  )[0];
  if (!subscription) throw new Error("This device is not subscribed to TouchDesk notifications.");

  configureWebPush();
  await sendNotification(
    {
      endpoint: text(subscription, "endpoint"),
      keys: {
        p256dh: text(subscription, "p256dh"),
        auth: text(subscription, "auth"),
      },
    },
    JSON.stringify({
      title: "TouchDesk test notification",
      body: "Notifications are working on this device.",
      url: "/settings",
      tag: `touchdesk-test-${crypto.randomUUID()}`,
    }),
    { TTL: 60 * 60, urgency: "normal" },
  );
}

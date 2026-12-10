import { getSql, type Sql } from "@/lib/db";
import { contextFor } from "./data.server.ts";
import { getConfiguredVapidPublicKey, sendPushTest } from "./push.server.ts";
import { canReceiveBackgroundPush, validatePushEndpoint } from "./push-notifications.ts";
import type { AlarmCategory } from "./types.ts";

type PushSubscriptionInput = {
  endpoint: string;
  keys: { p256dh: string; auth: string };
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

type Row = Record<string, unknown>;

function validateKey(value: unknown, label: string, maxLength: number): string {
  if (typeof value !== "string") throw new Error(`${label} is invalid.`);
  const key = value.trim();
  if (!/^[A-Za-z0-9_-]+$/.test(key) || key.length < 16 || key.length > maxLength) {
    throw new Error(`${label} is invalid.`);
  }
  return key;
}

function validateCategories(categories: unknown): AlarmCategory[] {
  if (!Array.isArray(categories)) throw new Error("Notification categories must be a list.");
  const selected: unknown[] = [...new Set(categories)];
  if (
    selected.some(
      (category) =>
        typeof category !== "string" || !CATEGORIES.includes(category as AlarmCategory),
    )
  ) {
    throw new Error("A notification category is not supported.");
  }
  return selected as AlarmCategory[];
}

export async function getPushVapidPublicKey(userId: string): Promise<string | null> {
  await contextFor(userId);
  return getConfiguredVapidPublicKey();
}

export async function getPushBackgroundEligibility(userId: string): Promise<boolean> {
  const context = await contextFor(userId);
  return canReceiveBackgroundPush(context.role);
}

export async function getPushSubscriptionStatus(
  userId: string,
  rawEndpoint: unknown,
): Promise<{ enabled: boolean }> {
  const context = await contextFor(userId);
  if (!canReceiveBackgroundPush(context.role)) return { enabled: false };
  const endpoint = validatePushEndpoint(rawEndpoint);
  const sql = await getSql();
  const row = (
    await sql<Row>`select enabled from push_subscriptions
      where company_id = ${context.companyId} and user_id = ${userId} and endpoint = ${endpoint}`
  )[0];
  return { enabled: row ? row.enabled === true : false };
}

export async function savePushSubscription(
  userId: string,
  input: PushSubscriptionInput & { categories: AlarmCategory[] },
): Promise<void> {
  if (typeof input !== "object" || input === null) {
    throw new Error("Push subscription details are required.");
  }
  if (!getConfiguredVapidPublicKey()) {
    throw new Error("Background notifications are not configured for this TouchDesk workspace yet.");
  }
  const context = await contextFor(userId);
  if (!canReceiveBackgroundPush(context.role)) {
    throw new Error("Background event notifications are available to Boss/Admin accounts only.");
  }
  const endpoint = validatePushEndpoint(input.endpoint);
  const p256dh = validateKey(input.keys?.p256dh ?? "", "Push encryption key", 256);
  const auth = validateKey(input.keys?.auth ?? "", "Push authentication key", 128);
  const categories = validateCategories(input.categories);
  const sql = await getSql();
  await sql`
    insert into push_subscriptions
      (id, company_id, user_id, endpoint, p256dh, auth, categories_json, enabled)
    values
      (${crypto.randomUUID()}, ${context.companyId}, ${userId}, ${endpoint},
        ${p256dh}, ${auth}, ${JSON.stringify(categories)}, true)
    on conflict (company_id, user_id, endpoint) do update set
      p256dh = excluded.p256dh,
      auth = excluded.auth,
      categories_json = excluded.categories_json,
      enabled = true,
      updated_at = now()
  `;
}

export async function updatePushPreferences(
  userId: string,
  input: { endpoint: string; categories: AlarmCategory[]; enabled: boolean },
): Promise<void> {
  if (typeof input !== "object" || input === null) {
    throw new Error("Notification preferences are required.");
  }
  if (typeof input.enabled !== "boolean") {
    throw new Error("Notification status must be enabled or disabled.");
  }
  const context = await contextFor(userId);
  if (!canReceiveBackgroundPush(context.role)) {
    throw new Error("Background event notifications are available to Boss/Admin accounts only.");
  }
  const endpoint = validatePushEndpoint(input.endpoint);
  const categories = validateCategories(input.categories);
  const sql = await getSql();
  const rows = await sql<Row>`
    update push_subscriptions set
      categories_json = ${JSON.stringify(categories)},
      enabled = ${input.enabled},
      updated_at = now()
    where company_id = ${context.companyId}
      and user_id = ${userId}
      and endpoint = ${endpoint}
    returning id
  `;
  if (!rows.length) throw new Error("This device is not connected to TouchDesk notifications.");
}

export async function removePushSubscription(userId: string, rawEndpoint: unknown): Promise<void> {
  const context = await contextFor(userId);
  const endpoint = validatePushEndpoint(rawEndpoint);
  const sql = await getSql();
  await sql`delete from push_subscriptions
    where company_id = ${context.companyId} and user_id = ${userId} and endpoint = ${endpoint}`;
}

export async function sendPushTestNotification(userId: string, rawEndpoint: unknown): Promise<void> {
  const context = await contextFor(userId);
  if (!canReceiveBackgroundPush(context.role)) {
    throw new Error("Background event notifications are available to Boss/Admin accounts only.");
  }
  const endpoint = validatePushEndpoint(rawEndpoint);
  const sql: Sql = await getSql();
  await sendPushTest(sql, context.companyId, userId, endpoint);
}

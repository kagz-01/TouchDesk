import type { Sql } from "@/lib/db";
import type { AlarmCategory } from "./types.ts";

type Row = Record<string, unknown>;

function categoriesForSubscription(row: Row): string[] {
  try {
    const parsed: unknown = JSON.parse(String(row.categories_json ?? ""));
    return Array.isArray(parsed)
      ? parsed.filter((category): category is string => typeof category === "string")
      : [];
  } catch {
    return [];
  }
}

export async function getPushRecipients(
  sql: Sql,
  companyId: string,
  category: AlarmCategory,
): Promise<Row[]> {
  const subscriptions = await sql<Row>`
    select subscription.*
    from push_subscriptions subscription
    join memberships membership
      on membership.company_id = subscription.company_id
      and membership.user_id = subscription.user_id
    where subscription.company_id = ${companyId}
      and membership.role in ('boss', 'admin')
      and subscription.enabled = true
  `;
  return subscriptions.filter((subscription) =>
    categoriesForSubscription(subscription).includes(category),
  );
}

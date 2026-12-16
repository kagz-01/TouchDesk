import type { Sql } from "@/lib/db";

type Row = Record<string, unknown>;

function text(row: Row, key: string): string {
  return row[key] == null ? "" : String(row[key]);
}

export async function transitionPurchaseToReceived(
  sql: Sql,
  companyId: string,
  purchaseId: string,
  onReceived: (companyId: string, purchaseId: string) => Promise<void>,
): Promise<boolean> {
  const row = (
    await sql<Row>`select id, status from purchases
      where id = ${purchaseId} and company_id = ${companyId}`
  )[0];
  if (!row) throw new Error("Purchase order not found.");
  if (text(row, "status") === "received") return false;
  if (text(row, "status") !== "issued") {
    throw new Error("Only an issued purchase order can be marked received.");
  }

  const updated = await sql<Row>`update purchases set status = 'received'
    where id = ${purchaseId} and company_id = ${companyId} and status = 'issued'
    returning id`;
  if (!updated.length) throw new Error("Purchase order status changed. Refresh and try again.");
    await onReceived(companyId, purchaseId);
  return true;
}

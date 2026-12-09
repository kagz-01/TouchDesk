import type { DocLine } from "./types.ts";
import type { VatMode } from "./calc.ts";

export type CustomerVisibleBreakdownItem = Pick<
  NonNullable<DocLine["breakdownItems"]>[number],
  "id" | "name" | "qty" | "unit"
>;

export function customerVisibleBreakdownItems(
  items: DocLine["breakdownItems"] | undefined,
): CustomerVisibleBreakdownItem[] {
  return (items ?? []).map(({ id, name, qty, unit }) => ({ id, name, qty, unit }));
}

export function quotationVatLabel(vatMode: VatMode, vatRateBps: number): string {
  if (vatMode === "exempt") return "";
  const rate = vatRateBps / 100;
  return vatMode === "inclusive"
    ? `Of which VAT (${rate}%):`
    : `VAT (${rate}%):`;
}

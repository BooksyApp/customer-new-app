import { money } from "@/lib/format";
import type { BasketSlotItem, PublicService, PublicStaff } from "./api";

/**
 * What one service costs with one master: the slot item's own price when the server sends it, else the master's own
 * price for the service (serviceTerms), else the list price. Mirrors apps/mobile linePrice.
 */
export function linePrice(
  staff: PublicStaff[],
  s: Pick<PublicService, "id" | "price">,
  staffId: string | null | undefined,
  item?: Pick<BasketSlotItem, "price"> | null
): number | null {
  if (item?.price != null) return item.price;
  const term = staffId ? staff.find((p) => p.id === staffId)?.serviceTerms?.find((t) => t.serviceId === s.id)?.price : undefined;
  return term != null ? term : s.price ?? null;
}

/** Currency sign: the manat for AZN (or no currency), else the ISO code. */
export const currencySign = (cur?: string | null) => (!cur || cur === "AZN" ? "₼" : cur);

/**
 * A price as the customer reads it (mirrors apps/mobile fmtPrice): FROM → `35 ₼-dan`; RANGE with a top → `30–50 ₼`;
 * FIXED → `35 ₼`. Totals that include a FROM / RANGE line pass the minimum and `fromTotal` (ends with "-dan").
 */
export function fmtPrice(n: number | null | undefined, cur?: string | null, priceType?: string | null, priceMax?: number | null, fromTotal = false): string {
  if (n == null) return "";
  const sym = currencySign(cur);
  const t = (priceType ?? "").toUpperCase();
  if (t === "RANGE" && priceMax != null && priceMax > n && !fromTotal) return `${money(Math.round(n), "az")}–${money(Math.round(priceMax), "az")} ${sym}`;
  const dan = fromTotal || t === "FROM" || t === "RANGE" ? "-dan" : "";
  return `${money(Math.round(n), "az")} ${sym}${dan}`;
}

/** "Pulsuz ləğv: görüşə N saat qalana qədər" when the salon has a free-cancel window; null otherwise. */
export const cancelWindowText = (hours?: number | null) =>
  hours != null && hours > 0 ? `Pulsuz ləğv: görüşə ${hours} saat qalana qədər` : null;

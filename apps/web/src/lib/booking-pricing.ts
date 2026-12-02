import { formatServicePrice, formatTotal } from "@booqi/shared/price";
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

export { currencySign } from "@booqi/shared/price";

/**
 * A price as the customer reads it (one wording for web and the app, see @booqi/shared/price): FIXED `35 ₼`, free `Pulsuz`,
 * FROM `35 ₼-dan`, RANGE `30–50 ₼`. `fromTotal` marks a total that includes a from-price (an open estimate); for a total over
 * several lines use `fmtTotal`.
 */
export function fmtPrice(n: number | null | undefined, cur?: string | null, priceType?: string | null, priceMax?: number | null, fromTotal = false, locale = "az"): string {
  return formatServicePrice({ price: n, priceType: fromTotal ? "FROM" : priceType, priceMax, currency: cur }, locale);
}

/** Total of price lines: exact when every line is, else an estimate (`80 ₼-dan`, or a range sum `80–120 ₼`). */
export function fmtTotal(items: { price: number | null | undefined; priceType?: string | null; priceMax?: number | null }[], cur?: string | null, locale = "az") {
  return formatTotal(items, locale, cur);
}

/** "Pulsuz ləğv: görüşə N saat qalana qədər" when the salon has a free-cancel window; null otherwise. */
export const cancelWindowText = (hours?: number | null) =>
  hours != null && hours > 0 ? `Pulsuz ləğv: görüşə ${hours} saat qalana qədər` : null;

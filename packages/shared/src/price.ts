/**
 * One place that words a service price or a basket / booking total, for both clients.
 *
 * Price model: `price` is the minimum; `priceType` is FIXED | FROM | RANGE (missing or unknown = FIXED);
 * `priceMax` is the top end of a RANGE. FIXED 0 is free. A raw minimum is never shown as if it were exact.
 */
export type PriceLocale = "az" | "en" | "ru";
export type PriceInput = {
  price: number | null | undefined;
  priceType?: string | null;
  priceMax?: number | null;
  currency?: string | null;
};
export type PriceKind = "FIXED" | "FROM" | "RANGE";

const WORDS = {
  az: { free: "Pulsuz", estimate: "təxmini" },
  en: { free: "Free", estimate: "approx." },
  ru: { free: "Бесплатно", estimate: "примерно" },
} as const;

const loc = (l?: string | null): PriceLocale => (l === "en" || l === "ru" ? l : "az");

/** The manat sign for AZN (or no currency), else the ISO code. */
export const currencySign = (cur?: string | null) => (!cur || cur === "AZN" || cur === "₼" ? "₼" : cur);

/** "təxmini" / "approx." / "примерно": the word for a total that is an estimate. */
export const estimateWord = (l?: string | null) => WORDS[loc(l)].estimate;

export const priceKind = (t?: string | null): PriceKind => {
  const u = (t ?? "").toUpperCase();
  return u === "FROM" || u === "RANGE" ? u : "FIXED";
};

/** A whole price reads `30`; a fractional one `30,5` (az, ru) or `30.5` (en). */
function num(n: number, l: PriceLocale): string {
  const r = Math.round(n * 100) / 100;
  const s = Number.isInteger(r) ? String(r) : r.toFixed(2).replace(/0$/, "");
  return l === "en" ? s : s.replace(".", ",");
}

const withFrom = (amount: string, l: PriceLocale) => (l === "az" ? `${amount}-dan` : l === "ru" ? `от ${amount}` : `from ${amount}`);

/** `30 ₼`, `Pulsuz`, `30 ₼-dan` / `from 30 ₼` / `от 30 ₼`, `30–50 ₼`. Empty string when there is no price. */
export function formatServicePrice(p: PriceInput, locale?: string | null): string {
  if (p.price == null || !Number.isFinite(p.price)) return "";
  const l = loc(locale);
  const sym = currencySign(p.currency);
  const kind = priceKind(p.priceType);
  const min = p.price;
  if (kind === "RANGE" && p.priceMax != null && p.priceMax > min) return `${num(min, l)}–${num(p.priceMax, l)} ${sym}`;
  // A RANGE without a usable top is just an open "from".
  if (kind !== "FIXED") return withFrom(`${num(min, l)} ${sym}`, l);
  if (min === 0) return WORDS[l].free;
  return `${num(min, l)} ${sym}`;
}

export type Total = { text: string; estimate: boolean; min: number; max: number; kind: PriceKind };

/**
 * A basket / booking total. All fixed: the plain sum. Any FROM: an open estimate `from 80 ₼`. Variable lines that are all
 * RANGE (with a top): a range sum `80–120 ₼`. `estimate` tells the caller to label it (see `estimateWord`).
 * Lines without a price are skipped; `currency` applies to the whole total.
 */
export function formatTotal(items: Omit<PriceInput, "currency">[], locale?: string | null, currency?: string | null): Total {
  const l = loc(locale);
  let min = 0; let max = 0; let open = false; let variable = false;
  for (const it of items) {
    if (it.price == null || !Number.isFinite(it.price)) continue;
    const kind = priceKind(it.priceType);
    min += it.price;
    if (kind === "FIXED") { max += it.price; continue; }
    variable = true;
    if (kind === "RANGE" && it.priceMax != null && it.priceMax > it.price) max += it.priceMax;
    else { open = true; max += it.price; }
  }
  const p = (priceType: string, priceMax?: number) => formatServicePrice({ price: min, priceType, priceMax, currency }, l);
  if (!variable) return { text: p("FIXED"), estimate: false, min, max, kind: "FIXED" };
  if (open || max <= min) return { text: p("FROM"), estimate: true, min, max, kind: "FROM" };
  return { text: p("RANGE", max), estimate: true, min, max, kind: "RANGE" };
}

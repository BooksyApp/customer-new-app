import { INTL_TAG, type Locale } from "@/i18n/config";

/**
 * Prices are shown in the salon's currency. Pass the salon's ISO code where the page has
 * one — the env value is only the fallback for lists that span salons. It used to be the
 * only source, so a salon set to anything else still read "PLN" here.
 */
export function currencySymbol(code?: string | null): string {
  return code || process.env.NEXT_PUBLIC_CURRENCY || "PLN";
}

/**
 * Building an Intl.NumberFormat costs far more than using one (locale data lookup), and a
 * home page formats a price on every card: on a mid-range phone that was ~100 ms of the
 * hydration task. One formatter per locale and shape, reused.
 */
const numberFormats = new Map<string, Intl.NumberFormat>();
function numberFormat(tag: string, minFraction: number, maxFraction: number): Intl.NumberFormat {
  const id = `${tag}|${minFraction}|${maxFraction}`;
  let f = numberFormats.get(id);
  if (!f) {
    f = new Intl.NumberFormat(tag, { minimumFractionDigits: minFraction, maximumFractionDigits: maxFraction });
    numberFormats.set(id, f);
  }
  return f;
}

export function money(value: number | null | undefined, locale = "en"): string {
  if (value == null || !Number.isFinite(value)) return "—";
  const n = Number(value);
  // A whole price under 1 000 is written the same in every locale we support (no grouping,
  // no decimals, Latin digits), so it skips Intl entirely: building the first az-Latn-AZ
  // formatter alone was ~90 ms (350 ms on a 4x-throttled phone) of the hydration task.
  if (Number.isInteger(n) && n >= 0 && n < 1000) return String(n);
  return numberFormat(INTL_TAG[locale as Locale] ?? INTL_TAG.en, Number.isInteger(n) ? 0 : 2, 2).format(n);
}

/**
 * Distance in the unit a person would say out loud: metres under a kilometre, one decimal
 * above it. "0.4 km" is a machine talking.
 */
/**
 * Rounded to the nearest ten metres: a browser's fix is not accurate to the metre, and
 * "937 m" claims a precision nobody has. Same wording as customer-app/utils/distance.ts,
 * so the two products say the same thing about the same salon.
 */
export function distanceLabel(km: number, locale = "en"): string {
  const metres = km * 1000;
  const tag = INTL_TAG[locale as Locale] ?? INTL_TAG.en;
  if (metres < 1000) return `${Math.round(metres / 10) * 10} m`;
  return `${numberFormat(tag, 1, 1).format(km)} km`;
}

export function haversineKm(
  a: { latitude: number; longitude: number },
  b: { latitude: number; longitude: number }
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(b.latitude - a.latitude);
  const dLng = toRad(b.longitude - a.longitude);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(a.latitude)) * Math.cos(toRad(b.latitude)) * Math.sin(dLng / 2) ** 2;
  return 6371 * 2 * Math.asin(Math.sqrt(h));
}

/** The app's stock cover, so the same salon looks the same in both places. */
export const FALLBACK_COVER =
  "https://images.unsplash.com/photo-1521590832167-7bcbfaa6381f?w=1000&q=80";

/**
 * A salon's cover, or the stock one.
 *
 * A URL the salon typed in can be anything: a relative path, an http link, or a broken
 * string. next/image rejects all three with a 400 that takes the whole server render
 * down with it, so only a well-formed https URL is passed through.
 */
export function coverOf(url: string | null | undefined): string {
  const value = url?.trim();
  if (!value) return FALLBACK_COVER;
  try {
    const parsed = new URL(value);
    // https anywhere; plain http only for the local API in development.
    return parsed.protocol === "https:" || parsed.hostname === "localhost" ? value : FALLBACK_COVER;
  } catch {
    return FALLBACK_COVER;
  }
}

/**
 * The salon's own photo, or null. Unlike coverOf this never substitutes the stock cover:
 * a card without a real picture shows the brand pattern instead of somebody else's chair.
 */
export function realCover(url: string | null | undefined): string | null {
  const value = url?.trim();
  if (!value) return null;
  try {
    const parsed = new URL(value);
    return parsed.protocol === "https:" || parsed.hostname === "localhost" ? value : null;
  } catch {
    return null;
  }
}

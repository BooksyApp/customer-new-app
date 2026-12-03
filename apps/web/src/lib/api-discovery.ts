import type { BusinessHoursItem, PublicReview, PublicSalon } from "@/lib/api";
import type { Id } from "@/lib/api";

/**
 * Helpers for the discovery screens (home, search, salon page). Kept out of api.ts so the
 * other areas editing that file never collide with these.
 */

/** "ul. Floriańska 5, Kraków, Polska" -> "Kraków". Street lines carry digits; the last part is the country. */
export function cityOf(address: string | null | undefined): string | null {
  if (!address) return null;
  const parts = address
    .split(",")
    .map((p) => p.replace(/\d{2}-?\d{3}/g, "").trim())
    .filter((p) => p.length > 2 && !/\d/.test(p));
  if (parts.length === 0) return null;
  return parts.length >= 2 ? parts[parts.length - 2] : parts[0];
}

/** The salon's own city, from the address. */
export function salonCity(salon: Pick<PublicSalon, "city">): string | null {
  // The server's city, from coordinates. Street lines are never parsed for one.
  return salon.city ?? null;
}

/** Bayesian average, C=10 and m the mean of the rated salons: one 5-star review must not beat 200 at 4.8. */
export function bayesian(salons: PublicSalon[], c = 10): (s: PublicSalon) => number {
  const rated = salons.filter((s) => s.ratingAverage != null && s.reviewCount > 0);
  const m = rated.length ? rated.reduce((n, s) => n + (s.ratingAverage ?? 0), 0) / rated.length : 0;
  return (s) => {
    if (s.ratingScore != null) return s.ratingScore;
    const n = s.reviewCount;
    if (!s.ratingAverage || n <= 0) return 0;
    return (c * m + s.ratingAverage * n) / (c + n);
  };
}

export function sortByTopRated(salons: PublicSalon[]): PublicSalon[] {
  const score = bayesian(salons);
  return [...salons].sort((a, b) => score(b) - score(a));
}

/** The currency most salons of a city use. */
export function currencyOfCity(salons: PublicSalon[], city: string | null): string | null {
  const pool = city ? salons.filter((s) => salonCity(s) === city) : salons;
  const counts = new Map<string, number>();
  for (const s of pool) if (s.currency) counts.set(s.currency, (counts.get(s.currency) ?? 0) + 1);
  return [...counts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;
}

const DAYS = ["SUNDAY", "MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY", "SATURDAY"];
const SHORT = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

/** One formatter per zone: constructing Intl formatters per salon card is the expensive part. */
const wallClockFormats = new Map<string, Intl.DateTimeFormat>();

/** Wall-clock parts in a time zone (or the server's, when none). */
function wallClock(now: Date, timeZone?: string | null): { day: number; minutes: number } {
  if (timeZone) {
    try {
      let f = wallClockFormats.get(timeZone);
      if (!f) {
        f = new Intl.DateTimeFormat("en-US", { timeZone, weekday: "short", hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
        wallClockFormats.set(timeZone, f);
      }
      const parts = f.formatToParts(now);
      const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "";
      const day = SHORT.findIndex((d) => d === get("weekday").slice(0, 3));
      if (day >= 0) return { day, minutes: Number(get("hour")) * 60 + Number(get("minute")) };
    } catch {
      // Unknown zone: fall through to local time.
    }
  }
  return { day: now.getDay(), minutes: now.getHours() * 60 + now.getMinutes() };
}

const toMin = (t: string | null) => {
  if (!t) return null;
  const [h, m] = t.split(":");
  return Number(h) * 60 + Number(m ?? 0);
};

/**
 * What openStatus found, as data: the wording is the caller's (it is translated).
 * `day` is 0 (Sunday) to 6 for "opens <weekday>".
 */
export type OpenStatus =
  | { open: true; kind: "openUntil"; time: string }
  | { open: false; kind: "opensToday" | "opensTomorrow"; time: string }
  | { open: false; kind: "opensDay"; time: string; day: number }
  | { open: false; kind: "closed" };

/** "Open · closes 19:00" / "Closed · opens Mon 09:00", or null when no hours are published. */
export function openStatus(
  hours: BusinessHoursItem[],
  now: Date = new Date(),
  timeZone?: string | null
): OpenStatus | null {
  if (hours.length === 0) return null;
  const byDay = new Map(hours.map((h) => [h.dayOfWeek.toUpperCase(), h]));
  const { day, minutes } = wallClock(now, timeZone);
  const today = byDay.get(DAYS[day]);
  const open = toMin(today?.openTime ?? null);
  const close = toMin(today?.closeTime ?? null);
  if (today?.isOpen && open != null && close != null && minutes >= open && minutes < close) {
    return { open: true, kind: "openUntil", time: String(today.closeTime).slice(0, 5) };
  }
  for (let i = 0; i < 8; i += 1) {
    const d = (day + i) % 7;
    const h = byDay.get(DAYS[d]);
    const start = toMin(h?.openTime ?? null);
    if (!h?.isOpen || start == null) continue;
    if (i === 0 && minutes >= start) continue; // today's opening already passed
    const time = String(h.openTime).slice(0, 5);
    if (i === 0) return { open: false, kind: "opensToday", time };
    if (i === 1) return { open: false, kind: "opensTomorrow", time };
    return { open: false, kind: "opensDay", time, day: d };
  }
  return { open: false, kind: "closed" };
}

/** Rating and count per staff member, derived from the reviews that name them. */
export function staffRatings(reviews: PublicReview[]): Map<Id, { average: number; count: number }> {
  const acc = new Map<Id, { sum: number; count: number }>();
  for (const r of reviews) {
    if (r.staffId == null || typeof r.rating !== "number") continue;
    const cur = acc.get(r.staffId) ?? { sum: 0, count: 0 };
    cur.sum += r.rating;
    cur.count += 1;
    acc.set(r.staffId, cur);
  }
  return new Map([...acc].map(([id, v]) => [id, { average: v.sum / v.count, count: v.count }]));
}

import { api, type PublicSalon as Salon } from "@/lib/api";
import { offerStillRunning } from "@/lib/offers";
import { salonCategories } from "@/lib/salon-categories";

export type SearchFilter = {
  query?: string;
  categories: string[];
  city: string;
  openNow: boolean;
  maxPrice: number | null;
  has: string[];
  /** YYYY-MM-DD: only salons with a free slot that day. */
  date?: string;
  /** Time of day within that date. */
  slot?: TimeOfDay | `${number}${number}:${number}${number}` | "";
};

export type TimeOfDay = "morning" | "afternoon" | "evening";

/** The hours each time of day covers, as the server's from/to (to is exclusive). */
export const TIME_OF_DAY: Record<TimeOfDay, { from: string; to: string }> = {
  morning: { from: "06:00", to: "12:00" },
  afternoon: { from: "12:00", to: "17:00" },
  evening: { from: "17:00", to: "23:59" },
};

/** Salons for a query and any number of categories (a union), optionally only those open now. */
/** Baku is spelled four ways ("Bakı", "Baku", "Баку", "Bakü"); one search must find them all. */
const CITY_ALIASES: Record<string, string> = { baku: "Bakı", "баку": "Bakı", "bakü": "Bakı", "baki": "Bakı", "bakı": "Bakı" };
export function canonicalCity(q: string | undefined | null): string {
  if (!q) return "";
  return CITY_ALIASES[q.trim().toLocaleLowerCase()] ?? q;
}

export async function fetchPool(
  f: Pick<SearchFilter, "query" | "categories" | "openNow"> & Partial<Pick<SearchFilter, "date" | "slot">> & { country?: string }
): Promise<Salon[]> {
  // UI2-WEBA-004: ?time= is a part of the day or an HH:mm start (free from then on).
  const window = f.date && f.slot ? (f.slot in TIME_OF_DAY ? TIME_OF_DAY[f.slot as TimeOfDay] : { from: f.slot, to: "23:59" }) : undefined;
  const base = { country: f.country, openNow: f.openNow, q: canonicalCity(f.query) || undefined, date: f.date || undefined, ...window };
  const lists = f.categories.length
    ? await Promise.all(f.categories.map((c) => api.salons({ ...base, category: c })))
    : [await api.salons({ ...base, query: canonicalCity(f.query) })];
  const seen = new Map<Id, Salon>();
  for (const list of lists) for (const s of list) if (!seen.has(s.id)) seen.set(s.id, s);
  return [...seen.values()];
}

/** The per-city filters, applied to a pool. A price only compares within one currency. */
export function filterSalons(rows: Salon[], f: SearchFilter, currency: string | null): Salon[] {
  return rows.filter((s) => {
    if (f.city && canonicalCity(salonCity(s) ?? "").toLocaleLowerCase() !== canonicalCity(f.city).toLocaleLowerCase()) return false;
    if (f.maxPrice != null) {
      if (currency && s.currency && s.currency !== currency) return false;
      if (s.minPrice == null || s.minPrice > f.maxPrice) return false;
    }
    if (f.has.includes("team") && !s.hasTeam) return false;
    if (f.has.includes("reviews") && s.reviewCount === 0) return false;
    if (f.has.includes("offer") && !(s.discountPercent && offerStillRunning(s.discountEndsOn))) return false;
    return true;
  });
}

/** Price steps in the money of the place being searched. */
export function priceSteps(currency: string | null): number[] {
  switch (currency) {
    case "PLN": return [100, 200, 400];
    case "AZN": return [30, 60, 120];
    case "EUR":
    case "USD":
    case "GBP": return [25, 50, 100];
    default: return [50, 100, 200];
  }
}

/**
 * LR-04: only the categories somebody in `salons` actually offers, busiest first, each with
 * its salon count. A category nobody offers is a tile that opens an empty room — at soft
 * launch eleven of fifteen — so it is not shown at all; it comes back by itself once a salon
 * of that trade is listed. Ties keep the back office's order. `salons` is the list the page
 * already shows (the market, or every country when the market has none), so the counts
 * match what a click opens.
 */
export function offeredCategories<C extends { name: string; slug?: string }>(
  categories: C[],
  salons: Pick<PublicSalon, "category" | "categories">[]
): (C & { salonCount: number })[] {
  const counts = new Map<string, number>();
  for (const salon of salons) {
    // Any of a salon's categories counts, once each.
    for (const name of new Set(salonCategories(salon).map((c) => c.trim()).filter(Boolean))) counts.set(name, (counts.get(name) ?? 0) + 1);
  }
  return categories
    .map((c) => ({ ...c, salonCount: (counts.get(c.name) ?? 0) + (c.slug && c.slug !== c.name ? counts.get(c.slug) ?? 0 : 0) }))
    .filter((c) => c.salonCount > 0)
    .sort((a, b) => b.salonCount - a.salonCount);
}

/** LR-12: the real cities of `salons` (server-resolved, never a country or a street part), most salons first. */
export function salonCities(salons: Pick<PublicSalon, "city">[]): string[] {
  const counts = new Map<string, number>();
  for (const salon of salons) {
    const city = salonCity(salon)?.trim();
    if (city) counts.set(city, (counts.get(city) ?? 0) + 1);
  }
  return [...counts.entries()].sort((a, b) => b[1] - a[1]).map(([city]) => city);
}

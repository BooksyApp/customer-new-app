/** Cities the site knows about. Add a row to offer a city: the filter, the home "Harada?" panel and "nearest city" all read this list. */
export type City = { id: string; name: string; lat: number; lng: number; /** lower-case spellings found in a salon's city or address text */ match: string[] };
export const CITIES: City[] = [
  { id: "baki", name: "Bakı", lat: 40.4093, lng: 49.8671, match: ["bakı", "baki", "baku", "баку"] },
];
export const DEFAULT_CITY = CITIES[0];
export const cityById = (id: string): City | undefined => CITIES.find((c) => c.id === id.toLowerCase());
const lower = (s: string) => s.toLocaleLowerCase("az");
/** Salon's city field first; when it is empty, the address text. */
export function salonInCity(s: { city?: string | null; businessAddress?: string | null }, cityId: string): boolean {
  const c = cityById(cityId); if (!c) return true;
  const own = lower((s.city ?? "").trim());
  if (own) return c.match.some((m) => own === m || own.includes(m));
  const addr = lower(s.businessAddress ?? "");
  return c.match.some((m) => addr.includes(m));
}
const rad = (x: number) => (x * Math.PI) / 180;
export function kmBetween(a: { lat: number; lng: number }, b: { lat: number; lng: number }): number {
  const dl = rad(b.lat - a.lat), dg = rad(b.lng - a.lng);
  const h = Math.sin(dl / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dg / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(h));
}
/** The configured city closest to a position, or null when even the closest is farther than `maxKm`. */
export function nearestCity(p: { lat: number; lng: number }, maxKm = 100): City | null {
  let best: City | null = null, bd = Infinity;
  for (const c of CITIES) { const d = kmBetween(p, c); if (d < bd) { bd = d; best = c; } }
  return best && bd <= maxKm ? best : null;
}

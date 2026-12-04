import { api } from "@/lib/api";
import { categoryText } from "@/lib/salon-categories";

/**
 * Salons store a category by its stable key ("barbershop", "Hair salon"); the visitor should read the translated name
 * ("Bərbərxana"). The catalog (`/api/public/business-categories?locale=`) carries both, so one cached fetch per locale
 * turns any key, name or slug into its label. Until it has loaded, the readable fallback is shown instead of a raw key.
 */
const maps = new Map<string, Map<string, string>>();
const inflight = new Map<string, Promise<void>>();
const norm = (s: string) => s.trim().toLowerCase();

export function loadCategoryLabels(locale: string): Promise<void> {
  if (maps.has(locale)) return Promise.resolve();
  let p = inflight.get(locale);
  if (!p) {
    p = api.categories(locale).then((rows) => {
      const m = new Map<string, string>();
      for (const r of rows as { name: string; label?: string; slug?: string }[]) {
        const label = r.label || r.name;
        m.set(norm(r.name), label);
        if (r.slug) m.set(norm(r.slug), label);
      }
      maps.set(locale, m);
    }).catch(() => undefined).finally(() => inflight.delete(locale));
    inflight.set(locale, p);
  }
  return p;
}

export function categoryLabel(raw: string, locale: string): string {
  return maps.get(locale)?.get(norm(raw)) ?? categoryText(raw);
}

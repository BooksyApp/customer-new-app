export const locales = ["az", "en", "ru", "pl"] as const;
export type Locale = (typeof locales)[number];
/** Azerbaijan is the launch market: a visitor with no cookie and no matching browser language gets Azerbaijani. */
export const defaultLocale: Locale = "az";
export const LOCALE_COOKIE = "NEXT_LOCALE";

/** BCP-47 tag used for Intl: 24-hour clock, day-month order. */
export const INTL_TAG: Record<Locale, string> = {
  en: "en-GB",
  pl: "pl-PL",
  az: "az-Latn-AZ",
  ru: "ru-RU",
};

export const LOCALE_NAME: Record<Locale, string> = {
  en: "English",
  pl: "Polski",
  az: "Azərbaycanca",
  ru: "Русский",
};

/** The same languages named in English, as the small line under each native name. */
export const LOCALE_SUBTITLE: Record<Locale, string> = {
  az: "Azerbaijani",
  en: "English",
  ru: "Russian",
  pl: "Polish",
};

export function isLocale(value: string | undefined | null): value is Locale {
  return !!value && (locales as readonly string[]).includes(value);
}

/** First supported language in an Accept-Language header, by quality order. */
export function fromAcceptLanguage(header: string | null | undefined): Locale | null {
  if (!header) return null;
  const ranked = header
    .split(",")
    .map((part) => {
      const [tag, ...params] = part.trim().split(";");
      const q = params.map((p) => p.trim()).find((p) => p.startsWith("q="));
      return { tag: tag.toLowerCase(), q: q ? Number(q.slice(2)) || 0 : 1 };
    })
    .filter((p) => p.tag && p.tag !== "*")
    .sort((a, b) => b.q - a.q);
  for (const { tag } of ranked) {
    const base = tag.split("-")[0];
    if (isLocale(base)) return base;
  }
  return null;
}

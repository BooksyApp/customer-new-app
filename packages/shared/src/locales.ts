export const locales = ["az", "en", "ru", "pl"] as const;
export type Locale = (typeof locales)[number];

/** BCP-47 tag used for Intl: 24-hour clock, day-month order. */
export const INTL_TAG: Record<Locale, string> = {
  en: "en-GB",
  pl: "pl-PL",
  az: "az-Latn-AZ",
  ru: "ru-RU",
};

export function isLocale(value: string | undefined | null): value is Locale {
  return !!value && (locales as readonly string[]).includes(value);
}

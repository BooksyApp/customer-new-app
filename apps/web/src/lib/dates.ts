import { INTL_TAG, type Locale } from "@/i18n/config";

/**
 * One date/time format for the whole site: "2 Dec 2026, 09:45" — day-month order and a
 * 24-hour clock in every language. Pass the active locale (useLocale / getLocale).
 */
const tag = (locale: string): string => INTL_TAG[locale as Locale] ?? INTL_TAG.en;

type Fmt = { format: (d: Date) => string };

/*
 * Chrome (and some other browsers) ship without Azerbaijani date data, so Intl falls back to
 * "2026 M11 16, Mon". For az we build the text ourselves from numeric parts, which every
 * browser has.
 */
const AZ_MONTHS = ["yanvar", "fevral", "mart", "aprel", "may", "iyun", "iyul", "avqust", "sentyabr", "oktyabr", "noyabr", "dekabr"];
const AZ_MONTHS_SHORT = ["yan", "fev", "mar", "apr", "may", "iyn", "iyl", "avq", "sen", "okt", "noy", "dek"];
const AZ_DAYS = ["bazar", "bazar ertəsi", "çərşənbə axşamı", "çərşənbə", "cümə axşamı", "cümə", "şənbə"];
const AZ_DAYS_SHORT = ["B.", "B.e.", "Ç.a.", "Ç.", "C.a.", "C.", "Ş."];
const EN_DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

function azFormatter(opts: Intl.DateTimeFormatOptions): Fmt {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: opts.timeZone,
    year: "numeric",
    month: "numeric",
    day: "numeric",
    weekday: "short",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  });
  return {
    format(d: Date) {
      const p: Record<string, string> = {};
      for (const x of parts.formatToParts(d)) p[x.type] = x.value;
      const m = Number(p.month) - 1;
      const wd = EN_DAYS.indexOf(p.weekday);
      const longMonth = opts.month === "long";
      const monthName = opts.month ? (longMonth ? AZ_MONTHS : AZ_MONTHS_SHORT)[m] : "";
      const dayName = opts.weekday ? (opts.weekday === "long" ? AZ_DAYS : AZ_DAYS_SHORT)[wd] : "";
      let date = "";
      if (opts.day && opts.month) date = `${Number(p.day)} ${monthName}`;
      else if (opts.month) date = monthName;
      else if (opts.day) date = String(Number(p.day));
      if (opts.year) date = date ? `${date} ${p.year}` : p.year;
      if (opts.month && !opts.day && longMonth && date) date = date.charAt(0).toUpperCase() + date.slice(1);
      const time = opts.hour || opts.minute ? `${p.hour === "24" ? "00" : p.hour}:${p.minute}` : "";
      const out = [date, dayName, time].filter(Boolean);
      // "16 noyabr 2026, bazar ertəsi, 09:45" — the day name alone when only weekday is asked.
      return out.join(", ");
    },
  };
}

function make(locale: string, opts: Intl.DateTimeFormatOptions): Fmt {
  return locale === "az" ? azFormatter(opts) : new Intl.DateTimeFormat(tag(locale), opts);
}

const cache = new Map<string, Fmt>();
function fmt(locale: string, key: string, opts: Intl.DateTimeFormatOptions): Fmt {
  const id = `${locale}|${key}`;
  let f = cache.get(id);
  if (!f) {
    f = make(locale, opts);
    cache.set(id, f);
  }
  return f;
}

const DATE_TIME = { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", hour12: false } as const;
const DATE = { day: "numeric", month: "short", year: "numeric" } as const;
const LONG_DATE = { weekday: "long", day: "numeric", month: "long", year: "numeric" } as const;
const TIME = { hour: "2-digit", minute: "2-digit", hour12: false } as const;

export const formatDateTime = (d: Date | string, locale = "en"): string =>
  fmt(locale, "dt", DATE_TIME).format(new Date(d));
export const formatDate = (d: Date | string, locale = "en"): string =>
  fmt(locale, "d", DATE).format(new Date(d));
export const formatLongDate = (d: Date | string, locale = "en"): string =>
  fmt(locale, "ld", LONG_DATE).format(new Date(d));
export const formatTime = (d: Date | string, locale = "en"): string =>
  fmt(locale, "t", TIME).format(new Date(d));

/** Any other Intl date format, in the site's locale tag and 24-hour clock. */
export const formatWith = (d: Date | string, locale: string, opts: Intl.DateTimeFormatOptions): string =>
  make(locale, { hour12: false, ...opts }).format(new Date(d));

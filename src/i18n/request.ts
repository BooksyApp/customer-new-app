import { cookies, headers } from "next/headers";
import { getRequestConfig } from "next-intl/server";

import { defaultLocale, fromAcceptLanguage, isLocale, LOCALE_COOKIE, type Locale } from "./config";

/** The visitor's language: cookie, then Accept-Language, then the default (Azerbaijani). URLs never change. */
export async function resolveLocale(): Promise<Locale> {
  const fromCookie = (await cookies()).get(LOCALE_COOKIE)?.value;
  if (isLocale(fromCookie)) return fromCookie;
  return fromAcceptLanguage((await headers()).get("accept-language")) ?? defaultLocale;
}

type Dict = { [k: string]: unknown };
const merge = (base: Dict, over: Dict): Dict => {
  const out: Dict = { ...base };
  for (const k of Object.keys(over)) {
    const a = base[k], b = over[k];
    out[k] = a && b && typeof a === "object" && typeof b === "object" ? merge(a as Dict, b as Dict) : b;
  }
  return out;
};

export default getRequestConfig(async () => {
  const locale = await resolveLocale();
  const en = (await import("../../messages/en.json")).default as Dict;
  const own = (await import(`../../messages/${locale}.json`)).default as Dict;
  // New-app copy (namespace "n") lives in n.<locale>.json; anything missing falls back to English.
  const nEn = (await import("../../messages/n.en.json")).default as Dict;
  const nOwn = (await import(`../../messages/n.${locale}.json`).catch(() => ({ default: {} }))).default as Dict;
  return { locale, messages: { ...merge(en, own), n: merge(nEn, nOwn) } };
});

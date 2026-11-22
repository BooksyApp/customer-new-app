/**
 * The visitor's market: the country whose salons they see. Shared by middleware, server
 * components and the browser. `market` holds an ISO code or ALL; `market_src` says whether
 * the visitor chose it ("manual", which always wins) or it came from their IP ("ip").
 */
export const MARKET_COOKIE = "market";
export const MARKET_SRC_COOKIE = "market_src";
export const MARKET_ALL = "ALL";
const YEAR = 31536000;

export function isMarketValue(v: string | undefined | null): v is string {
  return !!v && (v === MARKET_ALL || /^[A-Z]{2}$/.test(v));
}

/** Country code for API calls, or undefined for "all countries". */
export function marketParam(v: string | undefined | null): string | undefined {
  return v && /^[A-Z]{2}$/.test(v) ? v : undefined;
}

function readCookie(name: string): string | undefined {
  if (typeof document === "undefined") return undefined;
  return document.cookie
    .split("; ")
    .find((c) => c.startsWith(`${name}=`))
    ?.slice(name.length + 1);
}

/** Browser side: the current market code, or undefined for all countries. */
export function clientMarket(): string | undefined {
  return marketParam(readCookie(MARKET_COOKIE));
}

export function clientMarketIsManual(): boolean {
  return readCookie(MARKET_SRC_COOKIE) === "manual";
}

/** A manual pick (code or ALL) sticks; null clears it so the next request re-detects by IP. */
export function writeMarketCookie(value: string | null) {
  const base = "; path=/; samesite=lax";
  if (value) {
    document.cookie = `${MARKET_COOKIE}=${value}${base}; max-age=${YEAR}`;
    document.cookie = `${MARKET_SRC_COOKIE}=manual${base}; max-age=${YEAR}`;
  } else {
    document.cookie = `${MARKET_COOKIE}=${base}; max-age=0`;
    document.cookie = `${MARKET_SRC_COOKIE}=${base}; max-age=0`;
  }
}

/** A country's name in a given language ("Polska" for pl, "Poland" for en). Falls back to the code. */
// Chrome ships without Azerbaijani region names (it answers "Azerbaijan"), so the
// native names our markets need are written out here.
const NATIVE_NAMES: Record<string, string> = { AZ: "Azərbaycan" };

export function countryName(code: string, lang: string): string {
  if (lang === "az" && code === "AZ") return NATIVE_NAMES.AZ;
  try {
    return new Intl.DisplayNames([lang], { type: "region" }).of(code) ?? code;
  } catch {
    return code;
  }
}


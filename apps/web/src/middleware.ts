import { NextResponse, type NextRequest } from "next/server";

import { defaultLocale, fromAcceptLanguage, isLocale, LOCALE_COOKIE } from "@/i18n/config";
import { contentSecurityPolicy } from "@/lib/csp";
import { isMarketValue, MARKET_ALL, MARKET_COOKIE, MARKET_SRC_COOKIE } from "@/lib/market";
import {
  isMarketplaceHost,
  resolveWhiteLabel,
  WL_COLOR_HEADER,
  WL_LOGO_HEADER,
  WL_NAME_HEADER,
  WL_SLUG_HEADER,
  whiteLabelRedirect,
} from "@/lib/whiteLabel";

const YEAR = 31536000;

type Geo = { country: string | null; suggestedLocale: string | null; active?: boolean };

/** First visit only: ask the API where the IP is (a local lookup, nothing stored) and set language + market cookies. */
async function detect(req: NextRequest): Promise<Geo | null> {
  const base = process.env.API_INTERNAL_BASE || process.env.NEXT_PUBLIC_API_BASE;
  if (!base) return null;
  const ip = req.headers.get("x-forwarded-for");
  try {
    const res = await fetch(`${base.replace(/\/+$/, "")}/api/public/geo`, {
      headers: ip ? { "x-forwarded-for": ip } : {},
      cache: "no-store",
      signal: AbortSignal.timeout(1200),
    });
    return res.ok ? ((await res.json()) as Geo) : null;
  } catch {
    return null;
  }
}

/**
 * Every page: a per-request CSP nonce (the policy is sent on the response; the same policy and nonce go to the render
 * through request headers, where Next reads them), the locale and market cookies on first visit (ported from booqi-web).
 */
export async function middleware(req: NextRequest) {
  const nonce = btoa(crypto.randomUUID());
  const policy = contentSecurityPolicy(nonce);
  // White-label (lib/whiteLabel): a salon's own domain serves that salon's page and nothing of the marketplace.
  const host = req.headers.get("host");
  const wl = isMarketplaceHost(host) ? null : await resolveWhiteLabel(host ?? "");
  if (!isMarketplaceHost(host) && !wl) return new NextResponse("Not found", { status: 404 });
  const wlTo = wl ? whiteLabelRedirect(req.nextUrl.pathname, wl.slug) : null;
  if (wlTo) {
    const to = req.nextUrl.clone();
    to.pathname = wlTo;
    return NextResponse.redirect(to);
  }
  const hasLocale = isLocale(req.cookies.get(LOCALE_COOKIE)?.value);
  const hasMarket = isMarketValue(req.cookies.get(MARKET_COOKIE)?.value);
  const geo = hasLocale && hasMarket ? null : await detect(req);

  const set: [string, string][] = [];
  if (!hasLocale) {
    const locale =
      (isLocale(geo?.suggestedLocale) ? geo?.suggestedLocale : null) ??
      fromAcceptLanguage(req.headers.get("accept-language")) ??
      defaultLocale;
    set.push([LOCALE_COOKIE, locale]);
  }
  // Only set a market when the lookup answered: on a failure the next request tries again.
  if (!hasMarket && geo) {
    set.push([MARKET_COOKIE, geo.country && geo.active ? geo.country : MARKET_ALL]);
    set.push([MARKET_SRC_COOKIE, "ip"]);
  }

  // Visible to this very render (server components read request cookies), and kept on the browser.
  const headers = new Headers(req.headers);
  headers.set("x-nonce", nonce);
  headers.set("content-security-policy", policy);
  if (wl) {
    headers.set(WL_SLUG_HEADER, wl.slug);
    headers.set(WL_NAME_HEADER, encodeURIComponent(wl.name));
    headers.set(WL_LOGO_HEADER, wl.logoUrl ?? "");
    headers.set(WL_COLOR_HEADER, wl.brandColor ?? "");
  }
  if (set.length) {
    const merged = new Map(req.cookies.getAll().map((c) => [c.name, c.value]));
    set.forEach(([k, v]) => merged.set(k, v));
    headers.set("cookie", [...merged].map(([k, v]) => `${k}=${v}`).join("; "));
  }
  const res = NextResponse.next({ request: { headers } });
  res.headers.set("Content-Security-Policy", policy);
  set.forEach(([k, v]) => res.cookies.set(k, v, { path: "/", maxAge: YEAR, sameSite: "lax" }));
  res.headers.append("Accept-CH", "Sec-CH-UA-Mobile");
  res.headers.append("Vary", "Sec-CH-UA-Mobile, User-Agent");
  return res;
}

export const config = {
  // Pages only: not assets, images, the API or crawlers' files.
  matcher: ["/((?!_next/|api/|.*\\..*).*)"],
};

import { NextResponse, type NextRequest } from "next/server";

import { fromAcceptLanguage, isLocale, LOCALE_COOKIE } from "@/i18n/config";
import { contentSecurityPolicy } from "@/lib/csp";

const YEAR = 31536000;

/**
 * Every page: a per-request CSP nonce (the policy is sent on the response; the same policy and nonce go to the render
 * through request headers, where Next reads them), and the locale cookie on first visit.
 */
export function middleware(req: NextRequest) {
  const nonce = btoa(crypto.randomUUID());
  const policy = contentSecurityPolicy(nonce);
  const headers = new Headers(req.headers);
  headers.set("x-nonce", nonce);
  headers.set("content-security-policy", policy);
  const res = NextResponse.next({ request: { headers } });
  res.headers.set("Content-Security-Policy", policy);
  if (!isLocale(req.cookies.get(LOCALE_COOKIE)?.value)) {
    const l = "az" /* spec frames are Azerbaijani only; the visitor picks EN/RU in Ayarlar */;
    res.cookies.set(LOCALE_COOKIE, l, { path: "/", maxAge: YEAR, sameSite: "lax" });
  }
  res.headers.append("Accept-CH", "Sec-CH-UA-Mobile");
  res.headers.append("Vary", "Sec-CH-UA-Mobile, User-Agent");
  return res;
}

export const config = { matcher: ["/((?!_next/|api/|.*\\..*).*)"] };

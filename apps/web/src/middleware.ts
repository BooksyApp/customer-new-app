import { NextResponse, type NextRequest } from "next/server";

import { fromAcceptLanguage, isLocale, LOCALE_COOKIE } from "@/i18n/config";

const YEAR = 31536000;

/** Locale cookie on first visit (Accept-Language, else Azerbaijani). URLs never change. */
export function middleware(req: NextRequest) {
  const res = NextResponse.next();
  if (!isLocale(req.cookies.get(LOCALE_COOKIE)?.value)) {
    const l = "az" /* spec frames are Azerbaijani only; the visitor picks EN/RU in Ayarlar */;
    res.cookies.set(LOCALE_COOKIE, l, { path: "/", maxAge: YEAR, sameSite: "lax" });
  }
  res.headers.append("Accept-CH", "Sec-CH-UA-Mobile");
  res.headers.append("Vary", "Sec-CH-UA-Mobile, User-Agent");
  return res;
}

export const config = { matcher: ["/((?!_next/|api/|.*\\..*).*)"] };

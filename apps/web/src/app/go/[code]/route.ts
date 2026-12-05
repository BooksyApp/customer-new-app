import { NextResponse, type NextRequest } from "next/server";

import { apiBase } from "@/lib/api";
import { SITE } from "@/lib/seo";

/**
 * Short link: https://getbooqi.tech/go/<code> (flyers, QR codes, DMs). The API counts the click and says where to go;
 * this only turns its answer into a redirect on our own site. Only a path is ever taken from the answer, so the
 * short link cannot send anyone to another host. Anything wrong lands on the home page.
 */
export const dynamic = "force-dynamic";

const CODE = /^[a-z0-9]{6,8}$/;

export async function GET(req: NextRequest, { params }: { params: Promise<{ code: string }> }) {
  const home = NextResponse.redirect(`${SITE}/`, 302);
  home.headers.set("Cache-Control", "no-store");
  try {
    const code = (await params).code.toLowerCase();
    if (!CODE.test(code)) return home;
    // The visitor's own address and browser go along, so the click gets its origin label and device class there.
    const headers: Record<string, string> = {};
    const ip = req.headers.get("x-forwarded-for");
    if (ip) headers["x-forwarded-for"] = ip;
    const ua = req.headers.get("user-agent");
    if (ua) headers["user-agent"] = ua;
    const res = await fetch(`${apiBase()}/api/public/go/${code}`, { headers, redirect: "manual", cache: "no-store", signal: AbortSignal.timeout(2500) });
    const loc = res.headers.get("location");
    if (res.status < 300 || res.status >= 400 || !loc) return home;
    const to = new URL(loc, SITE);
    const out = NextResponse.redirect(`${SITE}${to.pathname}${to.search}${to.hash}`, 302);
    out.headers.set("Cache-Control", "no-store");
    return out;
  } catch {
    return home;
  }
}

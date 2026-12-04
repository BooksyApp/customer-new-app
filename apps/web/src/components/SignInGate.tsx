"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useTranslations } from "next-intl";

import { Icon } from "./Icon";

/**
 * What a guest sees on a signed-in page (Mən, Rezervlər, gift cards...): why, and buttons that return here after sign-in.
 * On phones the page has no header or tab bar of its own, so it draws a slim bar (back + logo) and a "back to browsing" link:
 * nobody is left on a dead-end screen.
 */
export function SignInGate({ title, body }: { title: string; body: string }) {
  const t = useTranslations("n.auth");
  const path = usePathname();
  const router = useRouter();
  const back = () => {
    let sameSite = false;
    try { const ref = document.referrer ? new URL(document.referrer) : null; sameSite = !!ref && ref.origin === location.origin && ref.pathname !== location.pathname; } catch { /* no usable referrer */ }
    if (sameSite && window.history.length > 1) router.back(); else router.push("/");
  };
  return (
    <>
      <div className="fixed inset-x-0 top-0 z-30 flex h-14 items-center gap-3 bg-canvas/95 px-3 backdrop-blur md:hidden" style={{ paddingTop: "env(safe-area-inset-top,0px)" }}>
        <button type="button" onClick={back} aria-label="Geri" className="flex h-11 w-11 items-center justify-center rounded-full border border-line bg-surface text-ink">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="m15 5-7 7 7 7" /></svg>
        </button>
        <Link href="/" aria-label="booqi" className="flex h-11 items-center"><img src="/img/booqi-wordmark.svg" alt="booqi" style={{ height: 26 }} /></Link>
      </div>
      <div className="wrap flex min-h-[70dvh] max-w-md flex-col items-center justify-center py-12 text-center max-md:pt-24">
        <span className="flex h-16 w-16 items-center justify-center rounded-full bg-vsoft text-vtext"><Icon n="user" s={28} /></span>
        <h1 className="h2 mt-5">{title}</h1><p className="sub mt-2">{body}</p>
        <Link href={`/signin?next=${encodeURIComponent(path)}`} className="mt-6 inline-flex h-[52px] items-center rounded-full bg-violet px-8 text-[16px] font-bold text-white shadow-cta">{t("inCta")}</Link>
        <Link href={`/signin?mode=up&next=${encodeURIComponent(path)}`} className="mt-3 text-[14px] font-bold text-vtext">{t("upCta")}</Link>
        <Link href="/" className="mt-6 text-[14px] font-semibold text-muted">Kəşfə qayıt</Link>
      </div>
    </>
  );
}

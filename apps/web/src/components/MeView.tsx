"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";

import { LOCALE_COOKIE, LOCALE_NAME, locales } from "@/i18n/config";
import { useSession } from "@/lib/session";
import { Icon } from "./Icon";
import { SignInGate } from "./SignInGate";

/** W14: account hub. The wallet/balance entry is deliberately absent (hidden until it ships). */
export function MeView() {
  const t = useTranslations("n.me");
  const locale = useLocale();
  const router = useRouter();
  const { token, name, email, ready, signOut } = useSession();
  if (!ready) return null;
  const setLocale = (l: string) => { document.cookie = `${LOCALE_COOKIE}=${l};path=/;max-age=31536000;samesite=lax`; router.refresh(); };
  const links: [string, string, string][] = [["cal", "/bookings", t("bookings")], ["gift", "/gift", t("gift")], ["heart", "/me/saved", t("saved")], ["bell", "/help", t("help")]];
  return (
    <div className="wrap max-w-2xl py-5 md:py-8">
      {token ? (
        <div className="flex items-center gap-4"><span className="flex h-16 w-16 items-center justify-center rounded-full bg-violet text-[26px] font-extrabold text-white">{(name || email || "?").charAt(0).toUpperCase()}</span><div className="min-w-0"><h1 className="h2 truncate">{name || email}</h1><p className="sub truncate">{email}</p></div></div>
      ) : <SignInGate title={t("gateTitle")} body={t("gateBody")} />}
      {token && <ul className="mt-6 overflow-hidden rounded-card bg-surface shadow-card">{links.map(([i, href, label]) => <li key={href} data-flag={href === "/gift" ? "gift_cards" : undefined} className="border-b border-line last:border-0"><Link href={href} className="flex items-center gap-3 px-5 py-4 font-bold hover:bg-fill"><Icon n={i} s={20} className="text-vtext" />{label}<Icon n="right" s={16} className="ml-auto text-muted" /></Link></li>)}</ul>}
      <section className="mt-6 rounded-card bg-surface p-5 shadow-card"><h2 className="text-[13px] font-extrabold uppercase tracking-wider text-muted">{t("language")}</h2>
        <div className="mt-3 flex flex-wrap gap-2">{locales.map((l) => <button key={l} onClick={() => setLocale(l)} aria-pressed={l === locale} className={`h-10 rounded-full px-4 text-[14px] font-bold ${l === locale ? "bg-ink text-canvas" : "bg-fill"}`}>{LOCALE_NAME[l]}</button>)}</div></section>
      {token && <button onClick={() => { signOut(); router.push("/"); }} className="mt-6 h-12 w-full rounded-full text-[15px] font-bold text-gink shadow-[inset_0_0_0_1.5px_#f3b3c1]">{t("signOut")}</button>}
    </div>
  );
}

"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";

import { hubHref } from "@/lib/hub";
import { useSession } from "@/lib/session";
import { useUnread } from "@/lib/unread";
import { Icon } from "./Icon";
import { ThemeToggle } from "./ThemeToggle";

export const SECTIONS = [
  { href: "/", key: "discover", icon: "compass" },
  { href: "/search", key: "search", icon: "search" },
  { href: "/looks", key: "looks", icon: "looks" },
  { href: "/bookings", key: "bookings", icon: "cal" },
  { href: "/me", key: "me", icon: "user" },
] as const;

export const isActive = (path: string, href: string) => (href === "/" ? path === "/" : path === href || path.startsWith(`${href}/`));

/** Top bar from lg: wordmark, the five sections, "for business", theme, account. Phones use BottomTabs. */
export function Header() {
  const t = useTranslations("n");
  const path = usePathname();
  const { token, name, ready } = useSession();
  const unread = useUnread();
  return (
    <header className="sticky top-0 z-40 border-b border-line/60 backdrop-blur-xl" style={{ background: "var(--hdr)" }}>
      <div className="wrap flex h-14 items-center gap-6 md:h-[68px]">
        <Link href="/" aria-label="booqi" className="shrink-0 text-[26px] font-extrabold tracking-tight text-violet">booqi</Link>
        <nav aria-label={t("nav.main")} className="hidden flex-1 items-center gap-1 lg:flex">
          {SECTIONS.map((s) => (
            <Link key={s.href} href={s.href} aria-current={isActive(path, s.href) ? "page" : undefined}
              className={`rounded-full px-4 py-2 text-[15px] font-bold transition ${isActive(path, s.href) ? "bg-vsoft text-vtext" : "text-muted hover:text-ink"}`}>
              {t(`nav.${s.key}`)}
            </Link>
          ))}
        </nav>
        <div className="ml-auto flex items-center gap-1 md:gap-2">
          <a href="/for-business" className="hidden whitespace-nowrap rounded-full px-3 py-2 text-[14px] font-bold text-muted hover:text-ink md:block">{t("nav.forBusiness")}</a>
          <ThemeToggle label={t("nav.theme")} />
          {ready && !token ? (
            <Link href="/signin" className="inline-flex h-10 items-center rounded-full bg-ink px-5 text-[14px] font-bold text-canvas">{t("nav.signIn")}</Link>
          ) : ready ? (
            <Link href="/me" aria-label={t("nav.me")} className="relative flex h-10 w-10 items-center justify-center rounded-full bg-violet text-[15px] font-extrabold text-white">{(name || "?").trim().charAt(0).toUpperCase()}{unread > 0 && <span data-unread className="absolute -right-1 -top-1 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-ink px-1 text-[11px] font-extrabold text-canvas">{unread > 9 ? "9+" : unread}</span>}</Link>
          ) : <span className="h-10 w-10" />}
        </div>
      </div>
    </header>
  );
}

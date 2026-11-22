"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";

import { useUnread } from "@/lib/unread";
import { Icon } from "./Icon";
import { isActive, SECTIONS } from "./Header";

export function BottomTabs() {
  const t = useTranslations("n");
  const path = usePathname();
  const unread = useUnread();
  if (/^\/(booking\/|signin|signup|forgot|reset)/.test(path)) return null;
  return (
    <nav aria-label={t("nav.main")} className="fixed inset-x-0 bottom-0 z-40 border-t border-line/70 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl lg:hidden" style={{ background: "var(--hdr)" }}>
      <ul className="mx-auto grid max-w-lg grid-cols-5">
        {SECTIONS.map((s) => {
          const on = isActive(path, s.href);
          return (
            <li key={s.href}>
              <Link href={s.href} aria-current={on ? "page" : undefined} className={`flex h-16 flex-col items-center justify-center gap-1 text-[11px] font-bold ${on ? "text-vtext" : "text-muted"}`}>
                <span className={`relative flex h-7 w-12 items-center justify-center rounded-full transition ${on ? "bg-vsoft" : ""}`}><Icon n={s.icon} s={21} />{s.href === "/me" && unread > 0 && <span data-unread className="absolute right-1 top-0 flex h-4 min-w-4 items-center justify-center rounded-full bg-violet px-1 text-[10px] font-extrabold text-white">{unread > 9 ? "9+" : unread}</span>}</span>
                {t(`nav.${s.key}`)}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

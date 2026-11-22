"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";

import { Icon } from "./Icon";

/** What a guest sees on a signed-in page: why, and a button that returns here after sign-in. */
export function SignInGate({ title, body }: { title: string; body: string }) {
  const t = useTranslations("n.auth");
  const path = usePathname();
  return (
    <div className="wrap flex min-h-[55dvh] max-w-md flex-col items-center justify-center py-12 text-center">
      <span className="flex h-16 w-16 items-center justify-center rounded-full bg-vsoft text-vtext"><Icon n="user" s={28} /></span>
      <h1 className="h2 mt-5">{title}</h1><p className="sub mt-2">{body}</p>
      <Link href={`/signin?next=${encodeURIComponent(path)}`} className="mt-6 inline-flex h-[52px] items-center rounded-full bg-violet px-8 text-[16px] font-bold text-white shadow-cta">{t("inCta")}</Link>
      <Link href={`/signin?mode=up&next=${encodeURIComponent(path)}`} className="mt-3 text-[14px] font-bold text-vtext">{t("upCta")}</Link>
    </div>
  );
}

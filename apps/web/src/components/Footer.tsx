import Link from "next/link";
import { getTranslations } from "next-intl/server";

import { hubHref } from "@/lib/hub";

export async function Footer() {
  const t = await getTranslations("n");
  const col = (title: string, links: [string, string, boolean?][]) => (
    <div>
      <h3 className="mb-3 text-[13px] font-extrabold uppercase tracking-wider text-muted">{title}</h3>
      <ul className="space-y-2 text-[14px] font-medium">
        {links.map(([label, href, ext]) => <li key={label} data-flag={href.startsWith("/gift") ? "gift_cards" : undefined}>{ext ? <a href={href} className="hover:text-vtext">{label}</a> : <Link href={href} className="hover:text-vtext">{label}</Link>}</li>)}
      </ul>
    </div>
  );
  return (
    <footer className="mt-10 border-t border-line bg-fill pb-24 pt-10 lg:pb-10">
      <div className="wrap grid gap-8 md:grid-cols-4">
        <div><p className="text-[26px] font-extrabold tracking-tight text-violet">booqi</p><p className="sub mt-2 max-w-xs">{t("footer.tagline")}</p></div>
        {col(t("footer.customers"), [[t("nav.search"), "/search"], [t("nav.looks"), "/looks"], [t("nav.bookings"), "/bookings"], [t("footer.gift"), "/gift"]])}
        {col(t("footer.business"), [[t("nav.forBusiness"), hubHref("/"), true], [t("footer.signInBiz"), hubHref("/login"), true]])}
        {col(t("footer.help"), [[t("footer.helpCentre"), "/help"], [t("footer.terms"), "/legal/terms"], [t("footer.privacy"), "/legal/privacy"]])}
      </div>
      <p className="wrap mt-8 text-[12px] text-muted">© {new Date().getFullYear()} booqi</p>
    </footer>
  );
}

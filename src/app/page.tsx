import Link from "next/link";
import { getLocale, getTranslations } from "next-intl/server";

import { HomeSearch } from "@/components/HomeSearch";
import { Icon } from "@/components/Icon";
import { LookCard } from "@/components/LookCard";
import { NextVisit } from "@/components/NextVisit";
import { Rail } from "@/components/Rail";
import { SalonCard } from "@/components/SalonCard";
import { api, type PublicSalon } from "@/lib/api";
import { sortByTopRated } from "@/lib/api-discovery";
import { hubHref } from "@/lib/hub";
import { mockLookOfWeek, mockLooks, mockPhoto } from "@/lib/mocks";

export const dynamic = "force-dynamic"; // the API is reached at request time, never at build time

async function load() {
  // The home must render even when the API is down: every call degrades to an empty shelf.
  const [salons, cats] = await Promise.all([api.salons().catch(() => [] as PublicSalon[]), api.categories().catch(() => [])]);
  return { salons, cats };
}

export default async function Home() {
  const [t, tc, locale] = [await getTranslations("n.home"), await getTranslations("n.common"), await getLocale()];
  const { salons, cats } = await load();
  const sponsored = salons.filter((s) => s.featured).slice(0, 6);
  const popular = [...salons].sort((a, b) => b.recentBookings - a.recentBookings).slice(0, 10);
  const deals = salons.filter((s) => s.discountPercent).slice(0, 10);
  const top = sortByTopRated(salons.filter((s) => s.ratingAverage)).slice(0, 10);
  const fresh = [...salons].sort((a, b) => (b.createdAt ?? "").localeCompare(a.createdAt ?? "")).slice(0, 10);
  const looks = mockLooks(salons).slice(0, 12);
  const lotw = mockLookOfWeek(salons);
  const card = (s: PublicSalon, extra?: Partial<React.ComponentProps<typeof SalonCard>>) => (
    <SalonCard key={s.id} salon={s} locale={locale} {...extra} from={s.minPrice != null ? tc("from", { price: new Intl.NumberFormat(locale).format(s.minPrice) + " " + (s.currency === "AZN" || !s.currency ? "₼" : s.currency) }) : undefined} />
  );
  return (
    <>
      <HomeSearch />
      <NextVisit />
      {cats.length > 0 && (
        <section className="wrap pt-6 md:pt-8" aria-label={t("cats")}>
          <div className="no-bar -mx-4 flex gap-2 overflow-x-auto px-4 md:mx-0 md:flex-wrap md:px-0">
            {cats.slice(0, 14).map((c) => (
              <Link key={c.name} href={`/search?category=${encodeURIComponent(c.name)}`} className="inline-flex h-10 shrink-0 items-center rounded-full bg-surface px-4 text-[14px] font-semibold shadow-[inset_0_0_0_1px_var(--line)] hover:bg-fill">{c.label}</Link>
            ))}
          </div>
        </section>
      )}
      {sponsored.length > 0 && (
        <Rail title={t("sponsoredTitle")} subtitle={t("sponsoredNote")}>
          {sponsored.map((s) => card(s, { sponsored: true, sponsoredLabel: tc("sponsored") }))}
        </Rail>
      )}
      {popular.length > 0 && <Rail title={t("popular")} subtitle={t("popularSub")} action={{ href: "/search", label: tc("seeAll") }}>{popular.map((s) => card(s))}</Rail>}
      {deals.length > 0 && <Rail title={t("deals")} subtitle={t("dealsSub")} action={{ href: "/search?deals=1", label: tc("seeAll") }}>{deals.map((s) => card(s))}</Rail>}
      {looks.length > 0 && (
        <Rail title={t("looks")} subtitle={t("looksSub")} action={{ href: "/looks", label: tc("seeAll") }}>
          {looks.map((l) => <LookCard key={l.id} look={l} locale={locale} bookLabel={tc("book")} />)}
        </Rail>
      )}
      {lotw && (
        <section className="wrap py-4">
          <Link href={`/salon/${lotw.salonSlug ?? lotw.salonId}`} className="group grid overflow-hidden rounded-card bg-surface shadow-card md:grid-cols-2">
            <div className="aspect-[4/3] overflow-hidden md:aspect-auto md:min-h-[320px]"><img src={mockPhoto(3)} alt={lotw.title} loading="lazy" className="h-full w-full object-cover transition duration-500 group-hover:scale-[1.03]" /></div>
            <div className="flex flex-col justify-center p-6 md:p-10">
              <span className="text-[12px] font-extrabold uppercase tracking-wider text-vtext">{t("lookOfWeek")}</span>
              <h2 className="h2 mt-2 md:text-[34px]">{lotw.title}</h2>
              <p className="sub mt-1">{lotw.salonName}</p>
              <span className="mt-5 inline-flex h-12 w-fit items-center rounded-full bg-violet px-7 text-[15px] font-bold text-white shadow-cta">{tc("book")}</span>
            </div>
          </Link>
        </section>
      )}
      {top.length > 0 && <Rail title={t("top")} subtitle={t("topSub")} action={{ href: "/search?sort=rating", label: tc("seeAll") }}>{top.map((s) => card(s))}</Rail>}
      {fresh.length > 0 && <Rail title={t("fresh")} subtitle={t("freshSub")}>{fresh.map((s) => card(s))}</Rail>}
      {salons.length === 0 && <p className="wrap py-16 text-center text-muted">{tc("error")}</p>}
      <section className="wrap py-10">
        <h2 className="h2 mb-5">{t("how")}</h2>
        <ol className="grid gap-4 md:grid-cols-3">
          {[1, 2, 3].map((n) => (
            <li key={n} className="rounded-card bg-surface p-6 shadow-card">
              <span className="flex h-10 w-10 items-center justify-center rounded-full bg-vsoft text-[16px] font-extrabold text-vtext">{n}</span>
              <h3 className="mt-4 text-[18px] font-extrabold">{t(`how${n}` as "how1")}</h3>
              <p className="sub mt-1">{t(`how${n}b` as "how1b")}</p>
            </li>
          ))}
        </ol>
      </section>
      <section className="wrap pb-6">
        <div className="flex flex-wrap items-center justify-between gap-5 rounded-card bg-ink p-7 text-canvas md:p-10">
          <div><h2 className="text-[24px] font-extrabold md:text-[30px]">{t("bizTitle")}</h2><p className="mt-1 text-[15px] opacity-80">{t("bizBody")}</p></div>
          <a href={hubHref("/")} className="inline-flex h-12 items-center gap-2 rounded-full bg-white px-7 text-[15px] font-bold text-[#1d1730]">{t("bizCta")}<Icon n="right" s={18} /></a>
        </div>
      </section>
    </>
  );
}

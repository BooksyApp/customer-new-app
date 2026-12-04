import { getLocale } from "next-intl/server";
import Link from "next/link";

import { api } from "@/lib/api";
import { pageMeta } from "@/lib/seo";

export const metadata = pageMeta({
  title: "Bütün kateqoriyalar | booqi",
  description: "Saç, dırnaq, kirpik, barber, qaş, makiyaj, spa və daha çox: xidmət növünü seç, Bakıdakı salonları gör.",
  path: "/categories",
});
export const dynamic = "force-dynamic";

/** Artwork the site already has, matched by what the category is called (EN key or AZ label). */
const ART: [RegExp, string][] = [
  [/hair|saç|sac|kuaf/i, "hair"], [/nail|dırnaq|dirnaq|manik|pedik/i, "nails"], [/lash|kirpik/i, "lashes"],
  [/barber|bərbər/i, "barber"], [/brow|qaş|qas/i, "brows"], [/make|makiyaj/i, "makeup"],
  [/spa|massage|masaj/i, "spa"], [/facial|üz|uz baxım|skin|cosmet|kosmet/i, "facial"],
];
const artOf = (s: string) => ART.find(([re]) => re.test(s))?.[1];

/** Every service category on booqi; a tile opens the search for it. */
export default async function CategoriesPage() {
  const locale = await getLocale();
  const rows = await api.categories(locale);
  return (
    <div className="wrap py-8 md:py-12">
      <nav aria-label="breadcrumb" className="mb-3 text-[13px] text-muted">
        <Link href="/" className="hover:text-ink">Kəşf</Link> / <span className="text-ink">Kateqoriyalar</span>
      </nav>
      <h1 className="h1">Bütün kateqoriyalar</h1>
      <p className="sub mt-2">Xidmət növünü seç, salonları gör.</p>
      {rows.length === 0 ? (
        <p className="mt-8 rounded-2xl border border-line bg-surface p-6 text-muted">Kateqoriyalar yüklənmədi. Bir az sonra yenidən yoxla.</p>
      ) : (
        <div className="mt-8 grid grid-cols-2 gap-3.5 sm:grid-cols-3 lg:grid-cols-4">
          {rows.map((c, i) => {
            const art = artOf(`${c.name} ${c.label}`);
            return (
              <Link key={c.name} href={`/search?category=${encodeURIComponent(c.name)}`} className={`cat c${(i % 4) + 1} text-ink transition hover:-translate-y-0.5`} style={{ height: 170 }}>
                {art
                  ? <img src={`/art/cat-${art}.webp`} alt="" />
                  : <span aria-hidden className="flex h-[72px] w-[72px] items-center justify-center rounded-full border-[3px] border-white bg-white text-[26px] font-extrabold text-vtext">{c.label.charAt(0).toUpperCase()}</span>}
                {c.label}
                {c.salonCount ? <span className="xs t-m b7" style={{ marginTop: -6 }}>{c.salonCount} salon</span> : null}
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}

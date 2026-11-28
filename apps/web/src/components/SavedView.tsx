"use client";

import Link from "next/link";
import { useLocale } from "next-intl";
import { useEffect, useState } from "react";

import { api, type Look, type PublicSalon, type SavedSalon } from "@/lib/api";
import { useSession } from "@/lib/session";
import { AccountShell } from "./account/AccountShell";
import { SalonCard } from "./SalonCard";
import { Tabs } from "./Tabs";

type Tab = "salons" | "looks";

/** A saved salon from the favorites row, in the shape the card reads (fields the list does not send stay empty). */
const favSalon = (f: SavedSalon): PublicSalon => ({
  id: f.businessId, logoUrl: null, slug: null, name: f.name, currency: null, businessAddress: f.address, latitude: null, longitude: null, minPrice: null,
  hasTeam: false, coverImageUrl: f.coverImageUrl, ratingAverage: f.ratingAverage, reviewCount: f.reviewCount, createdAt: null, recentBookings: 0, category: f.category,
  onlineBookingEnabled: false, verified: false, featured: false, discountPercent: null, discountEndsOn: null,
});

function Empty({ title, body, href, cta }: { title: string; body: string; href: string; cta: string }) {
  return (
    <div className="rounded-card bg-fill px-6 py-12 text-center">
      <b className="text-[17px]">{title}</b>
      <p className="sub mx-auto mt-1.5 max-w-sm">{body}</p>
      <Link href={href} className="mt-5 inline-flex h-11 items-center rounded-full bg-violet px-6 text-[14.5px] font-bold text-white">{cta}</Link>
    </div>
  );
}

/** /me/saved: a normal account page. Salonlar / Görünüşlər tabs live inside the content column. */
export function SavedView() {
  const locale = useLocale();
  const { token } = useSession();
  const [tab, setTab] = useState<Tab>("salons");
  const [salons, setSalons] = useState<PublicSalon[] | null>(null);
  const [looks, setLooks] = useState<Look[] | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    if (!token) return;
    let live = true;
    // The list comes from the favorites rows themselves (name, address, cover), matched to the public list when it has more.
    Promise.all([api.myFavorites(token), api.salons().catch(() => [] as PublicSalon[])])
      .then(([favs, all]) => { if (live) setSalons(favs.map((f) => all.find((s) => String(s.id) === String(f.businessId)) ?? favSalon(f))); })
      .catch(() => { if (live) { setSalons([]); setFailed(true); } });
    api.savedLooks(token).then((p) => { if (live) setLooks(p.items); }).catch(() => { if (live) setLooks([]); });
    return () => { live = false; };
  }, [token]);
  const count = (l: unknown[] | null) => (l ? ` · ${l.length}` : "");
  return (
    <AccountShell active="/me/saved" title="Saxlanılanlar">
      <Tabs<Tab> className="mb-5" value={tab} onChange={setTab} tabs={[{ id: "salons", label: `Salonlar${count(salons)}` }, { id: "looks", label: `Görünüşlər${count(looks)}` }]} />
      {failed && <p role="alert" className="mb-4 text-[14px] font-semibold" style={{ color: "#e83e63" }}>Saxlanılanlar yüklənmədi. Səhifəni yeniləyin.</p>}
      {tab === "salons" && (
        salons === null ? <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3">{[0, 1, 2].map((i) => <div key={i} className="aspect-[4/3] animate-pulse rounded-card bg-fill" />)}</div>
        : salons.length === 0 ? <Empty title="Hələ salon saxlamamısınız" body="Bəyəndiyiniz salonları ürək işarəsi ilə saxlayın, burada tapın." href="/search" cta="Salon tap" />
        : <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3 [&>a]:w-full">{salons.map((s) => <SalonCard key={s.id} salon={s} locale={locale} saved />)}</div>
      )}
      {tab === "looks" && (
        looks === null ? <div className="grid grid-cols-2 gap-4 md:grid-cols-3">{[0, 1, 2].map((i) => <div key={i} className="aspect-[3/4] animate-pulse rounded-card bg-fill" />)}</div>
        : looks.length === 0 ? <Empty title="Hələ görünüş saxlamamısınız" body="Ilham verən görünüşləri saxlayın, sonra bir toxunuşla rezerv edin." href="/looks" cta="Görünüşlərə bax" />
        : <div className="grid grid-cols-2 gap-4 md:grid-cols-3">{looks.map((l) => (
            <Link key={l.id} href={`/salon/${l.salonSlug ?? l.salonId}`} className="group relative block aspect-[3/4] overflow-hidden rounded-card bg-fill shadow-photo">
              <img src={l.photoUrl} alt={l.title ?? l.salonName} loading="lazy" className="h-full w-full object-cover transition duration-500 group-hover:scale-[1.04]" />
              <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/75 via-black/30 to-transparent p-3.5 pt-12 text-white">
                {l.title && <p className="line-clamp-2 text-[14.5px] font-extrabold leading-tight">{l.title}</p>}
                <p className="mt-0.5 truncate text-[12px] opacity-90">{l.salonName}</p>
              </div>
            </Link>))}</div>
      )}
    </AccountShell>
  );
}

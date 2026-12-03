import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { SalonView } from "@/components/SalonView";
import { api, ApiError, salonPath, type BusinessHoursItem, type PublicSalonProfile } from "@/lib/api";
import { JsonLd, pageMeta, SITE } from "@/lib/seo";
import { realCover } from "@/lib/format";

export const dynamic = "force-dynamic";

const load = async (slug: string) => {
  try { return await api.salonProfile(decodeURIComponent(slug)); } catch (e) {
    if (e instanceof ApiError && e.status === 404) return null;
    throw e;
  }
};

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const p = await load((await params).slug).catch(() => null);
  if (!p) return { title: "booqi" };
  const place = [p.city, p.businessAddress].filter(Boolean).join(", ");
  const fallback = `${p.name}${place ? ` — ${place}` : ""}. Xidmətlər, qiymətlər, rəylər və boş vaxtlar: booqi ilə onlayn yazıl, ödəniş salonda.`;
  return pageMeta({
    title: `${p.name}${p.city ? ` — ${p.city}` : ""} | booqi`,
    description: clip((p.about || fallback).replace(/\s+/g, " ").trim(), 160),
    path: salonPath({ id: p.id, slug: p.slug }),
    image: realCover(p.coverImageUrl),
  });
}

const clip = (t: string, n: number) => (t.length <= n ? t : `${t.slice(0, n - 1).replace(/\s+\S*$/, "")}…`);

/** schema.org subtype from the salon's category key; the generic parent when unsure. */
const ldType = (c: string | null) => {
  const k = (c ?? "").toLowerCase();
  if (/barb|hair|saç|bərbər/.test(k)) return "HairSalon";
  if (/nail|dırnaq/.test(k)) return "NailSalon";
  if (/spa|massage|masaj/.test(k)) return "DaySpa";
  if (/beauty|brow|lash|qaş|kirpik|gözəllik/.test(k)) return "BeautySalon";
  return "HealthAndBeautyBusiness";
};

/** LocalBusiness for search engines: only fields the salon really has; rating only with real reviews. */
function salonLd(p: PublicSalonProfile, hours: BusinessHoursItem[]) {
  const url = `${SITE}${salonPath({ id: p.id, slug: p.slug })}`;
  const az = p.timezone === "Asia/Baku" || p.currency === "AZN";
  const open = hours.filter((h) => h.isOpen && h.openTime && h.closeTime);
  const img = [realCover(p.coverImageUrl), ...p.photos].filter((x): x is string => !!x).slice(0, 5);
  return {
    "@context": "https://schema.org",
    "@type": ldType(p.category),
    "@id": `${url}#business`,
    name: p.name,
    url,
    ...(img.length ? { image: img } : {}),
    ...(p.logoUrl ? { logo: p.logoUrl } : {}),
    ...(p.about ? { description: clip(p.about.replace(/\s+/g, " ").trim(), 300) } : {}),
    ...(p.phone ? { telephone: p.phone } : {}),
    ...(p.businessAddress || p.city
      ? { address: { "@type": "PostalAddress", ...(p.businessAddress ? { streetAddress: p.businessAddress } : {}), ...(p.city ? { addressLocality: p.city } : {}), ...(az ? { addressCountry: "AZ" } : {}) } }
      : {}),
    ...(p.latitude != null && p.longitude != null ? { geo: { "@type": "GeoCoordinates", latitude: p.latitude, longitude: p.longitude } } : {}),
    ...(open.length
      ? { openingHoursSpecification: open.map((h) => ({ "@type": "OpeningHoursSpecification", dayOfWeek: `https://schema.org/${h.dayOfWeek.charAt(0)}${h.dayOfWeek.slice(1).toLowerCase()}`, opens: h.openTime!.slice(0, 5), closes: h.closeTime!.slice(0, 5) })) }
      : {}),
    ...(p.currency ? { currenciesAccepted: p.currency } : {}),
    ...(p.ratingAverage != null && p.ratingAverage > 0 && (p.reviewCount ?? 0) > 0
      ? { aggregateRating: { "@type": "AggregateRating", ratingValue: Math.round(p.ratingAverage * 10) / 10, reviewCount: p.reviewCount, bestRating: 5, worstRating: 1 } }
      : {}),
  };
}

export default async function SalonPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const profile = await load(slug);
  if (!profile) notFound();
  const [portfolio0, hours, gallery] = await Promise.all([api.salonPortfolio(profile.id), api.businessHours(profile.id), api.salonGallery(profile.id)]);
  const portfolio = [...gallery, ...portfolio0];
  return <><JsonLd data={salonLd(profile, hours)} /><SalonView profile={profile} portfolio={portfolio} hours={hours} /></>;
}

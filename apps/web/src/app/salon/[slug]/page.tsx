import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { SalonView } from "@/components/SalonView";
import { api, ApiError } from "@/lib/api";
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
  const img = realCover(p.coverImageUrl);
  return {
    title: p.name,
    description: (p.about || `${p.name} — ${p.category ?? ""} ${p.city ?? ""}`).slice(0, 160),
    openGraph: { title: p.name, images: img ? [img] : undefined },
    alternates: { canonical: `/salon/${p.slug ?? p.id}` },
  };
}

export default async function SalonPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const profile = await load(slug);
  if (!profile) notFound();
  const [portfolio0, hours, gallery] = await Promise.all([api.salonPortfolio(profile.id), api.businessHours(profile.id), api.salonGallery(profile.id)]);
  const portfolio = [...gallery, ...portfolio0];
  return <SalonView profile={profile} portfolio={portfolio} hours={hours} />;
}

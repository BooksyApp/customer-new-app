import { notFound } from "next/navigation";

import { BookingFlow } from "@/components/BookingFlow";
import { api, ApiError } from "@/lib/api";

export const dynamic = "force-dynamic";
export const metadata = { title: "Rezerv", robots: { index: false } };

export default async function BookingPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const profile = await api.salonProfile(decodeURIComponent(id)).catch((e) => { if (e instanceof ApiError && e.status === 404) return null; throw e; });
  if (!profile || !profile.onlineBookingEnabled) notFound();
  return <BookingFlow profile={profile} />;
}

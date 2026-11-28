import { BookingDetailView } from "@/components/BookingDetailView";
import { SpecPage } from "@/components/SpecPage";
import desktop from "@/spec-html/W13.desktop.html";
import mobile from "@/spec-html/W13.mobile.html";

export const metadata = { title: "Rezerv", robots: { index: false } };
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  // A visit that is over or cancelled keeps the spec frame (W13 -> W29), filled by src/lib/spec/bookings.ts
  return <BookingDetailView id={id} past={<SpecPage id="W13" desktop={desktop} mobile={mobile} />} />;
}

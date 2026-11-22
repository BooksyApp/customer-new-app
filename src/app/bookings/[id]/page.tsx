import { BookingDetail } from "@/components/BookingDetail";

export const metadata = { title: "Rezerv", robots: { index: false } };
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  return <BookingDetail id={(await params).id} />;
}

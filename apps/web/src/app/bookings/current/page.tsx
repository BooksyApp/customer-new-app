import { BookingDetailView } from "@/components/BookingDetailView";
import { SpecPage } from "@/components/SpecPage";
import desktop from "@/spec-html/W13.desktop.html";
import mobile from "@/spec-html/W13.mobile.html";

export const metadata = { title: "Rezerv", robots: { index: false } };
export default function Page() {
  return <BookingDetailView id="current" past={<SpecPage id="W13" desktop={desktop} mobile={mobile} />} />;
}

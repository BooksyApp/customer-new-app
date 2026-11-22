import { SpecPageS as SpecPage } from "@/components/SpecPageServer";
import desktop from "@/spec-html/W02.desktop.html";
import mobile from "@/spec-html/W04.mobile.html";

export const metadata = { title: "Saxlanılanlar", robots: { index: false } };
export default function Page() {
  return <SpecPage id="SAVED" desktop={desktop} mobile={mobile} />;
}

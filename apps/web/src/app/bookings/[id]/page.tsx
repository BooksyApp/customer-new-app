import { SpecPage } from "@/components/SpecPage";
import desktop from "@/spec-html/W13.desktop.html";
import mobile from "@/spec-html/W13.mobile.html";

export const metadata = { title: "Rezerv" };
export default function Page() {
  return <SpecPage id="W13" desktop={desktop} mobile={mobile} />;
}

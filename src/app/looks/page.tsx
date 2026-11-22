import { SpecPage } from "@/components/SpecPage";
import desktop from "@/spec-html/W02.desktop.html";
import mobile from "@/spec-html/W02.mobile.html";

export const metadata = { title: "Görünüşlər" };
export default function Page() {
  return <SpecPage id="W02" desktop={desktop} mobile={mobile} />;
}

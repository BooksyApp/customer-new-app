import { SpecPage } from "@/components/SpecPage";
import desktop from "@/spec-html/W12.desktop.html";
import mobile from "@/spec-html/W12.mobile.html";

export const metadata = { title: "Rezervlər" };
export default function Page() {
  return <SpecPage id="W12" desktop={desktop} mobile={mobile} />;
}

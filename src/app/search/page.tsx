import { SpecPage } from "@/components/SpecPage";
import desktop from "@/spec-html/W04.desktop.html";
import mobile from "@/spec-html/W04.mobile.html";

export const metadata = { title: "Axtar" };
export default function Page() {
  return <SpecPage id="W04" desktop={desktop} mobile={mobile} />;
}

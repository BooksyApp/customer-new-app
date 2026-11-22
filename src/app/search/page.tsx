import { PrefetchSalons } from "@/components/PrefetchSalons";
import { SpecPage } from "@/components/SpecPage";
import desktop from "@/spec-html/W04.desktop.html";
import mobile from "@/spec-html/W04.mobile.html";

export const metadata = { title: "Axtar" };
export const dynamic = "force-dynamic";
export default function Page() {
  return <><PrefetchSalons /><SpecPage id="W04" desktop={desktop} mobile={mobile} /></>;
}

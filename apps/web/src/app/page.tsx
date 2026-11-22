import { PrefetchSalons } from "@/components/PrefetchSalons";
import { SpecPageS as SpecPage } from "@/components/SpecPageServer";
import desktop from "@/spec-html/W01.desktop.html";
import mobile from "@/spec-html/W01.mobile.html";

export const dynamic = "force-dynamic";
export default function Home() {
  return <><PrefetchSalons /><SpecPage id="W01" desktop={desktop} mobile={mobile} /></>;
}

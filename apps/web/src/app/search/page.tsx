import { pageMeta } from "@/lib/seo";
import { PrefetchSalons } from "@/components/PrefetchSalons";
import { SpecPageS as SpecPage } from "@/components/SpecPageServer";
import desktop from "@/spec-html/W04.desktop.html";
import mobile from "@/spec-html/W04.mobile.html";

export const metadata = pageMeta({
  title: "Bakıda salon, bərbər və spa axtar | booqi",
  description: "Yaxınlıqdakı salonları xidmətə, qiymətə, reytinqə və boş vaxta görə süz. Saç, dırnaq, qaş, masaj və spa üçün uyğun yeri tap, onlayn yazıl.",
  path: "/search",
});
export const dynamic = "force-dynamic";
export default function Page() {
  return <><PrefetchSalons /><SpecPage id="W04" desktop={desktop} mobile={mobile} /></>;
}

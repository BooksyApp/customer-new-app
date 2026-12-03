import { pageMeta } from "@/lib/seo";
import { SpecPageS as SpecPage } from "@/components/SpecPageServer";
import desktop from "@/spec-html/W22.desktop.html";
import mobile from "@/spec-html/W22.mobile.html";

export const metadata = pageMeta({
  title: "Salonlar üçün booqi — onlayn yazılış və idarəetmə paneli",
  description: "Salonunu booqi-yə əlavə et: onlayn yazılış, təqvim, işçilər, müştəri bazası və kassa bir paneldə. Yeni müştərilər səni booqi-də axtararkən tapsın.",
  path: "/for-business",
});
export default function Page() {
  return <SpecPage id="W22" desktop={desktop} mobile={mobile} />;
}

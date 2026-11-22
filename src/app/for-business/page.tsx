import { SpecPageS as SpecPage } from "@/components/SpecPageServer";
import desktop from "@/spec-html/W22.desktop.html";
import mobile from "@/spec-html/W22.mobile.html";

export const metadata = { title: "Biznes üçün" };
export default function Page() {
  return <SpecPage id="W22" desktop={desktop} mobile={mobile} />;
}

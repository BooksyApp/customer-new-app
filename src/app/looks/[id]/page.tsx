import { SpecPageS as SpecPage } from "@/components/SpecPageServer";
import desktop from "@/spec-html/W03.desktop.html";
import mobile from "@/spec-html/W03.mobile.html";

export const metadata = { title: "Görünüş" };
export default function Page() {
  return <SpecPage id="W03" desktop={desktop} mobile={mobile} />;
}

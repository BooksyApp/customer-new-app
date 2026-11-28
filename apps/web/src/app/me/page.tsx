import { SpecPageS as SpecPage } from "@/components/SpecPageServer";
import { SpecSidebar } from "@/components/account/SpecSidebar";
import desktop from "@/spec-html/W14.desktop.html";
import mobile from "@/spec-html/W14.mobile.html";

export const metadata = { title: "Mən" };
export default function Page() {
  return <><SpecPage id="W14" desktop={desktop} mobile={mobile} /><SpecSidebar active="/me" /></>;
}

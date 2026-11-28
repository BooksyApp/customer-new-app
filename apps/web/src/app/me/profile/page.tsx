import { MePage } from "@/components/MePage";
import desktop from "@/spec-html/W30.desktop.html";
import mobile from "@/spec-html/W30.mobile.html";

export const metadata = { title: "Şəxsi məlumatlar", robots: { index: false } };
export default function Page() {
  return <MePage active="/me/profile" id="W30" desktop={desktop} mobile={mobile} />;
}

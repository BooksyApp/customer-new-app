import { RouteGate } from "@/components/FlagsRoot";
import { MePage } from "@/components/MePage";
import desktop from "@/spec-html/W35.desktop.html";
import mobile from "@/spec-html/W35.mobile.html";

export const metadata = { title: "Dəvət et", robots: { index: false } };
export default function Page() {
  return <RouteGate flag="platform_referral"><MePage active="/me/invite" id="W35" desktop={desktop} mobile={mobile} /></RouteGate>;
}

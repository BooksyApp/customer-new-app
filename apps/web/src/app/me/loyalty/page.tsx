import { RouteGate } from "@/components/FlagsRoot";
import { MePage } from "@/components/MePage";
import desktop from "@/spec-html/W34.desktop.html";
import mobile from "@/spec-html/W34.mobile.html";

export const metadata = { title: "Sadiqlik", robots: { index: false } };
export default function Page() {
  return <RouteGate flag="loyalty_cards"><MePage active="/me/loyalty" id="W34" desktop={desktop} mobile={mobile} /></RouteGate>;
}

import { RouteGate } from "@/components/FlagsRoot";
import { SpecPageS as SpecPage } from "@/components/SpecPageServer";
import desktop from "@/spec-html/W15.desktop.html";
import mobile from "@/spec-html/W15.mobile.html";

export const metadata = { title: "Hədiyyə kartı" };
export default function Page() {
  return <RouteGate flag="gift_cards"><SpecPage id="W15" desktop={desktop} mobile={mobile} /></RouteGate>;
}

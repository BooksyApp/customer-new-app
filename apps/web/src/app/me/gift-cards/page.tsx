import { RouteGate } from "@/components/FlagsRoot";
import { MePage } from "@/components/MePage";
import desktop from "@/spec-html/W33.desktop.html";
import mobile from "@/spec-html/W33.mobile.html";

export const metadata = { title: "Hədiyyə kartlarım", robots: { index: false } };
export default function Page() {
  return <RouteGate flag="gift_cards"><MePage active="/me/gift-cards" id="W33" desktop={desktop} mobile={mobile} /></RouteGate>;
}

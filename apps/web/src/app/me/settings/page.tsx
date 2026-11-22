import { MePage } from "@/components/MePage";
import desktop from "@/spec-html/W31.desktop.html";
import mobile from "@/spec-html/W31.mobile.html";

export const metadata = { title: "Ayarlar", robots: { index: false } };
export default function Page() {
  return <MePage id="W31" desktop={desktop} mobile={mobile} />;
}

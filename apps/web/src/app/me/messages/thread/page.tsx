import { MePage } from "@/components/MePage";
import desktop from "@/spec-html/W36.desktop.html";
import mobile from "@/spec-html/W36.mobile2.html";

export const metadata = { title: "Mesajlar", robots: { index: false } };
export default function Page() {
  return <MePage id="W36" desktop={desktop} mobile={mobile} />;
}

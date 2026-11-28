import { MePage } from "@/components/MePage";
import desktop from "@/spec-html/W32.desktop.html";
import mobile from "@/spec-html/W32.mobile.html";

export const metadata = { title: "Ödənişlər", robots: { index: false } };
export default function Page() {
  return <MePage active="/me/payments" id="W32" desktop={desktop} mobile={mobile} />;
}

import { MePage } from "@/components/MePage";
import desktop from "@/spec-html/W37.desktop.html";
import mobile from "@/spec-html/W37.mobile.html";

export const metadata = { title: "Dəstək", robots: { index: false } };
export default function Page() {
  return <MePage active="/me/support" id="W37" desktop={desktop} mobile={mobile} />;
}

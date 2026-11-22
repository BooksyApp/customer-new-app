import { SpecPage } from "@/components/SpecPage";
import desktop from "@/spec-html/W01.desktop.html";
import mobile from "@/spec-html/W01.mobile.html";

export default function Home() {
  return <SpecPage id="W01" desktop={desktop} mobile={mobile} />;
}

import { SpecPage } from "@/components/SpecPage";
import desktop from "@/spec-html/W21.desktop.html";
import mobile from "@/spec-html/W21.mobile.html";

/** W21: no blame; the way back is search and the categories. The frame draws its own header and tab bar. */
export default function NotFound() {
  return <div className="spec-over"><SpecPage id="W21" desktop={desktop} mobile={mobile} /></div>;
}

import { SpecPage } from "./SpecPage";
import { MeHydrate } from "./MeHydrate";
import { SpecSidebar } from "./account/SpecSidebar";

/** Hide the frame's sample text until the account's own data (or an honest empty state) is in; 4s safety net so a failed hydrate never leaves a blank page. */
const CSS = `[data-slot]:not([data-ready]),[data-f]:not([data-ready]),[data-w=name]:not([data-ready]){visibility:hidden;animation:meshow 0s 4s forwards}@keyframes meshow{to{visibility:visible}}`;

export function MePage({ id, desktop, mobile, active }: { id: string; desktop: string; mobile: string; active: string }) {
  return (<><style>{CSS}</style><SpecPage id={id} desktop={desktop} mobile={mobile} /><MeHydrate id={id} /><SpecSidebar active={active} /></>);
}

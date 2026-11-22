/** Server-only: both frames per page id, for the lazy other-frame route (/api/frame). */
import W01d from "@/spec-html/W01.desktop.html";
import W01m from "@/spec-html/W01.mobile.html";
import W02d from "@/spec-html/W02.desktop.html";
import W02m from "@/spec-html/W02.mobile.html";
import W03d from "@/spec-html/W03.desktop.html";
import W03m from "@/spec-html/W03.mobile.html";
import W04d from "@/spec-html/W04.desktop.html";
import W04m from "@/spec-html/W04.mobile.html";
import W05d from "@/spec-html/W05.desktop.html";
import W05m from "@/spec-html/W05.mobile.html";
import W14d from "@/spec-html/W14.desktop.html";
import W14m from "@/spec-html/W14.mobile.html";
import W15d from "@/spec-html/W15.desktop.html";
import W15m from "@/spec-html/W15.mobile.html";
import W22d from "@/spec-html/W22.desktop.html";
import W22m from "@/spec-html/W22.mobile.html";
export const FRAMES: Record<string, [string, string]> = {
  W01: [W01d, W01m],
  W02: [W02d, W02m],
  W03: [W03d, W03m],
  W04: [W04d, W04m],
  W05: [W05d, W05m],
  W14: [W14d, W14m],
  W15: [W15d, W15m],
  W22: [W22d, W22m],
  SAVED: [W02d, W02m],
};

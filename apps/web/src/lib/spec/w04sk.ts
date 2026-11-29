/**
 * Loading veil of the search page (frame W04). The frame's own markup is the design with sample salons, sample counts and a
 * drawn sample map; none of it may be seen. This content-shaped frosted skeleton is appended inside the frame and covers it
 * (CSS in styles/skeleton.css) until the first real results were rendered (`data-live` on the frame root, set by live.ts).
 * It is plain static markup with no text, so it is identical on the server and in the client-side /spec-frame fill.
 */
const b = (w: string | number, h: string | number, extra = "") => `<i class="sk" style="width:${typeof w === "number" ? `${w}px` : w};height:${typeof h === "number" ? `${h}px` : h};${extra}"></i>`;
const card = (r = 20) => `<div style="display:block"><i class="sk" style="width:100%;aspect-ratio:4/3;border-radius:${r}px"></i><div style="padding:12px 4px 0;display:grid;gap:8px">${b("62%", 15, "border-radius:7px")}${b("42%", 12, "border-radius:6px")}</div></div>`;

export function w04Veil(mobile: boolean): string {
  if (mobile) {
    return `<div class="w04sk w04sk-m sk-stage" aria-hidden="true"><div style="padding:6px 16px 0;display:flex;align-items:center;gap:8px">${b(40, 40, "border-radius:50%")}${b("100%", 46, "border-radius:999px;flex:1")}</div><div style="padding:12px 16px 0;display:flex;gap:8px;overflow:hidden">${[78, 92, 84, 96].map((w) => b(w, 36, "border-radius:999px")).join("")}</div><div style="padding:16px 16px 0;display:grid;gap:18px">${b("34%", 16, "border-radius:7px")}${card(22)}${card(22)}</div></div>`;
  }
  return `<div class="w04sk w04sk-d sk-stage" aria-hidden="true"><div style="padding:18px 80px;border-bottom:1px solid var(--line)"><div style="display:flex;gap:12px;align-items:center">${b(340, 52, "border-radius:999px")}${[74, 82, 92, 112, 86, 104].map((w) => b(w, 38, "border-radius:999px")).join("")}</div></div><div style="display:grid;grid-template-columns:740px 1fr;align-items:start"><div style="padding:22px 24px 0 80px">${b(150, 18, "border-radius:7px;margin-bottom:18px")}<div style="display:grid;grid-template-columns:1fr 1fr;gap:18px">${card()}${card()}${card()}${card()}</div></div>${b("100%", "calc(100% - 0px)", "border-radius:0;min-height:calc(100vh - 165px);height:calc(100vh - 165px)")}</div></div>`;
}

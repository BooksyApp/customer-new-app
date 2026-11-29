import { headers } from "next/headers";

import { skeletonize } from "@/lib/spec/skeleton";
import { w04Veil } from "@/lib/spec/w04sk";
import { FrameLazy } from "./FrameLazy";
import { SpecHtml } from "./SpecHtml";
import { SpecHydrate } from "./SpecHydrate";
import { SpecReady } from "./SpecReady";

const FIXED = new Set(["W04", "W16", "W17"]);

/**
 * Like SpecPage but the server sends ONE frame: Sec-CH-UA-Mobile (else the UA) picks it. The twin wrapper is an empty
 * shell that FrameLazy fills from /api/frame only if the viewport crosses 900px. Markup/classes of the frame are untouched.
 */
export async function SpecPageS({ desktop, mobile, id }: { desktop: string; mobile: string; id: string }) {
  const h = await headers();
  const ch = h.get("sec-ch-ua-mobile");
  const isM = ch ? ch === "?1" : /Mobi|Android|iPhone|iPod/i.test(h.get("user-agent") ?? "");
  const minh = /^<!--minh:(\d+)-->/.exec(desktop)?.[1];
  const sk = /^(W(0[1-9]|1\d|2[0-2])|SAVED)$/.test(id);
  const pend = sk ? { "data-pending": "1" } : {};
  const dStyle = minh ? (FIXED.has(id) ? { height: Number(minh) } : { minHeight: Number(minh) }) : undefined;
  const pick = (s: string, m: boolean) => (sk ? skeletonize(s) + (id === "W04" ? w04Veil(m) : "") : s);
  return (
    <>
      <div className="dsk"><SpecHtml className="site" data-spec={id} {...pend} {...(isM ? { "data-lazy": "d" } : {})} style={dStyle} html={isM ? "" : pick(desktop, false)} /></div>
      <div className="mob"><SpecHtml className="mw prod lv" data-spec={id} {...pend} {...(isM ? {} : { "data-lazy": "m" })} html={isM ? pick(mobile, true) : ""} /></div>
      <FrameLazy id={id} />
      <SpecHydrate id={id} />
      {sk && <SpecReady wait />}
    </>
  );
}

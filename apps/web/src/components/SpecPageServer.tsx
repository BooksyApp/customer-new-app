import { headers } from "next/headers";

import { skeletonize } from "@/lib/spec/skeleton";
import { FrameLazy } from "./FrameLazy";
import { SpecHydrate } from "./SpecHydrate";
import { SpecReady } from "./SpecReady";

const FIXED = new Set(["W04", "W16", "W17"]);
const raw = new Map<string, { __html: string }>();
const html = (s: string) => { let o = raw.get(s); if (!o) { o = { __html: s }; raw.set(s, o); } return o; };
const EMPTY = { __html: "" };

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
  const pick = (s: string) => (sk ? skeletonize(s) : s);
  return (
    <>
      <div className="dsk"><div className="site" data-spec={id} {...pend} {...(isM ? { "data-lazy": "d" } : {})} style={dStyle} dangerouslySetInnerHTML={isM ? EMPTY : html(pick(desktop))} /></div>
      <div className="mob"><div className="mw prod lv" data-spec={id} {...pend} {...(isM ? {} : { "data-lazy": "m" })} dangerouslySetInnerHTML={isM ? html(pick(mobile)) : EMPTY} /></div>
      <FrameLazy id={id} />
      <SpecHydrate id={id} />
      {sk && <SpecReady wait />}
    </>
  );
}

import { skeletonize } from "@/lib/spec/skeleton";
import { SpecHydrate } from "./SpecHydrate";
import { SpecReady } from "./SpecReady";

/** Frames whose inner blocks size themselves with height:100% need the spec height itself. */
const FIXED = new Set(["W04", "W16", "W17"]);

/**
 * React 19 re-applies dangerouslySetInnerHTML whenever the prop OBJECT changes (not the string), which wiped the
 * restored text and the inputs of every stateful frame (sign-in, booking steps). One stable object per HTML string.
 */
const raw = new Map<string, { __html: string }>();
const html = (s: string) => { let o = raw.get(s); if (!o) { o = { __html: s }; raw.set(s, o); } return o; };

/** Renders the spec's own frame HTML (src/spec-html) unchanged: desktop below 900px hidden, mobile above hidden (glue.css). */
export function SpecPage({ desktop, mobile, id, plain }: { desktop: string; mobile: string; id?: string; plain?: boolean }) {
  const minh = /^<!--minh:(\d+)-->/.exec(desktop)?.[1];
  const sk = !!id && /^(W(0[1-9]|1\d|2[0-2])|SAVED)$/.test(id);
  const d = sk ? skeletonize(desktop) : desktop, m = sk ? skeletonize(mobile) : mobile;
  const pend = sk ? { "data-pending": "1" } : {};
  return (
    <>
      <div className="dsk"><div className="site" data-spec={id} {...pend} style={minh ? (FIXED.has(id ?? "") ? { height: Number(minh) } : { minHeight: Number(minh) }) : undefined} dangerouslySetInnerHTML={html(d)} /></div>
      <div className="mob"><div className="mw prod lv" data-spec={id} {...pend} dangerouslySetInnerHTML={html(m)} /></div>
      {id && !plain && <SpecHydrate id={id} />}
      {sk && <SpecReady wait={!plain} />}
    </>
  );
}

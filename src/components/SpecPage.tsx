import { SpecHydrate } from "./SpecHydrate";

/** Frames whose inner blocks size themselves with height:100% need the spec height itself. */
const FIXED = new Set(["W04", "W16", "W17"]);

/** Renders the spec's own frame HTML (src/spec-html) unchanged: desktop below 900px hidden, mobile above hidden (glue.css). */
export function SpecPage({ desktop, mobile, id, plain }: { desktop: string; mobile: string; id?: string; plain?: boolean }) {
  const minh = /^<!--minh:(\d+)-->/.exec(desktop)?.[1];
  return (
    <>
      <div className="dsk"><div className="site" data-spec={id} style={minh ? (FIXED.has(id ?? "") ? { height: Number(minh) } : { minHeight: Number(minh) }) : undefined} dangerouslySetInnerHTML={{ __html: desktop }} /></div>
      <div className="mob"><div className="mw prod lv" data-spec={id} dangerouslySetInnerHTML={{ __html: mobile }} /></div>
      {id && !plain && <SpecHydrate id={id} />}
    </>
  );
}

/** Renders the spec's own frame HTML (src/spec-html) unchanged: desktop below 900px hidden, mobile above hidden (glue.css). */
export function SpecPage({ desktop, mobile, id }: { desktop: string; mobile: string; id?: string }) {
  return (
    <>
      <div className="dsk"><div className="site" data-spec={id} dangerouslySetInnerHTML={{ __html: desktop }} /></div>
      <div className="mob"><div className="mw prod lv" data-spec={id} dangerouslySetInnerHTML={{ __html: mobile }} /></div>
    </>
  );
}

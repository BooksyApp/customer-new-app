"use client";

import { useMemo, type CSSProperties } from "react";

/**
 * The element that carries a spec frame's markup. It is a CLIENT component on purpose: SpecPage / SpecPageS are server
 * components, and every RSC refresh (a link to the URL you are already on, router.refresh) delivers a NEW
 * `{ __html }` object, which React 19 treats as a change and re-applies with innerHTML. That wiped the hydrated
 * frame (live name, counters, cards) back to the design's sample data while the hydrators, whose effect inputs had not
 * changed, never ran again. Here the object is memoised on the string's VALUE, so identical markup is never re-injected.
 */
export function SpecHtml({ html, style, ...rest }: { html: string; className?: string; style?: CSSProperties; [k: `data-${string}`]: string | undefined }) {
  const inner = useMemo(() => ({ __html: html }), [html]);
  return <div {...rest} style={style} dangerouslySetInnerHTML={inner} />;
}

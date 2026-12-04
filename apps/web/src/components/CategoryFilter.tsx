"use client";

import { useState } from "react";

/**
 * The only client part of /categories: hides tiles (rendered on the server) whose words do not match.
 * Tiles carry data-k (lower-case words), groups data-g; the empty note is #cat-empty.
 */
export function CategoryFilter({ target }: { target: string }) {
  const [q, setQ] = useState("");
  const apply = (v: string) => {
    setQ(v);
    const root = document.getElementById(target);
    if (!root) return;
    const n = v.trim().toLocaleLowerCase("az");
    let any = false;
    root.querySelectorAll<HTMLElement>("[data-g]").forEach((g) => {
      let shown = 0;
      g.querySelectorAll<HTMLElement>("[data-k]").forEach((t) => {
        const ok = !n || (t.dataset.k ?? "").includes(n);
        t.hidden = !ok;
        if (ok) shown += 1;
      });
      g.hidden = shown === 0;
      if (shown) any = true;
    });
    const empty = document.getElementById("cat-empty");
    if (empty) empty.hidden = any;
  };
  return (
    <div className="relative">
      <svg aria-hidden width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-muted"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
      <input
        type="search" value={q} onChange={(e) => apply(e.target.value)}
        placeholder="Axtar: məsələn, manikür" aria-label="Kateqoriya axtar" aria-controls={target}
        className="h-12 w-full rounded-full border border-line bg-surface pl-11 pr-4 text-[15px] font-semibold text-ink shadow-card outline-none transition placeholder:font-medium placeholder:text-muted focus:border-violet focus-visible:ring-2 focus-visible:ring-vsoft"
      />
    </div>
  );
}

"use client";

import { useLayoutEffect, useState } from "react";
import { createPortal } from "react-dom";

import { AccountSidebar } from "./AccountSidebar";

/**
 * Spec frames (/me, gift cards, loyalty, invite, profile, payments, support) carry their own sample sidebar in the first
 * grid column. This swaps that column's content for the shared AccountSidebar (a portal), so every /me page shows the
 * identical profile card and nav. Re-runs when a frame's markup is re-injected or filled in later (FrameLazy).
 */
export function SpecSidebar({ active }: { active: string }) {
  const [hosts, setHosts] = useState<HTMLElement[]>([]);
  useLayoutEffect(() => {
    const roots = () => Array.from(document.querySelectorAll<HTMLElement>(".dsk [data-spec]"));
    const find = () => {
      const next: HTMLElement[] = [];
      for (const r of roots()) {
        const col = r.querySelector<HTMLElement>(".ct .g12 > div:first-child");
        if (!col) continue;
        if (!col.hasAttribute("data-acct-side")) { col.innerHTML = ""; col.setAttribute("data-acct-side", ""); }
        next.push(col);
      }
      setHosts((old) => (old.length === next.length && old.every((h, i) => h === next[i]) ? old : next));
    };
    find();
    const mo = new MutationObserver(find);
    roots().forEach((r) => mo.observe(r, { childList: true }));
    const again = () => window.setTimeout(find, 0);
    window.addEventListener("booqi:reinject", again);
    window.addEventListener("booqi:frame", again);
    return () => { mo.disconnect(); window.removeEventListener("booqi:reinject", again); window.removeEventListener("booqi:frame", again); };
  }, []);
  return <>{hosts.map((h) => createPortal(<AccountSidebar active={active} />, h))}</>;
}

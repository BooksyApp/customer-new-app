"use client";

import { useEffect } from "react";

import { restore } from "@/lib/spec/skeleton";

/** Fills the empty twin frame from /spec-frame when (and only when) the viewport is on its side of 900px. */
export function FrameLazy({ id }: { id: string }) {
  useEffect(() => {
    const mq = window.matchMedia("(max-width:899px)"); let ac: AbortController | null = null;
    const fill = () => {
      const side = mq.matches ? "m" : "d";
      const root = document.querySelector<HTMLElement>(`[data-spec="${id}"][data-lazy="${side}"]`);
      if (!root) return;
      ac?.abort(); ac = new AbortController();
      fetch(`/spec-frame?id=${id}&v=${side}`, { signal: ac.signal }).then((r) => (r.ok ? r.text() : Promise.reject())).then((t) => {
        root.innerHTML = t; root.removeAttribute("data-lazy"); restore(root);
        window.dispatchEvent(new Event("booqi:frame"));
      }).catch(() => {});
    };
    fill(); mq.addEventListener("change", fill);
    return () => { mq.removeEventListener("change", fill); ac?.abort(); };
  }, [id]);
  return null;
}

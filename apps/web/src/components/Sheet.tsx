"use client";

import { useEffect, useRef, type ReactNode } from "react";

import { Icon } from "./Icon";

/** Bottom sheet on phones, centred dialog from md. Esc and scrim close; focus returns to the opener. */
export function Sheet({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const prev = document.activeElement as HTMLElement | null;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    ref.current?.focus();
    return () => { document.removeEventListener("keydown", onKey); document.body.style.overflow = ""; prev?.focus(); };
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-[70] flex items-end justify-center md:items-center" role="dialog" aria-modal="true" aria-label={title}>
      <div className="absolute inset-0 bg-[rgba(29,23,48,.45)] backdrop-blur-[3px]" onClick={onClose} />
      <div ref={ref} tabIndex={-1} className="relative max-h-[90dvh] w-full overflow-y-auto rounded-t-[28px] bg-surface p-5 pb-8 shadow-photo outline-none md:max-w-lg md:rounded-[28px] md:p-7">
        <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-line md:hidden" />
        <div className="mb-4 flex items-center justify-between gap-3">
          <h2 className="text-[20px] font-extrabold">{title}</h2>
          <button type="button" aria-label="×" onClick={onClose} className="flex h-9 w-9 items-center justify-center rounded-full bg-fill"><Icon n="x" s={18} /></button>
        </div>
        {children}
      </div>
    </div>
  );
}

"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

/**
 * Panel under an anchor element (desktop) or a bottom sheet (phones). Closes on Escape and on a press outside of it and its anchor.
 * Portalled to <body> so frames with overflow:hidden never clip it.
 */
export function Floating({ anchor, onClose, title, children, width = 360, wide, focus = true }: { anchor: HTMLElement | null; onClose: () => void; title?: string; children: React.ReactNode; width?: number; wide?: boolean; focus?: boolean }) {
  const box = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<{ left: number; top: number; w: number } | null>(null);
  const [phone, setPhone] = useState(false);
  useLayoutEffect(() => {
    const calc = () => {
      const ph = window.innerWidth < 900; setPhone(ph);
      if (!anchor) return;
      const r = anchor.getBoundingClientRect(); const w = Math.min(wide ? Math.max(width, r.width) : width, window.innerWidth - 24);
      setPos({ left: Math.max(12, Math.min(r.left + (wide ? 0 : 0), window.innerWidth - w - 12)), top: r.bottom + 8, w: wide ? Math.max(w, Math.min(r.width, 720)) : w });
    };
    calc(); window.addEventListener("resize", calc); window.addEventListener("scroll", calc, true);
    return () => { window.removeEventListener("resize", calc); window.removeEventListener("scroll", calc, true); };
  }, [anchor, width, wide]);
  useEffect(() => {
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") { e.stopPropagation(); onClose(); anchor?.focus?.(); } };
    const down = (e: Event) => { const t = e.target as Node; if (box.current?.contains(t) || anchor?.contains(t)) return; onClose(); };
    document.addEventListener("keydown", key); document.addEventListener("pointerdown", down, true);
    const prev = document.body.style.overflow; if (window.innerWidth < 900) document.body.style.overflow = "hidden";
    return () => { document.removeEventListener("keydown", key); document.removeEventListener("pointerdown", down, true); document.body.style.overflow = prev; };
  }, [anchor, onClose]);
  useEffect(() => { if (focus || window.innerWidth < 900) box.current?.querySelector<HTMLElement>("input,button:not([disabled]),[tabindex='0']")?.focus({ preventScroll: true }); // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  if (typeof document === "undefined") return null;
  const dim = phone ? <div aria-hidden onClick={onClose} style={{ position: "fixed", inset: 0, zIndex: 499, background: "rgba(20,15,35,.45)" }} /> : null;
  const style: React.CSSProperties = phone
    ? { position: "fixed", left: 0, right: 0, bottom: 0, zIndex: 500, maxHeight: "86dvh", overflow: "auto", borderRadius: "24px 24px 0 0", padding: "18px 18px max(18px,env(safe-area-inset-bottom))", background: "var(--surface,#fff)", color: "var(--ink)", boxShadow: "0 -10px 40px rgba(20,15,35,.25)" }
    : { position: "fixed", left: pos?.left ?? 0, top: pos?.top ?? 0, width: pos?.w ?? width, zIndex: 500, maxHeight: `calc(100dvh - ${(pos?.top ?? 0) + 16}px)`, overflow: "auto", borderRadius: 22, padding: 18, background: "var(--surface,#fff)", color: "var(--ink)", boxShadow: "0 24px 60px -12px rgba(29,23,48,.35), 0 0 0 1px var(--line)", visibility: pos ? "visible" : "hidden" };
  return createPortal(<>{dim}<div ref={box} role="dialog" aria-label={title} style={style}>
    {phone && <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 10 }}><b style={{ fontSize: 18 }}>{title}</b><button type="button" aria-label="Bağla" onClick={onClose} className="circ" style={{ width: 36, height: 36, border: 0, cursor: "pointer" }}>✕</button></div>}
    {children}</div></>, document.body);
}

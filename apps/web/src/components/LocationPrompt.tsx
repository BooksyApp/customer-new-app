"use client";

import { usePathname } from "next/navigation";
import { useCallback, useEffect, useState } from "react";

import { nearestCity } from "@/lib/cities";
import { writeSearch } from "@/lib/search-state";
import { geoSupported, getAnswer, requestPos, restorePos, setAnswer } from "@/lib/user-location";

const BOT = /bot|crawl|spider|slurp|lighthouse|prerender|preview|facebookexternalhit/i;

/**
 * One friendly question about location, once per browser (answer remembered 30 days), only on the home page and /search.
 * Only "İcazə ver" reaches the browser's own prompt. The position stays in this tab (memory/sessionStorage); the server only ever sees it as the nearby-search parameters.
 */
export function LocationPrompt() {
  const path = usePathname();
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const eligible = path === "/" || path === "/search";

  useEffect(() => { if (eligible) void restorePos(); }, [eligible]);
  useEffect(() => {
    if (!eligible || BOT.test(navigator.userAgent) || !geoSupported() || getAnswer()) return;
    const t = setTimeout(() => setShow(true), 1400);
    return () => clearTimeout(t);
  }, [eligible]);
  const dismiss = useCallback(() => { setAnswer("dismissed"); setShow(false); }, []);
  useEffect(() => {
    if (!show) return;
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") dismiss(); };
    document.addEventListener("keydown", key); return () => document.removeEventListener("keydown", key);
  }, [show, dismiss]);

  const allow = async () => {
    setBusy(true); setMsg("Məkan axtarılır…");
    const p = await requestPos();
    setBusy(false);
    if (!p) { setAnswer("denied"); setMsg("Məkan icazəsi verilmədi. İstəsəniz brauzer ayarlarından aça bilərsiniz."); setTimeout(() => setShow(false), 3500); return; }
    setAnswer("granted"); setShow(false);
    if (location.pathname === "/search") { const c = nearestCity(p); writeSearch({ near: true, ...(c ? { city: c.id } : {}) }); }
  };
  if (!eligible || !show) return null;
  return (
    <>
      <style>{`.loc-card button:focus-visible{outline:2px solid #6f52ed;outline-offset:2px}.loc-card{left:12px;right:12px;bottom:calc(env(safe-area-inset-bottom) + 84px)}@media(min-width:900px){.loc-card{right:auto;left:24px;bottom:24px;width:380px}}`}</style>
      <div className="loc-card" role="dialog" aria-label="Məkan icazəsi" style={{ position: "fixed", zIndex: 400, background: "var(--surface, #fff)", color: "var(--ink)", borderRadius: 20, padding: "16px 18px", boxShadow: "0 12px 40px rgba(29,23,48,.22)", border: "1px solid var(--line, rgba(0,0,0,.08))" }}>
        <div style={{ display: "flex", gap: 12 }}>
          <span aria-hidden style={{ flex: "none", width: 38, height: 38, borderRadius: 12, background: "var(--vsoft)", color: "var(--vtext)", display: "flex", alignItems: "center", justifyContent: "center" }}><svg className="ic" aria-hidden style={{ width: 20, height: 20 }}><use href="#i-locate" /></svg></span>
          <div style={{ minWidth: 0 }}>
            <b style={{ display: "block", fontSize: 16, lineHeight: 1.3 }}>Sizə yaxın salonları göstərək?</b>
            <p style={{ margin: "4px 0 0", fontSize: 13.5, lineHeight: 1.45, color: "var(--muted)" }}>Məkanınızı yalnız yaxın salonları tapmaq üçün istifadə edirik.</p>
          </div>
        </div>
        <p role="status" aria-live="polite" style={{ margin: msg ? "8px 0 0" : 0, fontSize: 13, color: "var(--muted)" }}>{msg}</p>
        <div style={{ display: "flex", gap: 8, marginTop: 12, justifyContent: "flex-end" }}>
          <button type="button" onClick={dismiss} disabled={busy} style={{ height: 40, padding: "0 16px", border: 0, borderRadius: 999, background: "var(--fill)", color: "var(--ink)", font: "inherit", fontSize: 14, fontWeight: 700, cursor: "pointer" }}>İndi yox</button>
          <button type="button" onClick={() => void allow()} disabled={busy} style={{ height: 40, padding: "0 18px", border: 0, borderRadius: 999, background: "#6f52ed", color: "#fff", font: "inherit", fontSize: 14, fontWeight: 800, cursor: "pointer" }}>İcazə ver</button>
        </div>
      </div>
    </>
  );
}

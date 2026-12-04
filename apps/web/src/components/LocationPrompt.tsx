"use client";

import { usePathname } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { createPortal } from "react-dom";

import { nearestCity } from "@/lib/cities";
import { writeSearch } from "@/lib/search-state";
import { geoSupported, getAnswer, requestPos, restorePos, setAnswer } from "@/lib/user-location";

const BOT = /bot|crawl|spider|slurp|lighthouse|prerender|preview|facebookexternalhit/i;

const shown = (el: Element | null) => !!el && el.getBoundingClientRect().width > 0;
/**
 * The block of the page column (a child of .ct on desktop, .mb on phones) that holds the visible search box: the
 * card goes right under it, in the page flow, so it never sits on top of a row (it used to float over the campaigns).
 */
function anchorBlock(tight: boolean): HTMLElement | null {
  const input = Array.from(document.querySelectorAll<HTMLInputElement>("main input")).find((i) => shown(i) && !i.closest(".hd,.mhd,[role=dialog],.loc-card"));
  // Tightest spot first: right under the search bar (and its filter chips) inside the hero, so the card is never
  // pushed down by the hero's tall photo column.
  const bar = input?.closest<HTMLElement>(".srch") ?? null;
  if (tight && bar && bar.parentElement?.closest(".ct,.mb")) {
    const next = bar.nextElementSibling as HTMLElement | null;
    const tight = next && next.matches(".chips") && shown(next) ? next : bar;
    if (shown(tight)) return tight;
  }
  let b: HTMLElement | null = input ?? null;
  while (b?.parentElement && !b.parentElement.matches(".ct,.mb,main")) b = b.parentElement;
  return b?.parentElement?.matches(".ct,.mb") ? b : null;
}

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
  /** The in-flow spot under the search box; null = none on this page (a small toast stands in), undefined = not looked yet. */
  const [host, setHost] = useState<HTMLElement | null | undefined>(undefined);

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

  // The spec frames hydrate and may re-render after mount: keep (re)placing the spot while the card is up.
  useEffect(() => {
    if (!eligible || !show) return;
    let cur: HTMLElement | null = null;
    const place = () => {
      if (cur?.isConnected && shown(cur.parentElement)) return;
      cur?.remove(); cur = null;
      const b = anchorBlock(path === "/");
      if (b) { cur = document.createElement("div"); cur.setAttribute("data-loc-host", ""); b.after(cur); }
      setHost(cur);
    };
    place();
    const t = setInterval(place, 700);
    return () => { clearInterval(t); cur?.remove(); setHost(undefined); };
  }, [eligible, show, path]);

  const allow = async () => {
    setBusy(true); setMsg("Məkan axtarılır…");
    const p = await requestPos();
    setBusy(false);
    if (!p) { setAnswer("denied"); setMsg("Məkan icazəsi verilmədi. İstəsəniz brauzer ayarlarından aça bilərsiniz."); setTimeout(() => setShow(false), 3500); return; }
    setAnswer("granted"); setShow(false);
    if (location.pathname === "/search") { const c = nearestCity(p); writeSearch({ near: true, ...(c ? { city: c.id } : {}) }); }
  };
  if (!eligible || !show) return null;
  // In the page flow under the search box; a small toast above the tab bar only while that spot is not there (yet).
  const card = (
    <div className={`loc-card ${host ? "in" : "fl"}`} role="region" aria-label="Məkan icazəsi">
      <style>{`.loc-card{background:var(--surface,#fff);color:var(--ink);border:1px solid var(--line,rgba(0,0,0,.08));border-radius:18px;padding:12px 12px 12px 14px;display:flex;align-items:center;gap:12px}.loc-card.in{margin:14px 0 0;box-shadow:0 1px 2px rgba(29,23,48,.04)}@media(min-width:900px){.loc-card.in{max-width:560px;margin-top:18px}}.loc-card.fl{position:fixed;z-index:400;left:12px;right:12px;bottom:calc(env(safe-area-inset-bottom) + 84px);box-shadow:0 12px 40px rgba(29,23,48,.22)}@media(min-width:900px){.loc-card.fl{right:auto;left:24px;bottom:24px;width:420px}}.loc-card button:focus-visible{outline:2px solid #6f52ed;outline-offset:2px}.loc-card .lc-x{flex:none;width:32px;height:32px;border:0;border-radius:999px;background:transparent;color:var(--muted);cursor:pointer;display:flex;align-items:center;justify-content:center}`}</style>
      <span aria-hidden style={{ flex: "none", width: 36, height: 36, borderRadius: 12, background: "var(--vsoft)", color: "var(--vtext)", display: "flex", alignItems: "center", justifyContent: "center" }}><svg className="ic" aria-hidden style={{ width: 19, height: 19 }}><use href="#i-locate" /></svg></span>
      <div style={{ minWidth: 0, flex: 1 }}>
        <b style={{ display: "block", fontSize: 14.5, lineHeight: 1.3 }}>Sizə yaxın salonları göstərək?</b>
        <p role="status" aria-live="polite" style={{ margin: "2px 0 0", fontSize: 12.5, lineHeight: 1.4, color: "var(--muted)" }}>{msg || "Məkan yalnız yaxın salonları tapmaq üçündür."}</p>
      </div>
      <button type="button" onClick={() => void allow()} disabled={busy} style={{ flex: "none", height: 36, padding: "0 14px", border: 0, borderRadius: 999, background: "#6f52ed", color: "#fff", font: "inherit", fontSize: 13.5, fontWeight: 800, cursor: "pointer" }}>İcazə ver</button>
      <button type="button" className="lc-x" onClick={dismiss} disabled={busy} aria-label="İndi yox" title="İndi yox"><svg className="ic" aria-hidden style={{ width: 16, height: 16 }}><use href="#i-x" /></svg></button>
    </div>
  );
  if (host === undefined) return null;
  return host ? createPortal(card, host) : card;
}


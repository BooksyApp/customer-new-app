"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";

import { api, salonPath, type PublicSalon } from "@/lib/api";
import { realCover } from "@/lib/format";
import { CITIES, cityById, nearestCity } from "@/lib/cities";
import { buildSearch, dateLabel } from "@/lib/search-state";
import { SERVICE_CATS } from "@/lib/service-cats";
import { getUserPos, HINT, requestPos } from "@/lib/user-location";
import { loadSalons } from "@/lib/spec/live";
import { DatePicker } from "./DatePicker";
import { Floating } from "./Floating";

type Zone = "" | "what" | "where" | "when";
type Loc = { kind: "" | "near" | "city"; city?: string };
const DEFAULT_LABEL = CITIES.length === 1 ? CITIES[0].name : "Bütün şəhərlər";
const locLabel = (l: Loc) => (l.kind === "near" ? "Mənim yerim" : l.kind === "city" ? cityById(l.city ?? "")?.name ?? DEFAULT_LABEL : DEFAULT_LABEL);
const bar = () => Array.from(document.querySelectorAll<HTMLElement>('[data-spec="W01"] .srch')).find((b) => b.getClientRects().length > 0) ?? null;
const rowBtn = (on = false): React.CSSProperties => ({ display: "flex", width: "100%", alignItems: "center", gap: 12, padding: "10px 10px", border: 0, borderRadius: 14, background: on ? "var(--vsoft)" : "transparent", color: on ? "var(--vtext)" : "var(--ink)", fontFamily: "inherit", fontSize: 15, fontWeight: 600, cursor: "pointer", textAlign: "left" });
const H = ({ children }: { children: React.ReactNode }) => <div style={{ fontSize: 12, fontWeight: 800, letterSpacing: ".04em", textTransform: "uppercase", color: "var(--muted)", margin: "6px 4px 8px" }}>{children}</div>;

/**
 * The home page's search box (the spec frame's `.srch`) opens three panels under itself, Fresha style:
 * what (categories + live salon suggestions), where (my location / cities), when (calendar). Phones get a bottom sheet.
 * The frame's markup stays; clicks are taken over here (window capture phase runs before the frame's own handlers).
 */
export function HomeSearchLayer() {
  const router = useRouter();
  const [zone, setZone] = useState<Zone>("");
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  const [q, setQ] = useState(""); const [date, setDate] = useState(""); const [loc, setLoc] = useState<Loc>({ kind: "" });
  const [note, setNote] = useState("");
  const [salons, setSalons] = useState<PublicSalon[]>([]);
  const [cats, setCats] = useState<{ name: string; label: string }[]>([]);
  const st = useRef({ q, date, loc }); st.current = { q, date, loc };
  useEffect(() => { void loadSalons().then(setSalons).catch(() => {}); api.categories("az").then((r) => setCats(r.map((c) => ({ name: c.name, label: c.label || c.name })))); }, []);
  const toWhen = () => { setAnchor(bar()?.querySelectorAll<HTMLElement>(".seg")[1] ?? anchor); setZone("when"); };
  const close = useCallback(() => setZone(""), []);
  const submit = useCallback((patch: Partial<{ q: string; cat: string }> = {}) => {
    const { q: qq, date: d, loc: l } = st.current;
    setZone(""); router.push(buildSearch({ q: patch.cat ? "" : qq, cat: patch.cat, date: d, near: l.kind === "near", city: l.kind === "city" ? l.city : l.kind === "near" ? getUserPos() && nearestCity(getUserPos()!)?.id || "" : "" }));
  }, [router]);
  // capture-phase takeover of the frame's search box
  useEffect(() => {
    const open = (z: Zone, el: HTMLElement) => { setAnchor(el); setZone((cur) => (cur === z && z !== "what" ? "" : z)); };
    const inBar = (t: EventTarget | null) => { const b = bar(); return b && t instanceof Node && b.contains(t) ? b : null; };
    const click = (e: MouseEvent) => {
      const b = inBar(e.target); if (!b) return;
      const t = e.target as HTMLElement;
      e.stopPropagation(); e.preventDefault();
      if (t.closest(".go")) { submit(); return; }
      const seg = t.closest<HTMLElement>(".seg");
      if (seg) { const i = Array.from(b.querySelectorAll(".seg")).indexOf(seg); open(i === 0 ? "where" : "when", seg); return; }
      b.querySelector<HTMLInputElement>("input")?.focus(); open("what", b);
    };
    const focusin = (e: FocusEvent) => { const b = inBar(e.target); if (b && (e.target as HTMLElement).matches("input")) open("what", b); };
    const input = (e: Event) => { const b = inBar(e.target); if (b && (e.target as HTMLElement).matches("input")) { setQ((e.target as HTMLInputElement).value); open("what", b); } };
    const key = (e: KeyboardEvent) => {
      const b = inBar(e.target); if (!b) return; const t = e.target as HTMLElement;
      if (t.matches("input") && e.key === "Enter") { e.stopPropagation(); e.preventDefault(); submit(); }
      else if (t.matches("input") && e.key === "ArrowDown") { e.preventDefault(); document.querySelector<HTMLElement>("[data-home-panel] button")?.focus(); }
      else if (t.closest(".seg") && (e.key === "Enter" || e.key === " ")) { e.stopPropagation(); e.preventDefault(); t.closest<HTMLElement>(".seg")!.click(); }
    };
    window.addEventListener("click", click, true); window.addEventListener("focusin", focusin); window.addEventListener("input", input, true); window.addEventListener("keydown", key, true);
    return () => { window.removeEventListener("click", click, true); window.removeEventListener("focusin", focusin); window.removeEventListener("input", input, true); window.removeEventListener("keydown", key, true); };
  }, [submit]);
  // segment labels + a11y, re-applied while the frame hydrates
  useEffect(() => {
    const paint = () => {
      const b = bar(); if (!b) return;
      b.querySelectorAll<HTMLElement>(".seg").forEach((seg, i) => {
        seg.removeAttribute("data-act"); seg.setAttribute("tabindex", "0"); seg.setAttribute("role", "button"); seg.setAttribute("aria-haspopup", "dialog"); seg.style.cursor = "pointer";
        const sp = seg.querySelector("span"); const tn = sp && Array.from(sp.childNodes).filter((n) => n.nodeType === 3).pop();
        const label = i === 0 ? locLabel(loc) : date ? dateLabel(date) : "İstənilən vaxt";
        if (tn && tn.textContent !== label) tn.textContent = label;
      });
      const go = b.querySelector<HTMLElement>(".go"); if (go) { go.setAttribute("role", "button"); go.setAttribute("tabindex", "0"); go.setAttribute("aria-label", "Axtar"); go.removeAttribute("data-act"); }
    };
    paint(); const t = setInterval(paint, 700); return () => clearInterval(t);
  }, [loc, date]);

  const needle = q.trim().toLowerCase();
  const hits = (needle ? salons.filter((s) => `${s.name} ${s.category ?? ""} ${s.city ?? ""}`.toLowerCase().includes(needle)) : [...salons].sort((a, b) => (b.ratingAverage ?? 0) - (a.ratingAverage ?? 0) || b.reviewCount - a.reviewCount)).slice(0, needle ? 5 : 3);
  const catHits = (needle ? SERVICE_CATS.filter((c) => c.label.toLocaleLowerCase("az").includes(needle)) : SERVICE_CATS).map((c) => ({ name: c.id, label: c.label }));
  const phone = typeof window !== "undefined" && window.innerWidth < 900;
  const locate = () => {
    setNote("Məkan axtarılır…");
    void requestPos().then((p) => { if (p) { setNote(""); setLoc({ kind: "near" }); toWhen(); } else setNote(HINT); });
  };
  const thumb = (s: PublicSalon) => { const c = realCover(s.coverImageUrl) ?? realCover(s.logoUrl); return c ? <img src={c} alt="" style={{ width: 44, height: 44, borderRadius: 12, objectFit: "cover", flex: "none" }} /> : <span style={{ width: 44, height: 44, borderRadius: 12, background: "var(--vsoft)", color: "var(--vtext)", display: "flex", alignItems: "center", justifyContent: "center", fontWeight: 800, flex: "none" }}>{s.name.trim()[0]?.toUpperCase()}</span>; };
  if (!zone) return null;
  return (
    <Floating anchor={anchor} onClose={close} width={zone === "when" ? 340 : zone === "where" ? 340 : 560} wide={zone === "what"} focus={zone !== "what"} title={zone === "what" ? "Nə axtarırsınız?" : zone === "where" ? "Harada?" : "Nə vaxt?"}>
      <div data-home-panel>
        {zone === "what" && <>
          {phone && <input autoFocus value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") submit(); }} placeholder="Xidmət, salon və ya görünüş" aria-label="Axtar" style={{ width: "100%", height: 48, borderRadius: 999, border: 0, padding: "0 18px", margin: "0 0 12px", background: "var(--fill)", color: "var(--ink)", fontFamily: "inherit", fontSize: 16, outline: "none" }} />}
          {phone && <div style={{ display: "flex", gap: 8, margin: "0 0 10px" }}>
            <button type="button" className="chip" style={{ border: 0, flex: 1, minWidth: 0, justifyContent: "flex-start", fontFamily: "inherit", padding: "0 14px", cursor: "pointer" }} onClick={() => setZone("where")}><svg className="ic" aria-hidden><use href="#i-pin" /></svg><span className="ell">{locLabel(loc)}</span></button>
            <button type="button" className="chip" style={{ border: 0, flex: 1, minWidth: 0, justifyContent: "flex-start", fontFamily: "inherit", padding: "0 14px", cursor: "pointer" }} onClick={() => setZone("when")}><svg className="ic" aria-hidden><use href="#i-clock" /></svg><span className="ell">{date ? dateLabel(date) : "İstənilən vaxt"}</span></button>
          </div>}
          <H>Nə axtarırsınız?</H>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginBottom: 12 }}>
            {catHits.map((c) => <button type="button" key={c.name} className="chip" style={{ border: 0, cursor: "pointer", fontFamily: "inherit", padding: "0 15px" }} onClick={() => submit({ cat: c.name })}>{c.label}</button>)}
            {!catHits.length && <span className="sm t-m" style={{ color: "var(--muted)", padding: "0 4px" }}>Uyğun kateqoriya yoxdur</span>}
          </div>
          {needle && <button type="button" style={rowBtn()} onClick={() => submit()}><svg className="ic" aria-hidden style={{ width: 20, height: 20 }}><use href="#i-search" /></svg><span>«{q.trim()}» üçün axtar</span></button>}
          {hits.length > 0 && <><H>{needle ? "Salonlar" : "Məşhur salonlar"}</H>
            {hits.map((s) => <button type="button" key={s.id} style={rowBtn()} onClick={() => { setZone(""); router.push(salonPath(s)); }}>{thumb(s)}<span style={{ minWidth: 0, flex: 1 }}><b style={{ display: "block", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{s.name}</b><span style={{ fontSize: 13, fontWeight: 500, color: "var(--muted)" }}>{[s.city, cats.find((c) => c.name === s.category)?.label ?? s.category].filter(Boolean).join(" · ")}</span></span>{s.ratingAverage ? <span style={{ fontSize: 13, fontWeight: 800 }}>★ {s.ratingAverage.toFixed(1).replace(".", ",")}</span> : null}</button>)}</>}
        </>}
        {zone === "where" && <>
          <H>Harada?</H>
          <button type="button" style={rowBtn(loc.kind === "near")} onClick={locate}><svg className="ic" aria-hidden style={{ width: 20, height: 20 }}><use href="#i-locate" /></svg>Mənim yerim</button>
          {note && <p role="status" aria-live="polite" style={{ margin: "2px 10px 8px", fontSize: 13, color: "var(--muted)" }}>{note}</p>}
          <H>Şəhər</H>
          {CITIES.length > 1 && <button type="button" style={rowBtn(loc.kind === "")} onClick={() => { setLoc({ kind: "" }); toWhen(); }}><svg className="ic" aria-hidden style={{ width: 20, height: 20 }}><use href="#i-pin" /></svg>Bütün şəhərlər</button>}
          {CITIES.map((c) => <button type="button" key={c.id} style={rowBtn(CITIES.length === 1 ? loc.kind !== "near" : loc.kind === "city" && loc.city === c.id)} onClick={() => { setLoc({ kind: "city", city: c.id }); toWhen(); }}><svg className="ic" aria-hidden style={{ width: 20, height: 20 }}><use href="#i-pin" /></svg>{c.name}</button>)}
        </>}
        {zone === "when" && <>
          <DatePicker value={date} clearLabel="İstənilən vaxt" onChange={(d) => { setDate(d); setZone(""); }} />
        </>}
      </div>
    </Floating>
  );
}

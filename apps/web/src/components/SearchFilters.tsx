"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { createRoot, type Root } from "react-dom/client";

import type { PublicSalon } from "@/lib/api";
import { CITIES, cityById } from "@/lib/cities";
import { catLabelOf, SERVICE_CATS } from "@/lib/service-cats";
import { getUserPos, permState, requestPos } from "@/lib/user-location";
import { dateLabel, parseSearch, PRICE_PRESETS, SORTS, writeSearch, type SearchState } from "@/lib/search-state";
import { DatePicker } from "./DatePicker";
import { Floating } from "./Floating";

type Cat = { name: string; label: string };
type Src = { getAll: () => PublicSalon[] };

/** Live filter state: the URL, re-read after every popstate and after each results render. */
function useFilters(src: Src) {
  const [st, setSt] = useState<SearchState>(() => parseSearch(location.search));
  const [all, setAll] = useState<PublicSalon[]>(() => src.getAll());
  useEffect(() => {
    const h = () => { setSt(parseSearch(location.search)); setAll(src.getAll()); };
    window.addEventListener("popstate", h); window.addEventListener("booqi:search", h); h();
    return () => { window.removeEventListener("popstate", h); window.removeEventListener("booqi:search", h); };
  }, [src]);
  const cats: Cat[] = SERVICE_CATS.map((c) => ({ name: c.id, label: c.label }));
  const catLabel = catLabelOf;
  return { st, all, cats, catLabel, hasRatings: all.some((s) => (s.ratingAverage ?? 0) > 0) };
}
const priceLabel = (s: SearchState) => (s.pmin && s.pmax ? `${s.pmin} – ${s.pmax} ₼` : s.pmax ? `${s.pmax} ₼-dək` : s.pmin ? `${s.pmin} ₼+` : "");
const presetOf = (s: SearchState) => PRICE_PRESETS.find((p) => p[2] === s.pmin && p[3] === s.pmax)?.[0] ?? "x";
const row = (on: boolean): React.CSSProperties => ({ display: "flex", width: "100%", alignItems: "center", justifyContent: "space-between", gap: 8, padding: "12px 12px", border: 0, borderRadius: 14, background: on ? "var(--vsoft)" : "transparent", color: on ? "var(--vtext)" : "var(--ink)", font: "inherit", fontSize: 15, fontWeight: on ? 800 : 600, cursor: "pointer", textAlign: "left" });

export function FilterChips({ src }: { src: Src }) {
  const { st, cats, catLabel, hasRatings } = useFilters(src);
  const [open, setOpen] = useState<"" | "date" | "cat" | "city" | "price" | "sort">("");
  const [cq, setCq] = useState("");
  const refs = useRef<Record<string, HTMLButtonElement | null>>({});
  const close = useCallback(() => setOpen(""), []);
  const chip = (k: "date" | "cat" | "city" | "price" | "sort", label: string, active: boolean) => (
    <button type="button" key={k} ref={(e) => { refs.current[k] = e; }} className={`chip ${active ? "vo" : ""}`} aria-haspopup="dialog" aria-expanded={open === k} onClick={() => setOpen(open === k ? "" : k)} style={{ border: 0, cursor: "pointer", flex: "none", fontFamily: "inherit", padding: "0 15px" }}>
      {label}<svg className="ic" aria-hidden style={{ width: 14, height: 14 }}><use href="#i-chevd" /></svg>
    </button>
  );
  const toggle = (label: string, on: boolean, patch: Partial<SearchState>) => <button type="button" key={label} aria-pressed={on} className={`chip ${on ? "on" : ""}`} onClick={() => writeSearch(patch)} style={{ border: 0, cursor: "pointer", flex: "none", fontFamily: "inherit", padding: "0 15px" }}>{label}</button>;
  const nearToggle = async (on: boolean) => {
    if (!on && !getUserPos() && (await permState()) !== "denied") await requestPos(); // a click is a clear intent: the browser may ask now
    writeSearch({ near: !on });
  };
  const cityName = st.city ? cityById(st.city)?.name ?? st.city : CITIES.length === 1 ? CITIES[0].name : "";
  const cityList = CITIES.filter((c) => c.name.toLocaleLowerCase("az").includes(cq.trim().toLocaleLowerCase("az")));
  const pick = (patch: Partial<SearchState>) => { writeSearch(patch); close(); };
  return (
    <>
      {chip("date", st.date ? dateLabel(st.date) : "Tarix", !!st.date)}
      {chip("city", cityName ? `Şəhər: ${cityName}` : "Şəhər", !!st.city)}
      {cats.length > 0 && chip("cat", st.cat ? catLabel(st.cat) : "Xidmət", !!st.cat)}
      {chip("price", priceLabel(st) || "Qiymət", !!(st.pmin || st.pmax))}
      {hasRatings && toggle("★ 4,5+", st.rmin >= 4.5, { rmin: st.rmin >= 4.5 ? 0 : 4.5 })}
      {toggle("İndi açıqdır", st.open, { open: !st.open })}
      <button type="button" aria-pressed={st.near} className={`chip ${st.near ? "on" : ""}`} style={{ border: 0, cursor: "pointer", flex: "none", fontFamily: "inherit", padding: "0 15px" }} onClick={() => { void nearToggle(st.near); }}>Yaxında</button>
      {chip("sort", (st.sort && SORTS.find((x) => x[0] === st.sort)?.[1]) || "Sıralama", !!st.sort)}
      {open === "date" && <Floating anchor={refs.current.date} onClose={close} title="Nə vaxt?" width={340}><DatePicker value={st.date} clearLabel="Hər gün" onChange={(d) => pick({ date: d })} /></Floating>}
      {open === "city" && <Floating anchor={refs.current.city} onClose={close} title="Şəhər" width={300}>
        {CITIES.length > 5 && <input value={cq} onChange={(e) => setCq(e.target.value)} placeholder="Şəhər axtar" aria-label="Şəhər axtar" autoFocus style={{ width: "100%", height: 42, borderRadius: 999, border: 0, padding: "0 16px", margin: "0 0 8px", background: "var(--fill)", color: "var(--ink)", fontFamily: "inherit", fontSize: 16, outline: "none" }} />}
        <button type="button" style={row(!st.city)} onClick={() => pick({ city: "" })}>{CITIES.length === 1 ? `Bütün ${CITIES[0].name}` : "Bütün şəhərlər"}</button>
        {cityList.map((c) => <button type="button" key={c.id} style={row(st.city === c.id)} onClick={() => pick({ city: c.id })}>{c.name}</button>)}
        {!cityList.length && <p style={{ margin: "6px 10px", fontSize: 13.5, color: "var(--muted)" }}>Şəhər tapılmadı</p>}
      </Floating>}
      {open === "cat" && <Floating anchor={refs.current.cat} onClose={close} title="Xidmət" width={300} >
        <button type="button" style={row(!st.cat)} onClick={() => pick({ cat: "" })}>Hamısı</button>
        {cats.map((c) => <button type="button" key={c.name} style={row(st.cat.toLowerCase() === c.name.toLowerCase())} onClick={() => pick({ cat: c.name })}>{c.label}</button>)}
      </Floating>}
      {open === "price" && <Floating anchor={refs.current.price} onClose={close} title="Qiymət" width={280}>
        <p className="xs t-m" style={{ margin: "0 0 6px 4px", fontSize: 12.5, color: "var(--muted)" }}>Salonun başlanğıc qiyməti</p>
        {PRICE_PRESETS.map(([k, l, a, b]) => <button type="button" key={k || "all"} style={row(presetOf(st) === k || (k === "" && !st.pmin && !st.pmax))} onClick={() => pick({ pmin: a, pmax: b })}>{l}</button>)}
      </Floating>}
      {open === "sort" && <Floating anchor={refs.current.sort} onClose={close} title="Sıralama" width={260}>
        {SORTS.map(([k, l]) => <button type="button" key={k || "rel"} style={row(st.sort === k)} onClick={() => pick({ sort: k, near: k === "near" ? true : st.near })}>{l}</button>)}
      </Floating>}
    </>
  );
}

/** Removable chips for every active filter plus "Təmizlə". Renders nothing while no filter is on. */
export function ActiveFilters({ src }: { src: Src }) {
  const { st, catLabel } = useFilters(src);
  const items: [string, string, Partial<SearchState>][] = [];
  if (st.date) items.push(["date", dateLabel(st.date), { date: "" }]);
  if (st.cat) items.push(["cat", catLabel(st.cat), { cat: "" }]);
  if (st.pmin || st.pmax) items.push(["price", priceLabel(st), { pmin: 0, pmax: 0 }]);
  if (st.rmin) items.push(["rating", `★ ${String(st.rmin).replace(".", ",")}+`, { rmin: 0 }]);
  if (st.open) items.push(["open", "İndi açıqdır", { open: false }]);
  if (st.near) items.push(["near", "Yaxında", { near: false }]);
  if (st.city) items.push(["city", cityById(st.city)?.name ?? st.city, { city: "" }]);
  if (st.sort) items.push(["sort", SORTS.find((x) => x[0] === st.sort)?.[1] ?? st.sort, { sort: "" }]);
  if (!items.length) return null;
  return (
    <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 8, margin: "0 0 14px" }} aria-label="Aktiv filtrlər">
      {items.map(([k, l, patch]) => <button type="button" key={k} className="chip vo" style={{ height: 32, border: 0, cursor: "pointer", fontSize: 13, fontFamily: "inherit", padding: "0 12px" }} aria-label={`${l} filtrini sil`} onClick={() => writeSearch(patch)}>{l}<span aria-hidden style={{ marginLeft: 2, fontSize: 15, lineHeight: 1 }}>×</span></button>)}
      <button type="button" onClick={() => writeSearch({ date: "", cat: "", pmin: 0, pmax: 0, rmin: 0, open: false, near: false, sort: "", city: "" })} style={{ border: 0, background: "none", font: "inherit", fontSize: 13.5, fontWeight: 700, textDecoration: "underline", cursor: "pointer", color: "var(--ink)" }}>Təmizlə</button>
    </div>
  );
}

const roots = new WeakMap<Element, Root>();
/** Renders a React tree into a frame element, once per element (a re-injected frame brings new elements and mounts again). */
export function mountInto(el: HTMLElement, node: React.ReactNode) {
  let r = roots.get(el);
  if (!r) { r = createRoot(el); roots.set(el, r); }
  r.render(node);
}

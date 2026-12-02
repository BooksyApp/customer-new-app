"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";

import { api, type Look, type StoryRing } from "@/lib/api";
import { realCover } from "@/lib/format";
import { formatServicePrice } from "@booqi/shared/price";
import { lookBookUrl } from "@/lib/spec/live";
import { useSession } from "@/lib/session";

/** W27: full-screen salon stories. Opened with openStory(); items are the salon's approved looks (Stories v2 plugs in via itemsFor). */
export type OpenStory = { rings: StoryRing[]; index: number };
export const openStory = (d: OpenStory) => window.dispatchEvent(new CustomEvent("booqi:story", { detail: d }));
const SEEN = "booqi:story-seen";
const DUR = 5000;

type Item = { id: string; video?: boolean; photo: string; caption: string; tag: string; ago: string; look: Look | null };
let pool: Promise<Look[]> | null = null;
const allLooks = () => (pool ??= api.looks({ limit: 100 }).then((p) => p.items).catch(() => []));
const ago = (iso: string | null) => { if (!iso) return ""; const h = Math.floor((Date.now() - new Date(iso).getTime()) / 36e5); return h < 1 ? "indi" : h < 24 ? `${h} saat əvvəl` : `${Math.floor(h / 24)} gün əvvəl`; };

async function itemsFor(ring: StoryRing): Promise<Item[]> {
  if (ring.items?.length) return ring.items.map((x) => ({ id: x.id, video: x.kind === "VIDEO", photo: x.url, caption: x.caption ?? "", tag: "", ago: ago(x.createdAt), look: null }));
  const ls = (await allLooks()).filter((l) => l.salonId === ring.salonId).slice(0, 8);
  if (ls.length) return ls.map((l) => ({ id: l.id, photo: l.photoUrl, caption: l.title ?? "", tag: [l.serviceName, l.priceFrom != null ? formatServicePrice({ price: l.priceFrom, priceType: "FROM", currency: l.currency }, "az") : null].filter(Boolean).join(" · "), ago: ago(l.createdAt), look: l }));
  const c = realCover(ring.coverUrl);
  return c ? [{ id: `c${ring.salonId}`, photo: c, caption: "", tag: "", ago: "", look: null }] : [];
}

const Ic = ({ n, s = 20 }: { n: string; s?: number }) => <svg className="ic" style={{ width: s, height: s }} aria-hidden="true"><use href={`#i-${n}`} /></svg>;

export function StoryHost() {
  const router = useRouter();
  const { token } = useSession();
  const [st, setSt] = useState<OpenStory | null>(null);
  const [items, setItems] = useState<Item[]>([]);
  const [i, setI] = useState(0);
  const [p, setP] = useState(0);
  const [drag, setDrag] = useState(0);
  const [liked, setLiked] = useState<Set<string>>(() => new Set((typeof sessionStorage !== "undefined" ? (() => { try { return JSON.parse(sessionStorage.getItem("booqi:story-liked") ?? "[]") as string[]; } catch { return []; } })() : [])));
  const [pop, setPop] = useState(0);
  const [dur, setDur] = useState(DUR);
  const seenIds = useRef(new Set<string>());
  const hold = useRef(false);
  const y0 = useRef<number | null>(null);
  const ring = st?.rings[st.index];

  const close = useCallback(() => { setSt(null); setDrag(0); }, []);
  const go = useCallback((d: number) => {
    setP(0);
    setI((n) => { const nx = n + d; if (nx >= 0 && nx < items.length) return nx; if (nx < 0) return 0;
      setSt((s) => { if (!s) return s; const ri = s.index + 1; if (ri >= s.rings.length) { setTimeout(close, 0); return s; } return { ...s, index: ri }; }); return 0; });
  }, [items.length, close]);

  useEffect(() => { const h = (e: Event) => { setI(0); setP(0); setSt((e as CustomEvent<OpenStory>).detail); }; window.addEventListener("booqi:story", h); return () => window.removeEventListener("booqi:story", h); }, []);
  useEffect(() => {
    if (!ring) return;
    let live = true; setItems([]); setI(0); setP(0);
    void itemsFor(ring).then((x) => live && setItems(x));
    window.dispatchEvent(new CustomEvent(SEEN, { detail: ring.salonId }));
    if (token && !ring.items?.length) void api.storySeen(token, ring.salonId);
    return () => { live = false; };
  }, [ring, token]);
  useEffect(() => {
    if (!st || !items.length) return;
    let raf = 0, last = performance.now();
    const tick = (t: number) => { const dt = t - last; last = t; if (!hold.current) setP((v) => { const nv = v + dt / dur; if (nv >= 1) { go(1); return 0; } return nv; }); raf = requestAnimationFrame(tick); };
    raf = requestAnimationFrame(tick); return () => cancelAnimationFrame(raf);
  }, [st, items.length, go, dur]);
  const cur = items[i];
  useEffect(() => { setDur(DUR); if (token && cur && ring?.items?.length && !seenIds.current.has(cur.id)) { seenIds.current.add(cur.id); void api.storyV2Seen(token, cur.id); } }, [cur, token, ring]);
  useEffect(() => {
    if (!st) return;
    const k = (e: KeyboardEvent) => { if (e.key === "Escape") close(); else if (e.key === "ArrowRight") go(1); else if (e.key === "ArrowLeft") go(-1); else if (e.key === " ") { e.preventDefault(); hold.current = !hold.current; } };
    document.body.style.overflow = "hidden"; window.addEventListener("keydown", k);
    return () => { document.body.style.overflow = ""; window.removeEventListener("keydown", k); };
  }, [st, go, close]);

  if (!st || !ring) return null;
  const it = items[i];
  const prev = st.rings[st.index - 1], next = st.rings[st.index + 1];
  const book = () => { close(); router.push(it?.look ? lookBookUrl(it.look) : `/booking/${encodeURIComponent(ring.salonSlug || ring.salonId)}`); };
  const peek = (r: StoryRing | undefined, side: "l" | "r") => !r ? <span aria-hidden className="hidden lg:block" style={{ width: 250, flex: "none", [side === "l" ? "marginRight" : "marginLeft"]: -40 }} /> : (
    <button type="button" aria-label={r.name} onClick={() => setSt({ ...st, index: st.index + (side === "l" ? -1 : 1) })} className="hidden lg:flex" style={{ width: 250, height: 445, borderRadius: 22, overflow: "hidden", position: "relative", opacity: .5, transform: "scale(.92)", flex: "none", [side === "l" ? "marginRight" : "marginLeft"]: -40, alignItems: "center", justifyContent: "center", flexDirection: "column", gap: 8, color: "#fff", background: "#2a2538" }}>
      {realCover(r.coverUrl) && <img src={realCover(r.coverUrl)!} alt="" style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover" }} />}
      <span style={{ position: "absolute", inset: 0, background: "rgba(15,12,24,.45)" }} /><b style={{ position: "relative", fontSize: 14 }}>{r.name}</b>
    </button>);
  const glass = { background: "rgba(255,255,255,.2)", color: "#fff", boxShadow: "none" } as const;
  return (
    <div role="dialog" aria-modal="true" aria-label={ring.name} className="fixed inset-0 z-[80] flex items-center justify-center" style={{ background: "#0f0c18" }}
      onPointerDown={() => { hold.current = true; }} onPointerUp={() => { hold.current = false; }} onPointerCancel={() => { hold.current = false; }}>
      <div aria-hidden className="absolute inset-0" style={{ background: "rgba(0,0,0,.35)" }} onClick={close} />
      <button type="button" onClick={close} aria-label="Bağla" className="circ absolute right-4 top-4 hidden lg:flex" style={{ ...glass, width: 46, height: 46 }}><Ic n="x" /></button>
      <div className="relative flex items-center justify-center" style={{ gap: 28 }}>
        {peek(prev, "l")}
        <div className="relative w-screen overflow-hidden lg:w-[440px] lg:rounded-[26px]" style={{ height: "100dvh", maxHeight: 782, color: "#fff", background: "#2a2538", transform: `translateY(${drag}px) scale(${1 - Math.min(drag, 240) / 1800})`, transition: drag ? "none" : "transform .2s", borderRadius: drag ? 30 : undefined, touchAction: "pan-x" }}
          onTouchStart={(e) => { y0.current = e.touches[0].clientY; }} onTouchMove={(e) => { if (y0.current != null) setDrag(Math.max(0, e.touches[0].clientY - y0.current)); }} onTouchEnd={() => { if (drag > 90) close(); else setDrag(0); y0.current = null; }}>
          {it && (it.video
            ? <video key={it.id} src={it.photo} muted autoPlay playsInline onLoadedMetadata={(e) => { const d = e.currentTarget.duration; if (d && isFinite(d)) setDur(Math.min(30000, Math.max(3000, d * 1000))); }} style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover" }} />
            : <img src={it.photo} alt="" style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover" }} />)}
          <div style={{ position: "absolute", inset: 0, background: "linear-gradient(180deg,rgba(15,12,24,.55) 0%,rgba(15,12,24,0) 24%,rgba(15,12,24,0) 52%,rgba(15,12,24,.88) 100%)" }} />
          <button type="button" aria-label="Geri" onClick={() => go(-1)} style={{ position: "absolute", left: 0, top: 96, bottom: 170, width: "34%" }} />
          <button type="button" aria-label="İrəli" onClick={() => go(1)} style={{ position: "absolute", right: 0, top: 96, bottom: 170, width: "66%" }} />
          <div style={{ position: "absolute", left: 14, right: 14, top: "calc(12px + env(safe-area-inset-top))", pointerEvents: "none" }}>
            <div style={{ display: "flex", gap: 4 }}>{(items.length ? items : [0]).map((_, k) => <span key={k} style={{ flex: 1, height: 3, borderRadius: 3, background: "rgba(255,255,255,.35)", overflow: "hidden" }}><i style={{ display: "block", height: "100%", width: `${k < i ? 100 : k === i ? p * 100 : 0}%`, background: "#fff", borderRadius: 3 }} /></span>)}</div>
            <div className="row sp" style={{ marginTop: 10, pointerEvents: "auto" }}>
              <a href={`/salon/${ring.salonSlug || ring.salonId}`} className="row gap8" onClick={close}>
                <span className={`ring${ring.seenByMe ? " seen" : ""}`}>{realCover(ring.coverUrl) ? <img src={realCover(ring.coverUrl)!} alt="" style={{ width: 36, height: 36 }} /> : <span style={{ width: 36, height: 36 }}>{ring.name.charAt(0)}</span>}</span>
                <span><b style={{ fontSize: 14 }}>{ring.name}</b><div className="xs" style={{ opacity: .8, fontWeight: 600 }}>{it?.ago}</div></span>
              </a>
              <button type="button" onClick={close} aria-label="Bağla" style={{ color: "#fff", padding: 6 }}><Ic n="x" /></button>
            </div>
          </div>
          <div style={{ position: "absolute", left: 18, right: 18, bottom: "calc(18px + env(safe-area-inset-bottom))" }}>
            {it?.tag && <span className="mchip" style={{ background: "rgba(255,255,255,.2)", color: "#fff", height: 30, padding: "0 12px", fontSize: 13 }}>{it.tag}</span>}
            {it?.caption && <div style={{ fontSize: 17, fontWeight: 700, margin: "10px 0 14px", lineHeight: 1.3, textShadow: "0 1px 8px rgba(0,0,0,.35)" }}>{it.caption}</div>}
            <div className="row gap8" style={{ marginTop: it?.caption ? 0 : 14 }}>
              <button type="button" onClick={book} className="btn btn-v" style={{ flex: 1, height: 50 }}>Rezerv et</button>
              {it?.look && (() => { const lk = it.look!; const on = liked.has(lk.id); return <button type="button" aria-label={on ? "Bəyənməni geri götür" : "Bəyən"} aria-pressed={on} className={`circ${on ? " heart-on" : ""}`} key={`${lk.id}-${pop}`} style={{ ...glass, width: 50, height: 50, color: on ? "#ff4d79" : undefined }}
                onClick={() => { if (!token) { router.push(`/signin?next=${encodeURIComponent(location.pathname + location.search)}`); return; } const was = on; setLiked((x) => { const n = new Set(x); if (was) n.delete(lk.id); else n.add(lk.id); try { sessionStorage.setItem("booqi:story-liked", JSON.stringify([...n])); } catch { /* private mode */ } return n; }); setPop((v) => v + 1);
                  void api.likeLook(token, lk.id, was).catch(() => { setLiked((x) => { const n = new Set(x); if (was) n.add(lk.id); else n.delete(lk.id); return n; }); }); }}><svg className={`ic${on ? " icf" : ""}`} style={{ width: 20, height: 20 }} aria-hidden="true"><use href="#i-heart" /></svg></button>; })()}
            </div>
          </div>
        </div>
        {peek(next, "r")}
      </div>
    </div>
  );
}

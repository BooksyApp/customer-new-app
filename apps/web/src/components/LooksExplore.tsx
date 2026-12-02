"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";

import { api, type Look, type StoryRing } from "@/lib/api";
import { salonLooks } from "@/lib/api-looks";
import { realCover } from "@/lib/format";
import { formatServicePrice } from "@booqi/shared/price";
import { useSession } from "@/lib/session";
import { lookBookUrl } from "@/lib/spec/live";
import "@/styles/looks-explore.css";
import { Icon } from "./Icon";
import { openStory } from "./StoryViewer";

/* ---------------------------------------------------------------- helpers */

const CATS: { label: string; words: string[] }[] = [
  { label: "Saç", words: ["saç", "hair", "kəsim", "boya", "fön", "keratin", "bərbər", "barber"] },
  { label: "Dırnaq", words: ["dırnaq", "nail", "manik", "pedik"] },
  { label: "Makiyaj", words: ["makiyaj", "makeup", "make-up"] },
  { label: "Qaş və kirpik", words: ["qaş", "kirpik", "brow", "lash"] },
  { label: "Üz və dəri", words: ["üz", "dəri", "facial", "skin", "peeling"] },
  { label: "Masaj və spa", words: ["masaj", "massage", "spa"] },
];
const lookText = (l: Look) => `${l.category ?? ""} ${l.tags.join(" ")} ${l.title ?? ""} ${l.serviceName ?? ""}`.toLowerCase();
const inCat = (l: Look, label: string) => { const c = CATS.find((x) => x.label === label); return !!c && c.words.some((w) => lookText(l).includes(w)); };
const ago = (iso: string | null) => { if (!iso) return ""; const h = Math.floor((Date.now() - new Date(iso).getTime()) / 36e5); return h < 1 ? "indi" : h < 24 ? `${h} saat əvvəl` : h < 48 ? "dünən" : `${Math.floor(h / 24)} gün əvvəl`; };
const lookTitle = (l: Look) => l.title?.trim() || l.serviceName || l.salonName;
const lookCaption = (l: Look) => l.title?.trim() || l.serviceName || "";
const salonHref = (l: Look) => `/salon/${l.salonSlug || l.salonId}`;
const priceLine = (l: Look) => (l.priceFrom != null ? formatServicePrice({ price: l.priceFrom, priceType: "FROM", currency: l.currency }, "az") : "");

function usePhone() {
  const [m, setM] = useState(false);
  useEffect(() => { const q = window.matchMedia("(max-width: 899px)"); const f = () => setM(q.matches); f(); q.addEventListener("change", f); return () => q.removeEventListener("change", f); }, []);
  return m;
}

/** Like / save / share for every look on the page. Saved ids come from the account; likes are optimistic (the API sends only counts). */
function useReactions() {
  const { token } = useSession();
  const router = useRouter();
  const [liked, setLiked] = useState<Set<string>>(new Set());
  const [saved, setSaved] = useState<Set<string>>(new Set());
  const [delta, setDelta] = useState<Record<string, number>>({});
  const [toast, setToast] = useState("");
  useEffect(() => { if (token) api.savedLooks(token).then((p) => setSaved(new Set(p.items.map((l) => l.id)))).catch(() => undefined); }, [token]);
  const need = () => { if (token) return false; router.push(`/signin?next=${encodeURIComponent(location.pathname)}`); return true; };
  const flip = (s: Set<string>, id: string, on: boolean) => { const n = new Set(s); if (on) n.add(id); else n.delete(id); return n; };
  const like = useCallback((l: Look) => {
    if (need()) return;
    const was = liked.has(l.id);
    setLiked((s) => flip(s, l.id, !was)); setDelta((d) => ({ ...d, [l.id]: (d[l.id] ?? 0) + (was ? -1 : 1) }));
    void api.likeLook(token!, l.id, was).catch(() => { setLiked((s) => flip(s, l.id, was)); setDelta((d) => ({ ...d, [l.id]: (d[l.id] ?? 0) + (was ? 1 : -1) })); });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [liked, token]);
  const save = useCallback((l: Look) => {
    if (need()) return;
    const was = saved.has(l.id);
    setSaved((s) => flip(s, l.id, !was));
    void api.saveLook(token!, l.id, was).catch(() => setSaved((s) => flip(s, l.id, was)));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [saved, token]);
  const say = (t: string) => { setToast(t); window.setTimeout(() => setToast(""), 1800); };
  const share = useCallback(async (l: Look) => {
    const url = `${location.origin}/looks/${l.id}`;
    try { if (navigator.share) await navigator.share({ url, title: lookTitle(l) }); else { await navigator.clipboard.writeText(url); say("Link kopyalandı"); } } catch { /* cancelled */ }
  }, []);
  return { liked, saved, count: (l: Look) => l.likeCount + (delta[l.id] ?? 0), like, save, share, toast };
}
type Rx = ReturnType<typeof useReactions>;

/* ------------------------------------------------------------------- grid */

export function LooksGrid({ items, onOpen, rx }: { items: Look[]; onOpen: (i: number) => void; rx: Rx }) {
  return (
    <div className="lx-grid">
      {items.map((l, i) => (
        <button key={l.id} type="button" className="lx-tile" onClick={() => onOpen(i)} aria-label={[lookTitle(l), l.salonName].filter((x, i, a) => x && a.indexOf(x) === i).join(" · ")}>
          <img src={l.photoUrl} alt={lookTitle(l)} loading="lazy" />
          <span className="lx-ov"><span><Icon n="heart" s={20} fill />{rx.count(l)}</span></span>
        </button>
      ))}
    </div>
  );
}

/* ----------------------------------------------------------------- viewer */

function Actions({ l, rx, big }: { l: Look; rx: Rx; big?: boolean }) {
  const lk = rx.liked.has(l.id); const sv = rx.saved.has(l.id); const s = big ? 30 : 24;
  return (
    <>
      <button type="button" className={`lx-act${lk ? " on" : ""}`} aria-pressed={lk} aria-label="Bəyən" onClick={() => rx.like(l)}><Icon n="heart" s={s} fill={lk} />{big ? rx.count(l) : null}</button>
      <button type="button" className={`lx-act${sv ? " on" : ""}`} aria-pressed={sv} aria-label="Saxla" onClick={() => rx.save(l)}><Icon n="bookmark" s={s} fill={sv} />{big ? "Saxla" : null}</button>
      <button type="button" className="lx-act" aria-label="Paylaş" onClick={() => void rx.share(l)}><Icon n="share" s={s} />{big ? "Paylaş" : null}</button>
    </>
  );
}

function ServiceChips({ l }: { l: Look }) {
  const chips = [l.serviceName ? [l.serviceName, priceLine(l)].filter(Boolean).join(" · ") : null, l.staffName ? `Usta: ${l.staffName}` : null].filter(Boolean) as string[];
  return chips.length ? <div className="lx-svcs">{chips.map((c) => <Link key={c} href={lookBookUrl(l)} className="lx-svc">{c}</Link>)}</div> : null;
}

function Avatar({ l, cls }: { l: Look; cls?: string }) {
  const src = realCover(l.salonLogoUrl) ?? l.photoUrl;
  return <img className={cls ?? "lx-av"} src={src} alt="" />;
}

function Modal({ items, index, setIndex, onClose, rx }: { items: Look[]; index: number; setIndex: (i: number) => void; onClose: () => void; rx: Rx }) {
  const l = items[index];
  const go = useCallback((d: number) => setIndex(Math.max(0, Math.min(items.length - 1, index + d))), [index, items.length, setIndex]);
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement | null)?.closest("input,textarea")) return;
      if (e.key === "Escape") onClose();
      else if (e.key === "ArrowRight" || e.key === "ArrowDown" || e.key.toLowerCase() === "j") { e.preventDefault(); go(1); }
      else if (e.key === "ArrowLeft" || e.key === "ArrowUp" || e.key.toLowerCase() === "k") { e.preventDefault(); go(-1); }
    };
    window.addEventListener("keydown", h); return () => window.removeEventListener("keydown", h);
  }, [go, onClose]);
  const lastWheel = useRef(0);
  const onWheel = (e: React.WheelEvent) => { const now = Date.now(); if (Math.abs(e.deltaY) < 30 || now - lastWheel.current < 500) return; lastWheel.current = now; go(e.deltaY > 0 ? 1 : -1); };
  useEffect(() => { items.slice(index + 1, index + 3).forEach((x) => { const im = new Image(); im.src = x.photoUrl; }); }, [index, items]);
  const tags = l.tags.map((t) => (t.startsWith("#") ? t : `#${t}`));
  return (
    <div className="lx-back" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <button type="button" className="lx-x" aria-label="Bağla" onClick={onClose}><Icon n="x" s={20} /></button>
      <button type="button" className="lx-nav p" aria-label="Əvvəlki" disabled={index === 0} onClick={() => go(-1)}><Icon n="left" s={20} /></button>
      <button type="button" className="lx-nav n" aria-label="Növbəti" disabled={index === items.length - 1} onClick={() => go(1)}><Icon n="right" s={20} /></button>
      <div className="lx-modal" role="dialog" aria-modal="true" aria-label={lookTitle(l)}>
        <div className="lx-media" onWheel={onWheel}><img key={l.id} src={l.photoUrl} alt={lookTitle(l)} /></div>
        <div className="lx-panel">
          <div className="lx-who">
            <Link href={salonHref(l)}><Avatar l={l} /></Link>
            <div className="nm"><b>{l.salonName}</b><span>{[l.salonCity, ago(l.createdAt)].filter(Boolean).join(" · ")}</span></div>
          </div>
          <div className="lx-go"><Link href={salonHref(l)} className="lx-btn o">Salona bax</Link><Link href={lookBookUrl(l)} className="lx-btn v">Rezerv et</Link></div>
          <div className="lx-body">
            {lookCaption(l) && <p className="lx-cap"><b>{l.salonName}</b> {lookCaption(l)}</p>}
            {tags.length > 0 && <div className="lx-tags">{tags.map((t) => <span key={t}>{t}</span>)}</div>}
            <ServiceChips l={l} />
            {l.weeklyBookings >= 3 && <p className="lx-proof">Bu həftə {l.weeklyBookings} nəfər rezerv edib</p>}
          </div>
          <div className="lx-foot">
            <div className="row"><span style={{ display: "flex", gap: 6 }}><Actions l={l} rx={rx} /></span></div>
            {rx.count(l) > 0 && <div className="n">{rx.count(l)} bəyənmə</div>}
          </div>
        </div>
      </div>
    </div>
  );
}

function PhoneFeed({ items, index, setIndex, onClose, rx }: { items: Look[]; index: number; setIndex: (i: number) => void; onClose: () => void; rx: Rx }) {
  const ref = useRef<HTMLDivElement>(null);
  // start at the tapped look
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useLayoutEffect(() => { const el = ref.current; if (el) el.scrollTop = index * el.clientHeight; }, []);
  const onScroll = () => { const el = ref.current; if (!el) return; const i = Math.round(el.scrollTop / el.clientHeight); if (i !== index) setIndex(i); };
  return (
    <div className="lx-feed" ref={ref} onScroll={onScroll}>
      {items.map((l, i) => (
        <section key={l.id} className="lx-slide" aria-label={lookTitle(l)}>
          {Math.abs(i - index) <= 2 && <img src={l.photoUrl} alt={lookTitle(l)} />}
          <div className="top" /><div className="sh" />
          <button type="button" className="close" aria-label="Bağla" onClick={onClose}><Icon n="back" s={22} /></button>
          <div className="rail"><Actions l={l} rx={rx} big /></div>
          <div className="info">
            <Link href={salonHref(l)} className="sal"><Avatar l={l} cls="" />{l.salonName}</Link>
            {lookCaption(l) && <p className="ttl">{lookCaption(l)}</p>}
            <ServiceChips l={l} />
          </div>
          <div className="cta"><Link href={lookBookUrl(l)} className="lx-btn v">Rezerv et</Link><Link href={salonHref(l)} className="lx-btn g" aria-label="Salona bax"><Icon n="right" s={22} /></Link></div>
        </section>
      ))}
    </div>
  );
}

export function LookViewer({ items, index, setIndex, onClose, rx, onEnd, deepLink }: { items: Look[]; index: number; setIndex: (i: number) => void; onClose: () => void; rx: Rx; onEnd?: () => void; deepLink?: boolean }) {
  const phone = usePhone();
  const router = useRouter();
  const closed = useRef(false);
  useEffect(() => { const o = document.body.style.overflow; document.body.style.overflow = "hidden"; return () => { document.body.style.overflow = o; }; }, []);
  // The viewer owns one history entry: browser Back closes it, and every close path pops it.
  useEffect(() => {
    if (!(history.state && history.state.lxView)) history.pushState({ ...(history.state ?? {}), lxView: true }, "");
    const pop = () => { closed.current = true; onClose(); };
    window.addEventListener("popstate", pop);
    return () => window.removeEventListener("popstate", pop);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const close = useCallback(() => {
    if (closed.current) return;
    closed.current = true;
    if (deepLink) {
      // opened by /looks/[id]: go back to where the visitor came from, else to the grid
      let internal = false; try { internal = !!document.referrer && new URL(document.referrer).origin === location.origin && !/\/(looks|feed)(\/|$)/.test(new URL(document.referrer).pathname); } catch { /* ignore */ }
      if (internal && history.length > 2) history.go(-2); else router.replace("/looks");
      onClose();
      return;
    }
    if (history.state && history.state.lxView) history.back(); // the popstate that follows finds the viewer already gone
    onClose();
  }, [deepLink, onClose, router]);
  if (!items[index]) return null;
  return (
    <div className="lx-view">
      {phone ? <PhoneFeed items={items} index={index} setIndex={setIndex} onClose={close} rx={rx} /> : <Modal items={items} index={index} setIndex={setIndex} onClose={close} rx={rx} />}
      {rx.toast && <div className="lx-toast" role="status">{rx.toast}</div>}
    </div>
  );
}

/* --------------------------------------------------------- page + section */

/** A salon's own looks (salon page, "İşlər"): the same grid and viewer. Renders nothing when the salon has none. */
export function SalonLooks({ salonId }: { salonId: string }) {
  const [items, setItems] = useState<Look[]>([]);
  const [open, setOpen] = useState<number | null>(null);
  const rx = useReactions();
  useEffect(() => { let live = true; salonLooks(salonId).then((r) => { if (live) setItems(r); }); return () => { live = false; }; }, [salonId]);
  if (!items.length) return null;
  return (
    <div className="lx" style={{ padding: "0 0 24px" }}>
      <div className="lx-head"><h3 style={{ fontSize: 18, fontWeight: 800 }}>Görünüşlər · {items.length}</h3></div>
      <LooksGrid items={items} onOpen={setOpen} rx={rx} />
      {open != null && <LookViewer items={items} index={open} setIndex={setOpen} onClose={() => setOpen(null)} rx={rx} />}
    </div>
  );
}

/** The list of looks a customer saved (same card and viewer as /looks). */
export function SavedLooksGrid({ items }: { items: Look[] }) {
  const [open, setOpen] = useState<number | null>(null);
  const rx = useReactions();
  return (
    <div className="lx" style={{ padding: 0, maxWidth: "none" }}>
      <LooksGrid items={items} onOpen={setOpen} rx={rx} />
      {open != null && <LookViewer items={items} index={open} setIndex={setOpen} onClose={() => setOpen(null)} rx={rx} />}
    </div>
  );
}

/** /looks (and /feed, /looks/[id]): stories row, category chips, grid; a tap opens the viewer. */
export function LooksExplore({ initialId }: { initialId?: string }) {
  const { token } = useSession();
  const [items, setItems] = useState<Look[] | null>(null);
  const [cursor, setCursor] = useState<string | null>(null);
  const [rings, setRings] = useState<StoryRing[]>([]);
  const [cat, setCat] = useState("Hamısı");
  const [open, setOpen] = useState<number | null>(null);
  const rx = useReactions();
  const busy = useRef(false);

  useEffect(() => { api.looks({ limit: 24 }).then((p) => { setItems(p.items); setCursor(p.nextCursor); }); }, []);
  useEffect(() => { api.storiesV2(token).then(setRings).catch(() => undefined); }, [token]);
  useEffect(() => { const h = (e: Event) => setRings((r) => r.map((x) => (x.salonId === (e as CustomEvent<string>).detail ? { ...x, seenByMe: true } : x))); window.addEventListener("booqi:story-seen", h); return () => window.removeEventListener("booqi:story-seen", h); }, []);

  const shown = useMemo(() => (items ?? []).filter((l) => cat === "Hamısı" || inCat(l, cat)), [items, cat]);
  const chips = useMemo(() => ["Hamısı", ...CATS.map((c) => c.label).filter((c) => (items ?? []).some((l) => inCat(l, c)))], [items]);

  // deep link /looks/[id]: open that look (fetched alone when it is not on the first page)
  const deep = useRef(false);
  const [deepOpened, setDeepOpened] = useState(false);
  useEffect(() => {
    if (!initialId || deep.current || items === null) return;
    deep.current = true;
    const at = items.findIndex((l) => l.id === initialId);
    if (at >= 0) { setOpen(at); setDeepOpened(true); return; }
    api.look(initialId).then((l) => { if (l) { setItems((a) => [l, ...(a ?? [])]); setOpen(0); setDeepOpened(true); } });
  }, [initialId, items]);

  const more = useCallback(() => {
    if (!cursor || busy.current) return;
    busy.current = true;
    api.looks({ limit: 24, cursor }).then((p) => {
      setItems((a) => { const seen = new Set((a ?? []).map((l) => l.id)); return [...(a ?? []), ...p.items.filter((l) => !seen.has(l.id))]; });
      setCursor(p.nextCursor);
    }).finally(() => { busy.current = false; });
  }, [cursor]);
  const sentinel = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = sentinel.current; if (!el || !cursor) return;
    const io = new IntersectionObserver((e) => { if (e[0].isIntersecting) more(); }, { rootMargin: "600px" });
    io.observe(el); return () => io.disconnect();
  }, [more, cursor, shown.length]);

  return (
    <div className="lx">
      <div className="lx-head"><h1 className="h1">Görünüşlər</h1><p className="t-m">Salonların real işləri. Bəyən, saxla, bir toxunuşla rezerv et.</p></div>
      {rings.length > 0 && (
        <div className="lx-stories stories">
          {rings.map((r, i) => (
            <button key={r.salonId} type="button" className="story" onClick={() => openStory({ rings, index: i })}>
              <div className={`ring${r.seenByMe ? " seen" : ""}`}>{realCover(r.coverUrl) ? <img src={realCover(r.coverUrl)!} alt="" /> : <span>{r.name.charAt(0)}</span>}</div>
              <span className="n ell">{r.name}</span>
            </button>
          ))}
        </div>
      )}
      {chips.length > 1 && <div className="lx-chips" role="tablist">{chips.map((c) => <button key={c} type="button" role="tab" aria-selected={cat === c} className={`chip${cat === c ? " on" : ""}`} onClick={() => setCat(c)}>{c}</button>)}</div>}
      {items === null ? <div className="lx-grid">{Array.from({ length: 9 }, (_, i) => <div key={i} className="lx-sk" />)}</div>
        : items.length === 0 ? (
          <div className="lx-empty"><b>Hələ görünüş yoxdur</b><p className="t-m" style={{ margin: "8px 0 18px" }}>Salonlar paylaşdıqca burada görünəcək.</p><Link href="/search" className="lx-btn v">Salonları kəşf et</Link></div>
        ) : <LooksGrid items={shown} onOpen={setOpen} rx={rx} />}
      {cursor && <div ref={sentinel} className="lx-more"><button type="button" className="lx-btn o" onClick={more}>Daha çox</button></div>}
      {open != null && shown.length > 0 && <LookViewer items={shown} index={Math.min(open, shown.length - 1)} setIndex={setOpen} onClose={() => setOpen(null)} rx={rx} onEnd={more} deepLink={!!initialId && deepOpened} />}
    </div>
  );
}

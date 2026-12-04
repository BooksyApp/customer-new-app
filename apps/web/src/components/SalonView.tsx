"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";

import { brandFallback } from "@/lib/brandFallback";
import { messagingApi } from "@/lib/api-messaging";
import { TOKEN_KEY } from "@/lib/sessionStore";
import { api, assetUrl, type BusinessHoursItem, type PublicSalonProfile, type PublicService, type StaffWorkPhoto } from "@/lib/api";
import { openStatus } from "@/lib/api-discovery";
import { fmtPrice, fmtTotal } from "@/lib/booking-pricing";
import { PROOF_MIN, realCover } from "@/lib/format";
import { Block, CircleBtn, Cta, Pill, Ring, SectionHead } from "./blocks";
import { Icon } from "./Icon";
import { SalonLooks } from "./LooksExplore";
import { Sheet } from "./Sheet";
import { Sk } from "./Skeletons";
import { categoryText, salonCategories } from "@/lib/salon-categories";

/** A calm placeholder for a section the salon has not filled in yet: icon, one line, an optional action. */
function EmptyBlock({ kind, title, body, action }: { kind: "services" | "team" | "reviews" | "works"; title: string; body: string; action?: React.ReactNode }) {
  const paths: Record<string, string> = {
    services: "M6 3v6a3 3 0 0 0 6 0V3M9 12v9M18 3c-1.7 1.4-3 3.6-3 6.5S16.3 14 18 14v7",
    team: "M16 21v-2a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4v2M9.5 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM21 21v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8",
    reviews: "M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z",
    works: "M4 5h16v14H4zM4 16l4.5-4.5 3.5 3.5 3-3L20 16M9 9.5h.01",
  };
  return (
    <div className="relative flex flex-col items-center overflow-hidden rounded-[24px] border border-line bg-surface px-6 pb-9 pt-10 text-center">
      <span aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-28 bg-gradient-to-b from-vsoft to-transparent opacity-70" />
      <span className="relative flex h-16 w-16 items-center justify-center">
        <span aria-hidden className="absolute inset-0 rotate-[-8deg] rounded-[20px] bg-gsoft" />
        <span className="relative flex h-14 w-14 rotate-[4deg] items-center justify-center rounded-[18px] bg-surface text-vtext shadow-card">
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d={paths[kind]} /></svg>
        </span>
      </span>
      <p className="relative mt-5 text-[16px] font-extrabold tracking-[-0.01em] text-ink">{title}</p>
      <p className="relative mt-1.5 max-w-[340px] text-[14px] leading-relaxed text-muted">{body}</p>
      {action && <div className="relative mt-5">{action}</div>}
    </div>
  );
}

type Tab = "services" | "team" | "reviews" | "about" | "works";
const TABS: { id: Tab; label: string }[] = [
  { id: "services", label: "Xidmətlər" }, { id: "team", label: "Komanda" }, { id: "reviews", label: "Rəylər" }, { id: "about", label: "Haqqında" }, { id: "works", label: "İşlər" },
];
const DAYS = ["MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY", "SATURDAY", "SUNDAY"];
const todayIso = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
const dur = (m?: number | null) => (m ? (m >= 60 ? `${Math.floor(m / 60)} saat${m % 60 ? ` ${m % 60} dəq` : ""}` : `${m} dəq`) : "");
const rate = (n: number) => n.toFixed(1).replace(".", ",");
const AZ_DAYS = ["bazar ertəsi", "çərşənbə axşamı", "çərşənbə", "cümə axşamı", "cümə", "şənbə", "bazar"];
const SHORT_DAYS = ["Ber", "Çax", "Çər", "Cax", "Cüm", "Şən", "Baz"];
/** "10:00" -> "10:00-da", "11:00" -> "11:00-də": the locative follows how the time is read aloud. */
const atTime = (t: string) => {
  const [h, m] = t.split(":").map(Number);
  const n = m ? m : h;
  const back = n % 10 ? [6, 9].includes(n % 10) : [0, 10, 30, 40].includes(n);
  return `${t}-${back ? "da" : "də"}`;
};
const toMin = (t?: string | null) => { if (!t) return null; const [h, m] = t.split(":").map(Number); return h * 60 + (m || 0); };
const dayName = (d: string) => AZ_DAYS[DAYS.indexOf(d.toUpperCase())] ?? d;

/**
 * The salon page in the app's blocks: cover, name and rating, tabs (phone) or one scrolling column (desktop),
 * a sticky book bar on phone and a sticky summary card on desktop. Live data only: services and slots from the API.
 */
export function SalonView({ profile: p, portfolio, hours }: { profile: PublicSalonProfile; portfolio: StaffWorkPhoto[]; hours: BusinessHoursItem[] }) {
  const router = useRouter();
  const cur = !p.currency || p.currency === "AZN" ? "₼" : p.currency;
  const price = (s: PublicService) => fmtPrice(s.price ?? null, cur, s.priceType ?? (s.priceFrom ? "FROM" : null), s.priceMax);
  const [tab, setTab] = useState<Tab>("services");
  const ordered = useMemo(() => [...p.services.filter((s) => !s.combo), ...p.services.filter((s) => s.combo)], [p.services]);
  /** Selected services (+ toggles): several plain services or a combo; the order of ticking is kept. */
  const [svcIds, setSvcIds] = useState<string[]>(ordered[0] ? [String(ordered[0].id)] : []);
  const chosen = svcIds.map((i) => ordered.find((s) => String(s.id) === i)).filter((s): s is PublicService => !!s);
  const svc = chosen[0] ?? null;
  const multiSel = chosen.length > 1;
  const selKey = `booqi:sel:${p.id}`;
  // Coming back with the browser Back button keeps the selection (session only, read after hydration).
  useEffect(() => {
    try {
      const raw = sessionStorage.getItem(selKey);
      if (raw) { const ids = (JSON.parse(raw) as string[]).filter((i) => ordered.some((s) => String(s.id) === i)); if (ids.length) setSvcIds(ids); }
    } catch { /* storage blocked */ }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selKey]);
  const toggle = (id: string) => setSvcIds((cur) => {
    const next = cur.includes(id) ? cur.filter((i) => i !== id) : [...cur, id];
    try { sessionStorage.setItem(selKey, JSON.stringify(next)); } catch { /* storage blocked */ }
    return next;
  });
  const sumMin = chosen.reduce((a, s) => a + (s.durationMinutes ?? 0), 0);
  // A total over FROM / RANGE lines is an estimate: `80 ₼-dan`, or a range sum when every variable line has a top.
  const totalPrice = fmtTotal(chosen.map((s) => ({ price: s.price, priceType: s.priceType ?? (s.priceFrom ? "FROM" : null), priceMax: s.priceMax })), cur).text;
  const [cat, setCat] = useState<string>("");
  const [slots, setSlots] = useState<string[] | null>(null);
  const [gallery, setGallery] = useState(false);
  const [msgBusy, setMsgBusy] = useState(false);

  const photos = useMemo(() => {
    const all = [realCover(p.coverImageUrl), ...p.photos.map((u) => realCover(assetUrl(u))), ...portfolio.map((w) => realCover(assetUrl(w.url)))];
    return all.filter((u, i, a): u is string => !!u && a.indexOf(u) === i);
  }, [p, portfolio]);
  const logo = realCover(assetUrl(p.logoUrl)) ?? photos[0];
  const reviewsN = p.reviewCount || p.reviews.length;
  const avg = p.ratingAverage ?? (p.reviews.length ? p.reviews.reduce((a, r) => a + (r.rating ?? 0), 0) / p.reviews.length : null);
  const where = [p.businessAddress, p.city && !(p.businessAddress ?? "").toLowerCase().includes(p.city.toLowerCase()) ? p.city : null].filter(Boolean).join(", ");
  const status = openStatus(hours, new Date(), p.timezone);
  const [todayIdx, setTodayIdx] = useState(-1);
  const [nowMin, setNowMin] = useState<number | null>(null);
  useEffect(() => { const d = new Date(); setTodayIdx((d.getDay() + 6) % 7); setNowMin(d.getHours() * 60 + d.getMinutes()); }, []);
  // Week strip: each day as a capsule on one shared clock scale, so differing hours read at a glance.
  const week = useMemo(() => {
    const days = DAYS.map((d, i) => {
      const h = hours.find((x) => x.dayOfWeek.toUpperCase() === d);
      const o = h?.isOpen ? toMin(h.openTime) : null;
      let c = h?.isOpen ? toMin(h.closeTime) : null;
      if (o != null && c != null && c <= o) c = 24 * 60;
      return { i, o, c: o != null ? c : null };
    });
    const open = days.filter((d) => d.o != null && d.c != null) as { i: number; o: number; c: number }[];
    const lo = Math.min(8 * 60, ...open.map((d) => Math.floor(d.o / 60) * 60));
    const hi = Math.max(22 * 60, ...open.map((d) => Math.ceil(d.c / 60) * 60));
    return { days, lo, hi };
  }, [hours]);
  const stripRef = useRef<HTMLDivElement>(null);
  const [stripSeen, setStripSeen] = useState(false);
  useEffect(() => {
    const el = stripRef.current;
    if (!el || typeof IntersectionObserver === "undefined") { setStripSeen(true); return; }
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setStripSeen(true); io.disconnect(); } }, { threshold: 0.3 });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  // Days with identical hours collapse into one row ("Bazar ertəsi – Cümə"), today's row is highlighted.
  const hourGroups = useMemo(() => {
    const cap = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);
    const rows = DAYS.map((d, i) => {
      const h = hours.find((x) => x.dayOfWeek.toUpperCase() === d);
      if (!h) return null;
      const open = h.isOpen && h.openTime && h.closeTime;
      return { i, closed: !open, time: open ? `${h.openTime!.slice(0, 5)}–${h.closeTime!.slice(0, 5)}` : "Bağlıdır" };
    }).filter((r): r is { i: number; closed: boolean; time: string } => r !== null);
    const out: { label: string; time: string; closed: boolean; today: boolean }[] = [];
    let k = 0;
    while (k < rows.length) {
      let e = k;
      while (e + 1 < rows.length && rows[e + 1].time === rows[k].time && rows[e + 1].i === rows[e].i + 1) e += 1;
      const first = cap(AZ_DAYS[rows[k].i]);
      out.push({
        label: e === k ? first : e === k + 1 ? `${first}, ${cap(AZ_DAYS[rows[e].i])}` : `${first} – ${cap(AZ_DAYS[rows[e].i])}`,
        time: rows[k].time,
        closed: rows[k].closed,
        today: rows.slice(k, e + 1).some((r) => r.i === todayIdx),
      });
      k = e + 1;
    }
    return out;
  }, [hours, todayIdx]);
  const cats = useMemo(() => Array.from(new Set(ordered.map((s) => s.category).filter((c): c is string => !!c))), [ordered]);
  const firstCombo = ordered.findIndex((s) => s.combo);
  const list = ordered.filter((s) => !cat || s.category === cat);
  const bookHref = `/booking/${p.id}${chosen.length ? `?service=${chosen.map((s) => s.id).join(",")}` : ""}`;

  useEffect(() => {
    setSlots(null);
    if (!svc || !p.onlineBookingEnabled) return;
    let live = true;
    if (multiSel) api.basketSlots(p.id, { date: todayIso(), items: chosen.map((s) => ({ serviceId: s.id, staffId: null })) }).then((r) => live && setSlots(r.issues.length ? [] : r.slots.map((x) => x.startTime))).catch(() => live && setSlots([]));
    else api.slots(null, p.id, svc.id, todayIso()).then((r) => live && setSlots(r)).catch(() => live && setSlots([]));
    return () => { live = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [svcIds.join(","), p.id, p.onlineBookingEnabled]);

  // Salon map: one photo pin at the salon, the same live map component as the rest of the site.
  const mapRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const host = mapRef.current;
    if (!host || p.latitude == null || p.longitude == null) return;
    let ctl: { destroy: () => void } | null = null; let off = false;
    const lat = p.latitude, lng = p.longitude;
    const go = () => import("@/lib/spec/livemap").then(async ({ mountMap }) => {
      if (off) return;
      const c = await mountMap(host, { points: [{ id: String(p.id), lat, lng, label: "", cover: realCover(p.coverImageUrl) ?? brandFallback(p.name, true) }], photoPin: true, dark: !!host.closest(".dk"), scrollHint: true });
      if (off) { c.destroy(); return; }
      ctl = c;
      c.select(String(p.id), false);
    }).catch(() => {});
    const t = (window.requestIdleCallback ?? ((f: () => void) => window.setTimeout(f, 200)))(go);
    return () => { off = true; ctl?.destroy(); void t; };
  }, [p]);

  const openChat = () => {
    // "Salona yaz": open (or create) the conversation, then land in it. Signed-out visitors sign in first.
    let tok: string | null = null;
    try { tok = localStorage.getItem(TOKEN_KEY); } catch { /* storage blocked */ }
    if (!tok) { window.location.href = `/signin?next=${encodeURIComponent(window.location.pathname)}`; return; }
    setMsgBusy(true);
    messagingApi.open(tok, p.id).then((t) => { window.location.href = `/me/messages?c=${encodeURIComponent(t.conversationId)}`; }).catch(() => setMsgBusy(false));
  };

  const selectTab = (t: Tab) => {
    setTab(t);
    // Desktop shows every block: the tab scrolls to its block instead.
    if (window.matchMedia("(min-width: 768px)").matches) document.getElementById(`s-${t}`)?.scrollIntoView({ behavior: "smooth", block: "start" });
  };
  const sect = (t: Tab) => `${tab === t ? "" : "hidden"} md:block`;

  const todayLine = !p.onlineBookingEnabled ? null : (
    <div className="mt-4">
      <p className="text-[13px] font-bold">{svc ? `${multiSel ? `${chosen.length} xidmət` : svc.name} üçün bu gün boş` : "Bu gün boş vaxt"}</p>
      <div className="mt-2 flex flex-wrap gap-2">
        {slots === null ? <Sk className="h-11 w-40 !rounded-full" /> : slots.length === 0 ? <span className="text-[13px] text-muted">Bu gün boş vaxt yoxdur</span> :
          slots.slice(0, 3).map((s) => <Link key={s} href={`${bookHref}&time=${s}&date=${todayIso()}`} className="inline-flex h-11 items-center rounded-full bg-vsoft px-4 text-[14px] font-bold text-vtext hover:brightness-95">{s}</Link>)}
        {slots && slots.length > 3 && <Link href={bookHref} className="inline-flex h-11 items-center rounded-full px-3 text-[14px] font-bold text-muted">+{slots.length - 3}</Link>}
      </div>
    </div>
  );

  const summaryCard = (
    <Block className="p-5 shadow-card">
      <p className="text-[12px] font-extrabold uppercase tracking-wider text-muted">Rezerviniz</p>
      {svc ? (
        <>
          {chosen.map((c) => (
            <div key={c.id} className="mt-2 flex items-start justify-between gap-3">
              <div className="min-w-0"><p className="font-extrabold leading-tight">{c.name}</p><p className="text-[13px] text-muted">{dur(c.durationMinutes)}</p></div>
              <p className="shrink-0 font-extrabold">{price(c)}</p>
            </div>
          ))}
          {multiSel && <div className="mt-3 flex items-center justify-between border-t border-line pt-3 text-[14px]"><span className="text-muted">{chosen.length} xidmət · {dur(sumMin)}</span><b>{totalPrice}</b></div>}
          {todayLine}
        </>
      ) : <p className="mt-2 text-[14px] text-muted">Xidmət seçin</p>}
      {p.onlineBookingEnabled ? (
        <Cta href={bookHref} className="mt-5 w-full">Vaxt seç</Cta>
      ) : p.phone ? <a href={`tel:${p.phone}`} className="mt-5 inline-flex h-[52px] w-full items-center justify-center gap-2 rounded-full bg-violet text-[16px] font-bold text-white"><Icon n="phone" s={18} />Zəng et</a> : null}
      <p className="mt-3 text-center text-[12.5px] text-muted">Ödəniş salonda, xidmətdən sonra. Saytda heç nə ödəmirsiniz.</p>
      <button type="button" onClick={openChat} disabled={msgBusy} className="mt-4 flex w-full items-center justify-center gap-2 border-t border-line pt-4 text-[14px] font-bold text-vtext">
        <Icon n="chat" s={18} />Salona yaz
      </button>
      <Link href={`/gift?salon=${p.id}`} data-flag="gift_cards" className="mt-3 flex items-center justify-center gap-2 text-[14px] font-bold text-vtext"><Icon n="gift" s={18} />Bu salonun hədiyyə kartı</Link>
    </Block>
  );

  return (
    <div className="min-h-[75vh] pb-32 md:pb-20">
      {/* Cover: full-bleed on phone (back button over it), a mosaic on desktop */}
      <div className="relative">
        <div className="md:wrap md:pt-6">
          <nav aria-label="breadcrumb" className="mb-3 hidden text-[13px] text-muted md:block">
            <Link href="/" className="hover:text-ink">Kəşf</Link> / {salonCategories(p)[0] && <><Link href={`/search?category=${encodeURIComponent(salonCategories(p)[0])}`} className="hover:text-ink">{categoryText(salonCategories(p)[0])}</Link> / </>}{p.city && <>{p.city} / </>}<span className="text-ink">{p.name}</span>
          </nav>
          <div className="relative grid md:grid-cols-4 md:grid-rows-2 md:gap-2 md:overflow-hidden md:rounded-[24px]">
            <div className="relative h-[300px] overflow-hidden bg-fill md:col-span-2 md:row-span-2 md:h-[420px]">
              {photos[0] ? <img src={photos[0]} alt={p.name} className="h-full w-full object-cover" fetchPriority="high" /> : <img src={brandFallback(p.name, false, p.category)} alt={p.name} className="h-full w-full object-cover" />}
            </div>
            {[1, 2, 3, 4].map((i) => (
              <button key={i} type="button" onClick={() => setGallery(true)} aria-label={`Bütün fotolar · ${photos.length}`} className="relative hidden overflow-hidden bg-fill md:block">
                {photos[i] ? <img src={photos[i]} alt="" loading="lazy" className="h-full w-full object-cover transition duration-500 hover:scale-105" /> : <img src={brandFallback(p.name, true)} alt="" loading="lazy" className="h-full w-full object-cover" />}
                {i === 4 && photos.length > 5 && <span className="absolute inset-0 flex items-center justify-center bg-black/45 text-[15px] font-extrabold text-white">Bütün fotolar · {photos.length}</span>}
              </button>
            ))}
          </div>
          <div className="absolute left-4 top-[max(12px,env(safe-area-inset-top))] md:hidden">
            <CircleBtn label="Geri" onClick={() => { if (window.history.length > 1) router.back(); else router.push("/"); }}><Icon n="back" s={18} /></CircleBtn>
          </div>
        </div>
      </div>

      <div className="wrap relative md:mt-6 md:grid md:grid-cols-[1fr_380px] md:gap-10 lg:gap-12">
        <div className="relative z-10 -mt-6 min-w-0 rounded-t-[24px] bg-canvas pt-5 md:mt-0 md:rounded-none md:bg-transparent md:pt-0">
          {logo && <div className="absolute -top-12 left-4 md:hidden"><Ring src={logo} name={p.name} size={72} className="shadow-card" /></div>}
          <div className="pt-7 md:pt-0">
            <h1 className="flex flex-wrap items-center gap-2 text-[28px] font-extrabold leading-[1.1] tracking-tight text-ink md:text-[40px]">{p.name}{p.verified && <Icon n="verified" s={24} className="text-vtext" />}</h1>
            {salonCategories(p).length > 0 && (
              <div className="mt-2 flex flex-wrap gap-1.5">
                {salonCategories(p).slice(0, 3).map((c) => <Link key={c} href={`/search?category=${encodeURIComponent(c)}`} className="rounded-full bg-fill px-3 py-1 text-[12.5px] font-semibold text-ink hover:bg-gsoft">{categoryText(c)}</Link>)}
              </div>
            )}
            <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[14px]">
              {avg !== null && <span className="flex items-center gap-1 font-bold"><Icon n="star" s={15} fill className="text-star" />{rate(avg)}<span className="font-medium text-muted">· {reviewsN} rəy</span></span>}
              {status && <span className={`font-bold ${status.open ? "text-ok" : "text-muted"}`}>{status.open ? `Açıqdır, ${status.time}-dək` : status.kind === "closed" ? "Bağlıdır" : `${status.time}-də açılır`}</span>}
              {where && <span className="flex items-center gap-1 text-muted"><Icon n="pin" s={14} />{where}</span>}
            </div>
            {(p.weekBookings ?? 0) >= PROOF_MIN && (
              <p className="mt-3 inline-flex h-7 items-center gap-2 rounded-full bg-gsoft px-3 text-[12.5px] font-extrabold text-gink"><span className="h-2 w-2 rounded-full bg-guava" />Bu həftə {p.weekBookings} nəfər yazılıb</p>
            )}
          </div>

          <div role="tablist" className="no-bar sticky top-14 z-20 -mx-4 mt-5 flex gap-5 overflow-x-auto border-b border-line bg-canvas px-4 md:static md:top-auto md:mx-0 md:px-0">
            {TABS.map((t) => (
              <button key={t.id} type="button" role="tab" aria-selected={tab === t.id} onClick={() => selectTab(t.id)}
                className={`relative h-11 shrink-0 text-[14.5px] font-bold transition ${tab === t.id ? "text-ink after:absolute after:inset-x-0 after:bottom-0 after:h-[2px] after:bg-ink" : "text-muted hover:text-ink"}`}>
                {t.label}
              </button>
            ))}
          </div>

          <section id="s-services" className={`${sect("services")} scroll-mt-32 pt-6`}>
            <SectionHead title="Xidmətlər" />
            {cats.length > 1 && (
              <div className="no-bar -mx-4 mb-4 flex gap-2 overflow-x-auto px-4 md:mx-0 md:px-0">
                <Pill on={!cat} onClick={() => setCat("")}>Hamısı</Pill>
                {cats.map((c) => <Pill key={c} on={cat === c} onClick={() => setCat(c)}>{c}</Pill>)}
              </div>
            )}
            <ul className="space-y-2.5">
              {list.map((s) => {
                const on = svcIds.includes(String(s.id));
                const idx = ordered.indexOf(s);
                return (
                  <li key={s.id}>
                    {idx === firstCombo && <p className="mb-2 mt-4 text-[13px] font-bold text-muted">Dəstlər</p>}
                    <button type="button" onClick={() => toggle(String(s.id))} aria-pressed={on}
                      className={`flex w-full items-center gap-3 rounded-[20px] border bg-surface p-3 text-left transition ${on ? "border-violet ring-1 ring-violet" : "border-line hover:bg-fill"}`}>
                      <img src={s.photoUrl || brandFallback(s.name, true, s.category)} alt="" loading="lazy" className="h-[52px] w-[52px] shrink-0 rounded-[14px] object-cover" />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-extrabold leading-tight">{s.name}</span>
                        <span className="mt-0.5 block truncate text-[13px] text-muted">{dur(s.durationMinutes)}{s.description ? ` · ${s.description}` : ""}</span>
                      </span>
                      <span className="shrink-0 text-right text-[15px] font-extrabold">{price(s)}</span>
                      <span aria-hidden className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${on ? "bg-violet text-white" : "border border-line text-ink"}`}><Icon n={on ? "check" : "plus"} s={16} /></span>
                    </button>
                  </li>
                );
              })}
              {list.length === 0 && <li><EmptyBlock kind="services" title="Xidmətlər tezliklə əlavə olunacaq" body="Salon qiymət siyahısını hələ doldurmayıb. Sualınız varsa, birbaşa salona yazın." action={<button type="button" onClick={openChat} disabled={msgBusy} className="inline-flex h-11 items-center gap-2 rounded-full border border-line bg-surface px-5 text-[14px] font-bold text-ink"><Icon n="chat" s={16} />Salona yaz</button>} /></li>}
            </ul>
          </section>

          <section id="s-team" className={`${sect("team")} scroll-mt-32 pt-8`}>
            <SectionHead title="Komanda" />
            {p.staff.length === 0 ? <EmptyBlock kind="team" title="Komanda hələ göstərilməyib" body="Ustaların profili salon tərəfindən əlavə olunduqda burada görünəcək." /> : (
              <div className="no-bar -mx-4 flex gap-3 overflow-x-auto px-4 md:mx-0 md:grid md:grid-cols-4 md:gap-4 md:overflow-visible md:px-0">
                {p.staff.map((m) => (
                  <div key={m.id} className="w-[112px] shrink-0 text-center md:w-auto">
                    <Ring src={m.avatarUrl ? assetUrl(m.avatarUrl) : null} name={m.name} size={84} className="mx-auto" />
                    <p className="mt-2 truncate text-[14px] font-extrabold">{m.name}</p>
                    <p className="truncate text-[12.5px] text-muted">{m.rating != null ? <><span className="text-star">★</span> {rate(m.rating)}{m.reviewCount ? ` · ${m.reviewCount} rəy` : ""}</> : m.role}</p>
                  </div>
                ))}
              </div>
            )}
          </section>

          <section id="s-reviews" className={`${sect("reviews")} scroll-mt-32 pt-8`}>
            <SectionHead title="Rəylər" meta={avg !== null ? <span className="flex items-center gap-1 text-ink"><Icon n="star" s={14} fill className="text-star" />{rate(avg)} · {reviewsN}</span> : undefined} />
            {p.reviews.length === 0 ? <EmptyBlock kind="reviews" title="Hələ rəy yoxdur" body="Rəylər yalnız salonda xidmət alan müştərilərdən gəlir. İlk rəy sizinki ola bilər." /> : (
              <ul className="grid gap-3 md:grid-cols-2">
                {p.reviews.slice(0, 6).map((r) => (
                  <li key={r.id}>
                    <Block className="overflow-hidden">
                      {r.photos?.[0] && <img src={r.photos[0]} alt="" loading="lazy" className="h-[120px] w-full object-cover" />}
                      <div className="p-4">
                        <div className="flex items-center justify-between gap-2"><span className="truncate font-extrabold">{r.authorName ?? "Müştəri"}</span><span className="flex shrink-0 items-center gap-1 text-[14px] font-bold"><Icon n="star" s={14} fill className="text-star" />{Math.round(r.rating ?? 5)}</span></div>
                        {r.comment && <p className="mt-2 text-[14.5px] leading-relaxed">{r.comment}</p>}
                      </div>
                    </Block>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section id="s-about" className={`${sect("about")} scroll-mt-32 pt-8`}>
            <SectionHead title="Haqqında" />
            {p.about && (
              <p className="max-w-[62ch] whitespace-pre-line border-l-2 border-vsoft pl-4 text-[16px] leading-[1.7] text-ink md:text-[16.5px]">{p.about}</p>
            )}
            {(hours.length > 0 || where || p.phone) && (
              <div className={`${p.about ? "mt-7" : "mt-1"} grid gap-4`}>
                {hours.length > 0 && (
                  <Block className="p-5 shadow-card md:p-7">
                    <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
                      <h3 className="text-[17px] font-extrabold tracking-[-0.01em]">İş saatları</h3>
                      {status && (
                        <span className={`inline-flex h-8 items-center gap-2 rounded-full px-3 text-[13px] font-bold ${status.open ? "bg-oksoft text-ok" : "bg-fill text-muted"}`}>
                          <span className="relative flex h-2 w-2" aria-hidden>
                            {status.open && <span className="absolute inset-0 rounded-full bg-ok opacity-60 motion-safe:animate-ping" />}
                            <span className={`relative h-2 w-2 rounded-full ${status.open ? "bg-ok" : "bg-muted"}`} />
                          </span>
                          {status.open ? `Açıqdır · ${status.time}-dək`
                            : status.kind === "closed" ? "Hazırda bağlıdır"
                            : status.kind === "opensToday" ? `Bağlıdır · ${atTime(status.time)} açılır`
                            : status.kind === "opensTomorrow" ? `Sabah ${atTime(status.time)} açılır`
                            : status.kind === "opensDay" ? `${AZ_DAYS[(status.day + 6) % 7].replace(/^./, (c) => c.toUpperCase())} ${atTime(status.time)} açılır` : ""}
                        </span>
                      )}
                    </div>

                    <div className="mt-5 md:grid md:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] md:items-center md:gap-8">
                    {/* Week at a glance: one capsule per day on a shared clock; the exact times are in the list beside it. */}
                    <div ref={stripRef} aria-hidden className="relative grid grid-cols-7 gap-1.5 sm:gap-2">
                      {week.days.map((d) => {
                        const ref = week.days[todayIdx < 0 ? 0 : todayIdx];
                        const same = (x: typeof d) => x.o === ref.o && x.c === ref.c;
                        const span = week.hi - week.lo;
                        const isToday = d.i === todayIdx;
                        const top = d.o != null ? ((d.o - week.lo) / span) * 100 : 0;
                        const h = d.o != null && d.c != null ? ((d.c - d.o) / span) * 100 : 0;
                        const nowIn = isToday && nowMin != null && nowMin >= week.lo && nowMin <= week.hi;
                        return (
                          <div key={d.i} className="flex flex-col items-center gap-2">
                            <div className={`relative h-[124px] w-full max-w-[44px] overflow-hidden rounded-full ${d.o == null ? "border border-dashed border-line" : "bg-fill"}`}>
                              {d.o != null && d.c != null && (
                                <div
                                  className={`absolute inset-x-0 flex flex-col items-center justify-between rounded-full py-2 text-[10.5px] font-extrabold leading-none tabular-nums motion-safe:transition-transform motion-safe:duration-700 motion-safe:ease-out ${isToday ? "bg-violet text-white shadow-cta" : "bg-[color-mix(in_srgb,var(--violet)_24%,var(--surface))] text-vtext"} ${stripSeen ? "scale-y-100" : "motion-safe:scale-y-0"}`}
                                  style={{ top: `${top}%`, height: `${h}%`, transitionDelay: `${d.i * 45}ms` }}
                                >
                                  {h > 30 && (isToday || !same(d)) && <><span>{String(Math.floor(d.o / 60)).padStart(2, "0")}</span><span>{d.c === 1440 ? "24" : String(Math.floor(d.c / 60)).padStart(2, "0")}</span></>}
                                </div>
                              )}
                              {nowIn && <span className="absolute inset-x-1 h-[2px] rounded-full bg-guava" style={{ top: `${((nowMin! - week.lo) / (week.hi - week.lo)) * 100}%` }} />}
                            </div>
                            <span className={`text-[12px] leading-none ${isToday ? "font-extrabold text-vtext" : d.o == null ? "font-semibold text-muted" : "font-bold text-ink"}`}>{SHORT_DAYS[d.i]}</span>
                          </div>
                        );
                      })}
                    </div>

                    <ul className="mt-5 border-t border-line pt-2 md:mt-0 md:border-l md:border-t-0 md:pl-8 md:pt-0">
                      {hourGroups.map((g) => (
                        <li key={g.label} className={`flex items-center justify-between gap-4 py-2 text-[14px] ${g.today ? "font-extrabold text-vtext" : ""}`}>
                          <span className={`flex min-w-0 items-center gap-2 ${g.today ? "" : "font-semibold text-muted"}`}>
                            <span aria-hidden className={`h-1.5 w-1.5 shrink-0 rounded-full ${g.today ? "bg-violet" : "bg-transparent"}`} />
                            {g.label}{g.today && <span className="sr-only"> (bu gün)</span>}
                          </span>
                          <span className={`whitespace-nowrap tabular-nums ${g.closed ? "font-semibold text-muted" : g.today ? "" : "font-extrabold text-ink"}`}>{g.time}</span>
                        </li>
                      ))}
                    </ul>
                    </div>
                  </Block>
                )}

                {(where || p.phone) && (
                  <Block className="overflow-hidden shadow-card md:grid md:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
                    {p.latitude != null && p.longitude != null ? (
                      <div className="relative h-[220px] bg-fill md:h-auto md:min-h-[260px]">
                        <div ref={mapRef} className="absolute inset-0" />
                      </div>
                    ) : (
                      <div aria-hidden className="relative flex h-[120px] md:h-auto items-center justify-center bg-gradient-to-br from-vsoft to-gsoft">
                        <span className="flex h-12 w-12 items-center justify-center rounded-full bg-surface text-vtext shadow-card"><Icon n="pin" s={22} /></span>
                      </div>
                    )}
                    <div className="flex flex-col justify-center p-5 md:p-7">
                      <h3 className="sr-only">Ünvan və əlaqə</h3>
                      {where && (
                        <div className="flex items-start gap-3">
                          <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-vsoft text-vtext"><Icon n="pin" s={17} /></span>
                          <div className="min-w-0">
                            <p className="text-[15.5px] font-extrabold leading-snug">{where}</p>
                            <p className="mt-0.5 text-[13px] font-semibold text-muted">{p.name}</p>
                          </div>
                        </div>
                      )}
                      {p.phone && (
                        <a href={`tel:${p.phone.replace(/\s/g, "")}`} aria-label={`Zəng et: ${p.phone}`}
                          className={`${where ? "mt-2" : ""} -mx-2 flex min-h-[48px] items-center gap-3 rounded-2xl px-2 transition hover:bg-fill focus-visible:outline focus-visible:outline-2 focus-visible:outline-violet`}>
                          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-vsoft text-vtext"><Icon n="phone" s={16} /></span>
                          <span className="min-w-0 flex-1 text-[15px] font-bold tabular-nums">{p.phone}</span>
                          <span className="text-[13px] font-bold text-vtext">Zəng et</span>
                        </a>
                      )}
                      {p.latitude != null && p.longitude != null && (
                        <a href={`https://www.google.com/maps/dir/?api=1&destination=${p.latitude},${p.longitude}`} target="_blank" rel="noopener noreferrer"
                          className="mt-4 inline-flex h-12 w-full items-center justify-center gap-2 rounded-full bg-violet text-[15px] font-bold text-white shadow-cta transition hover:brightness-110 motion-safe:active:scale-[.98]"><Icon n="route" s={17} />Marşrut al</a>
                      )}
                    </div>
                  </Block>
                )}
              </div>
            )}
          </section>

          <section id="s-works" className={`${sect("works")} scroll-mt-32 pt-8`}>
            <SalonLooks salonId={String(p.id)} />
            <SectionHead title="İşlər" meta={photos.length > 1 ? `${photos.length} foto` : undefined} />
            {photos.length === 0 ? <EmptyBlock kind="works" title="Hələ iş nümunəsi yoxdur" body="Salon öz işlərinin fotolarını əlavə etdikdə burada görünəcək." /> : (
              <>
                <div className="grid grid-cols-3 gap-2 md:grid-cols-4">
                  {photos.slice(0, 8).map((u, i) => <button key={u + i} type="button" onClick={() => setGallery(true)} className="aspect-square overflow-hidden rounded-[16px] bg-fill"><img src={u} alt="" loading="lazy" className="h-full w-full object-cover transition duration-500 hover:scale-105" /></button>)}
                </div>
                {photos.length > 1 && <button type="button" onClick={() => setGallery(true)} className="mt-3 h-11 rounded-full border border-line bg-surface px-5 text-[14px] font-bold text-ink">Bütün fotolar · {photos.length}</button>}
              </>
            )}
          </section>
        </div>

        <aside className="hidden md:block">
          <div className="sticky top-24 pt-6">{summaryCard}</div>
        </aside>
      </div>

      {/* Phone book bar: selected service (or the salon) with the price, the chat button and "Vaxt seç". */}
      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-surface/95 px-4 pt-3 pb-[max(12px,env(safe-area-inset-bottom))] shadow-photo backdrop-blur md:hidden">
        <div className="mx-auto flex max-w-lg items-center gap-3">
          <div className="min-w-0 flex-1">
            {svc && multiSel ? <><p className="truncate text-[13px] font-semibold text-muted">{chosen.length} xidmət · {dur(sumMin)}</p><p className="text-[19px] font-extrabold">{totalPrice}</p></>
              : svc ? <><p className="truncate text-[13px] font-semibold text-muted">{dur(svc.durationMinutes)} · {svc.name}</p><p className="text-[19px] font-extrabold">{price(svc)}</p></>
              : <><p className="truncate text-[13px] font-semibold text-muted">{p.name}</p><p className="text-[15px] font-bold">Xidmət seçin</p></>}
          </div>
          <button type="button" onClick={openChat} disabled={msgBusy} aria-label="Salona yaz" className="flex h-[52px] w-[52px] shrink-0 items-center justify-center rounded-full border border-line bg-surface text-vtext"><Icon n="chat" s={22} /></button>
          {p.onlineBookingEnabled && <Cta href={bookHref} className="shrink-0 px-7">Vaxt seç</Cta>}
        </div>
      </div>

      <Sheet open={gallery} onClose={() => setGallery(false)} title={p.name}>
        <div className="grid grid-cols-2 gap-2">{photos.map((u, i) => <img key={u + i} src={u} alt="" loading="lazy" className="aspect-square w-full rounded-xl object-cover" />)}</div>
      </Sheet>
    </div>
  );
}

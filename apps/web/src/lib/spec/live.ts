/**
 * Real data for the discovery frames: W01 home, W04 search, W02 looks, W03 look, /me/saved (SAVED = the W02 frame).
 * Only text, images and spec-class markup built by lib/spec/h.ts are written; nothing here invents a class.
 * Blocks whose API is still deferred are hidden unless NEXT_PUBLIC_USE_MOCKS=true.
 */
import { categoryLabel, loadCategoryLabels } from "@/lib/category-labels";
import { catArt } from "@/lib/category-art";
import { offeredCategories } from "@/lib/api-discovery";
import { flagOn, platformFeatures } from "@/lib/features";
import { clientMarket } from "@/lib/market";
import { api, assetUrl, salonPath, type Look, type PublicSalon, type SavedSalon } from "@/lib/api";
import { PROOF_MIN, realCover } from "@/lib/format";
import { openStory } from "@/components/StoryViewer";
import { brandFallback, initialsFallback } from "@/lib/brandFallback";
import { USE_MOCKS } from "@/lib/mocks";
import { purgeSamples, act, azDate, cur, emptyCard, fanEmpty, fillBox, fillCards, morph, fmt, go, hide, hideSec, km, own, section, txt } from "./dom";
import { giftTile } from "./account";
import { messagingApi } from "@/lib/api-messaging";
import { giftBuyOn } from "@/lib/payments";
import { createElement } from "react";
import { ActiveFilters, FilterChips, mountInto } from "@/components/SearchFilters";
import { DEFAULT_CITY, cityById, salonInCity } from "@/lib/cities";
import { salonInCat } from "@/lib/service-cats";
import { getUserPos, HINT } from "@/lib/user-location";
import { addDays, buildSearch, dateLabel, iso, parseIso, parseSearch, type SearchState } from "@/lib/search-state";
import { campCard, esc, ic, salonCard, searchCard, setMob, sponCard, topRow, type Card } from "./h";

export type Ctx = {
  id: string;
  roots: HTMLElement[];
  token: string | null;
  name: string;
  q: string;
  f: string[];
  param: string | null;
  router: { push: (h: string) => void; replace: (h: string) => void };
  here: string;
};

const rate = (n: number) => n.toFixed(1).replace(".", ",");
const noLink = (h: string) => h.replace(/<a href="[^"]*" aria-label="open"><\/a>/g, "");

// ---- salons -------------------------------------------------------------------------------------------------------
let salonCache: { t: number; v: Promise<PublicSalon[]> } | null = null;
/** The two list requests; the server inlines them as window.__pre (PrefetchSalons) so the first call costs no round trip. */
const salonPair = (): Promise<[PublicSalon[], PublicSalon[]]> => {
  const w = window as unknown as { __pre?: { k: string; sc: PublicSalon[]; rest: PublicSalon[] } };
  const pre = w.__pre; w.__pre = undefined;
  if (pre && pre.k === (clientMarket() ?? "")) return Promise.resolve([pre.sc, pre.rest]);
  return Promise.all([api.showcase().catch(() => [] as PublicSalon[]), api.salons().catch(() => [] as PublicSalon[])]);
};
export const loadSalons = () => {
  if (!salonCache || Date.now() - salonCache.t > 60000) salonCache = { t: Date.now(), v: salonPair().then(([sc, rest]) => { const seen = new Set(sc.map((x) => String(x.id))); return [...sc, ...rest.filter((x) => !seen.has(String(x.id)))].filter((x) => !/^QA\b/i.test(x.name)); }).catch(() => [] as PublicSalon[]) };
  return salonCache.v;
};
// Start the two list requests as soon as this chunk is evaluated (before React hydrates and the session resolves).
if (typeof window !== "undefined" && /^\/(search|salon\/[^/]+)?\/?$/.test(location.pathname)) void loadSalons();
const photoOf = (u: string | null | undefined) => realCover(assetUrl(u ?? null));
export function toCard(s: PublicSalon, dist?: number | null): Card {
  const c = cur(s.currency);
  const photos = (s.photos ?? []).map(photoOf).filter((x): x is string => !!x);
  const cover = realCover(s.coverImageUrl);
  if (!photos.length && cover) photos.push(cover);
  if (!photos.length) photos.push(brandFallback(s.name, false, s.category)); // salon without photos: booqi's own generated picture
  return {
    href: salonPath(s), name: s.name, rating: s.ratingAverage, count: s.reviewCount,
    meta: [s.category ? categoryLabel(s.category, document.documentElement.lang || "az") : null, dist != null ? km(dist) : null].filter(Boolean).join(" · "),
    where: [s.city, s.businessAddress].filter(Boolean).slice(0, 2).join(" · "),
    price: s.minPrice != null ? `${fmt(s.minPrice)} ${c}-dan` : "",
    chips: s.topServices ?? [], photos,
    proof: (s.weeklyBookings ?? 0) >= PROOF_MIN ? `Bu həftə ${s.weeklyBookings} rezerv` : null,
    open: s.openNow === true ? `Açıqdır${s.closesAt ? ` · ${s.closesAt}-dək` : ""}` : null,
    closed: s.openNow === false ? `Bağlıdır${s.opensAt ? ` · ${s.opensAt}-da açılır` : ""}` : null,
    disc: s.discountPercent, sponsored: "Sponsorlu",
  };
}
let savedIds = new Set<string>();
/** Cards got new markup: give them navigation, the heart and its saved state. */
function wireSalons(els: HTMLElement[], list: PublicSalon[]) {
  els.forEach((el, i) => {
    const s = list[i]; if (!s) return;
    el.setAttribute("data-sid", String(s.id)); go(el, salonPath(s));
    const h = el.querySelector<HTMLElement>(".hrt");
    if (h) { act(h, "heart"); const on = savedIds.has(String(s.id)); h.classList.toggle("on", on); h.querySelector("svg")?.classList.toggle("icf", on); }
  });
}
const getPos = (): Promise<{ lat: number; lng: number } | null> => new Promise((res) => {
  if (typeof navigator === "undefined" || !navigator.geolocation) return res(null);
  navigator.geolocation.getCurrentPosition((p) => res({ lat: p.coords.latitude, lng: p.coords.longitude }), () => res(null), { timeout: 6000, maximumAge: 300000 });
});
const dist = (a: { lat: number; lng: number }, s: PublicSalon) => {
  if (s.latitude == null || s.longitude == null) return null;
  const r = (x: number) => (x * Math.PI) / 180, dl = r(s.latitude - a.lat), dg = r(s.longitude - a.lng);
  const h = Math.sin(dl / 2) ** 2 + Math.cos(r(a.lat)) * Math.cos(r(s.latitude)) * Math.sin(dg / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(h));
};

// ---- stories ------------------------------------------------------------------------------------------------------
async function stories(ctx: Ctx) {
  let rows = await api.storiesV2(ctx.token);
  if (!rows.length) rows = await api.stories(ctx.token);
  for (const r of ctx.roots) {
    r.querySelectorAll<HTMLElement>(".stories").forEach((box) => {
      const holder = box.closest<HTMLElement>(".card") ?? box.parentElement ?? box;
      // No real stories yet: drop the design's sample rings ("Brow Nur" and the empty circles); only "Sizin üçün" stays.
      if (!rows.length) {
        void holder;
        if (!USE_MOCKS) Array.from(box.querySelectorAll<HTMLElement>(".story")).slice(1).forEach((e) => e.remove());
        return;
      }
      const own0 = box.querySelector(".story"); // "Sizin üçün" stays first
      const oldSt = Array.from(box.querySelectorAll<HTMLElement>(".story")).slice(1); let k0 = 0; // reuse the spec's ring elements in place
      const max = r.closest(".mob") ? 8 : 12;
      rows.slice(0, max).forEach((s) => {
        const im = realCover(s.coverUrl);
        const el = oldSt[k0++] ?? document.createElement("div"); el.className = "story";
        el.innerHTML = `<div class="ring${s.seenByMe ? " seen" : ""}">${im ? `<img src="${esc(im)}" alt="">` : `<img src="${esc(brandFallback(s.name, true))}" alt="">`}</div><span class="n ell">${esc(s.name)}</span>`;
        el.setAttribute("data-sid", s.salonId); el.setAttribute("tabindex", "0"); el.setAttribute("role", "button"); el.style.cursor = "pointer";
        const idx = rows.indexOf(s);
        el.addEventListener("click", () => openStory({ rings: rows.slice(0, max), index: idx }));
        el.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); openStory({ rings: rows.slice(0, max), index: idx }); } });
        window.addEventListener("booqi:story-seen", (e) => { if ((e as CustomEvent<string>).detail === s.salonId) el.querySelector(".ring")?.classList.add("seen"); });
        if (!el.parentElement) box.append(el);
      });
      oldSt.slice(k0).forEach((e) => e.remove());
      if (own0) go(own0, "/looks");
    });
  }
}

// ---- home ---------------------------------------------------------------------------------------------------------
const CATS: Record<string, string[]> = { "saç": ["saç", "hair", "kəsim"], "dırnaq": ["dırnaq", "nail", "manik", "gel"], "kirpik": ["kirpik", "lash"], "qaş": ["qaş", "brow"], "barber": ["barber", "bərbər", "saqqal", "fade"], "makiyaj": ["makiyaj", "makeup", "make-up"], "baxım": ["baxım", "spa", "massage", "masaj", "facial", "üz"], "spa": ["spa", "masaj", "hamam"] };
const hay = (s: PublicSalon) => `${s.name} ${s.category ?? ""} ${(s.topServices ?? []).join(" ")}`.toLowerCase();
const catCount = (all: PublicSalon[], label: string) => { const k = CATS[label.toLowerCase()] ?? [label.toLowerCase()]; return all.filter((s) => k.some((w) => hay(s).includes(w))).length; };

async function home(ctx: Ctx) {
  const [all, top, books, recs, reviews, cIlk, cDisc, cSpon] = await Promise.all([loadSalons(), api.weeklyTopLook(), ctx.token ? api.myBookings(ctx.token).catch(() => []) : Promise.resolve([]), ctx.token ? api.recommendations(ctx.token) : api.trending(), api.featuredReviews(), api.campaigns("ilk100"), api.campaigns("discount"), api.campaigns("sponsored")]);
  if (ctx.token) savedIds = new Set((await api.savedSalons(ctx.token)).map(String));
  void stories(ctx);
  const byWeek = [...all].sort((a, b) => (b.weeklyBookings ?? 0) - (a.weeklyBookings ?? 0));
  const feat0 = cSpon.length ? cSpon : all.filter((s) => s.featured); const featured = feat0.length ? feat0 : all.slice(0, 3); // no paid placements: the showcase top 3
  const recs2 = (recs.length ? recs : [...byWeek].filter((s) => (s.weeklyBookings ?? 0) > 0).slice(0, 6)).filter((s) => !/^QA\b/i.test(s.name));
  const open = all.filter((s) => s.openNow === true);
  const disc = cDisc.length ? cDisc : all.filter((s) => s.discountPercent);
  const rated = [...all].filter((s) => s.ratingAverage != null).sort((a, b) => (b.ratingScore ?? b.ratingAverage ?? 0) - (a.ratingScore ?? a.ratingAverage ?? 0) || b.reviewCount - a.reviewCount);
  const fresh = [...all].sort((a, b) => (b.createdAt ?? "").localeCompare(a.createdAt ?? ""));
  const first100 = cIlk.length ? cIlk : all.filter((s) => s.ilk100);
  const up = books.filter((b) => !["CANCELLED", "COMPLETED", "NO_SHOW"].includes(b.status) && new Date(b.endAt).getTime() > Date.now()).sort((a, b) => a.startAt.localeCompare(b.startAt));
  const past = books.filter((b) => b.status === "COMPLETED");
  // The real catalog in admin order, in Azerbaijani (the sample tile names are only placeholders).
  const catRows = ((await api.categories("az").catch(() => [])) as { name: string; slug?: string; label?: string }[]).filter((c) => !/^other$/i.test(c.slug ?? c.name));
  const catCnt = new Map(offeredCategories(catRows, all).map((c) => [c.name, c.salonCount]));
  for (const r of ctx.roots) {
    setMob(!!r.closest(".mob"));
    // greeting
    r.querySelectorAll<HTMLElement>(".t-m.b7, .hello small").forEach((e) => { if (/^Salam/.test(txt(e))) e.textContent = ctx.name ? `Salam, ${ctx.name.split(" ")[0]}` : "Salam"; });
    // next visit + rebook
    const live = r.querySelector<HTMLElement>(".live");
    const blk = live?.parentElement?.classList.contains("g12") ? live.parentElement : live;
    if (live) {
      const n = up[0];
      const rebook = Array.from(r.querySelectorAll<HTMLElement>(".card")).find((c) => /^Yenidən yazıl/.test(txt(c)));
      if (n) {
        const d = new Date(n.startAt); const days = Math.round((new Date(iso(d)).getTime() - new Date(iso(new Date())).getTime()) / 86400000);
        const k = live.querySelector(".k"); if (k) k.textContent = days <= 0 ? "BU GÜN" : days === 1 ? "SABAH" : `NÖVBƏTİ GÖRÜŞÜNÜZ · ${days} GÜN`;
        const when = `${azDate(d, true)} · ${d.toTimeString().slice(0, 5)}`;
        const t = live.querySelector<HTMLElement>(".row.sp > div > div:nth-child(2), .row.sp > b"); if (t) t.textContent = when;
        const sm = live.querySelector(".sm, .xs"); if (sm) sm.textContent = [(n.visitServices?.join(" + ") ?? n.serviceName), n.companyName, n.staffName].filter(Boolean).join(" · ");
        const im = live.querySelector<HTMLImageElement>(".ring img"); const cv = realCover(n.coverImageUrl); if (im) { im.src = cv ?? brandFallback(n.companyName, true); }
        live.querySelectorAll<HTMLElement>(".btn").forEach((b) => { const x = txt(b); if (/Rezervə bax|^Bax/.test(x)) go(b, `/bookings/${n.id}`); if (/Marşrut/.test(x)) act(b, `route:${n.addressFull ?? n.companyName}`); });
      }
      if (rebook) {
        const seen = new Set<string>(); const rows = past.filter((b) => !seen.has(String(b.companyId)) && seen.add(String(b.companyId))).slice(0, 3);
        const box = rebook.querySelector<HTMLElement>(":scope > div:nth-child(2)");
        if (rows.length && box) {
          box.innerHTML = rows.map((b) => `<div class="row gap12" data-go="/salon/${esc(String(b.companyId))}" style="cursor:pointer">${b.coverImageUrl ? `<img src="${esc(b.coverImageUrl)}" alt="">` : ""}<div><b class="ell sm">${esc(b.companyName)}</b><div class="xs t-m b7">${esc(b.serviceName ?? "")}</div><span class="xs vt b8 row">${ic("repeat")}${b.staffName ? "Eyni usta" : "Yenidən yaz"}</span></div></div>`).join("");
        }
      }
      if (!USE_MOCKS) { if (!up[0]) hide(live); if (rebook && !past.length) hide(rebook); if (!up[0] && (!rebook || !past.length)) hide(blk); }
      if (blk && blk !== live && (USE_MOCKS || up[0] || past.length)) hide(blk, false);
    }
    // sections
    const sec = (t: string) => section(r, t);
    const set = (title: string, sel: string, list: PublicSalon[], mk: (s: PublicSalon, i: number) => string, wire = true) => {
      const s = sec(title); if (!s) return;
      if (!list.length) { if (!USE_MOCKS) hideSec(s); return; } // live mode: no API data, no sample cards
      const els = fillCards(s.nodes, sel, list.map(mk));
      if (wire) wireSalons(els, list); else els.forEach((el, i) => go(el, salonPath(list[i])));
    };
    set("Sponsorlu", ".sc", featured.slice(0, 3), (s) => noLink(sponCard(toCard(s), 210)));
    set("Yaxınlıqda, indi açıq", ".sc", open, (s) => noLink(salonCard(toCard(s))));
    set("Yaxınlıqdakı kampaniyalar", ".sc", disc, (s) => noLink(campCard(toCard(s), 200)));
    const camp = sec("Yaxınlıqdakı kampaniyalar"); if (camp) camp.head.querySelectorAll(".t-m").forEach((e) => { if (/\d/.test(txt(e)) && !e.querySelector("b")) return; });
        set("Ən yüksək reytinq", ".card.row.gap16", rated.slice(0, 8), (s, i) => noLink(topRow(i + 1, { ...toCard(s), where: [s.city, `${s.reviewCount} rəy`].filter(Boolean).join(" · "), count: s.reviewCount })), false);
    const rt = sec("Ən yüksək reytinq"); if (rt) Array.from(rt.head.querySelectorAll<HTMLElement>(".t-m")).forEach((e) => { e.textContent = "Müştərilərin ən yüksək qiymətləndirdiyi salonlar"; });
    set("booqi-də yeni", ".sc", fresh.slice(0, 4), (s) => noLink(salonCard(toCard(s))));
    // look of the week + trending
    const lw = sec("Həftənin görünüşü");
    if (lw) {
      const g = lw.nodes.find((n) => n.querySelector(".look"));
      const lk = g?.querySelector<HTMLElement>(".look"); const tr = g ? Array.from(g.children).find((c) => c !== lk && c.matches(".card")) as HTMLElement | undefined : undefined;
      if (g && lk && top) fillWeekLook(lk, top); else if (!USE_MOCKS) hideSec(lw);
      
      if (tr) {
        const t = byWeek.filter((s) => (s.weeklyBookings ?? 0) > 0).slice(0, 4);
        const rows = tr.querySelector<HTMLElement>(":scope > div:nth-child(2)");
        if (t.length && rows) { rows.innerHTML = t.map((s, i) => { const p = toCard(s).photos[0]; return `<div class="row gap12" data-go="${esc(salonPath(s))}" style="cursor:pointer"><span class="rk">${i + 1}</span>${p ? `<img src="${esc(p)}" alt="">` : ""}<div><b class="ell">${esc(s.name)}</b><span class="proof"><i></i>Bu həftə ${s.weeklyBookings} rezerv</span></div></div>`; }).join(""); }
      }
    }
    // İlk 100
    const f1 = Array.from(r.querySelectorAll("b")).find((b) => own(b) === "İlk 100")?.closest<HTMLElement>(".card");
    if (f1 && (!(await flagOn("ilk100_home")) || (!first100.length && !USE_MOCKS))) hide(f1);
    if (f1) { if (first100.length) { const rings = Array.from(f1.querySelectorAll<HTMLElement>(".ring")); rings.forEach((rg, i) => { const s = first100[i], im = rg.querySelector("img"); const p = s && (toCard(s).photos[0] ?? s.logoUrl); if (!s || !im || !p) { rg.remove(); return; } im.src = p; go(rg, salonPath(s)); }); } }
    // Tövsiyə olunanlar: real recommendations fill the frame's own .look cards (photo, name, meta line, link)
    const rc = sec("Tövsiyə olunanlar");
    if (rc && !recs2.length && !USE_MOCKS) hideSec(rc);
    if (rc && recs2.length) {
      const cards = rc.nodes.flatMap((n) => Array.from(n.matches(".look") ? [n] : n.querySelectorAll<HTMLElement>(".look")));
      cards.forEach((el, i) => {
        const s = recs2[i]; if (!s) return; const c = toCard(s);
        const im = el.querySelector<HTMLImageElement>(":scope > img"); if (im && c.photos[0]) { im.src = c.photos[0]; im.alt = s.name; }
        const tl = el.querySelector(".tl"); if (tl) tl.textContent = s.name;
        const mt = el.querySelector(".mt"); if (mt) mt.textContent = [c.rating ? `★ ${c.rating.toFixed(1).replace(".", ",")}` : "", c.where].filter(Boolean).join(" · ");
        const chips = Array.from(el.querySelectorAll<HTMLElement>(".mchip")); chips.forEach((m, k) => { const t = c.chips[k]; if (t) m.textContent = t; else m.remove(); });
        const st = el.querySelector(".sticker"); if (st) { const tn = Array.from(st.childNodes).reverse().find((n) => n.nodeType === 3); if (tn) tn.textContent = ctx.token ? "Sizin üçün" : "Trenddə"; }
        go(el, salonPath(s));
      });
    }
    if (!USE_MOCKS) { // live mode: whatever the API did not fill stays out (frame sample looks, "backend lazımdır" cards)
      r.querySelectorAll<HTMLElement>(".look:not([data-lid])").forEach((e) => { if (e.getAttribute("data-go") === "/looks") hide(e); });
      r.querySelectorAll<HTMLElement>(".be").forEach((e) => hide(e.closest(".card") ?? e));
    }
    // reviews: real featured reviews (curated by the backend); no API data -> block hidden
    const rv = sec("Müştərilər nə deyir");
    if (rv) {
      if (!reviews.length) { if (!USE_MOCKS) hideSec(rv); }
      else fillCards(rv.nodes, ".card", reviews.slice(0, 3).map((x) => `<div class="card" style="padding:22px">${Array.from({ length: Math.max(1, Math.min(5, Math.round(x.rating))) }, () => '<svg class="ic icf star" style="width:16px;height:16px"><use href="#i-star"/></svg>').join("")}<div style="font-size:18px;font-weight:600;line-height:1.4;margin:12px 0">«${esc(x.comment)}»</div><div class="sm t-m b7">${esc(x.authorName)} · <span style="color:var(--ink)">${esc(x.salonName)}</span></div></div>`));
    }
    // categories: tiles come from the real catalog (admin controls names, order and visibility); the last "Hamısı" tile stays
    const tiles = Array.from(r.querySelectorAll<HTMLElement>(".cat"));
    let allTile = tiles.find((t) => /^Hamısı/.test(txt(t)));
    // Phone home has no "Hamısı" tile in the frame: the last block of the row becomes one, opening the full category list.
    if (!allTile && tiles.length && catRows.length >= tiles.length) {
      const last = tiles[tiles.length - 1];
      const all = last.cloneNode(false) as HTMLElement;
      all.innerHTML = '<span style="width:46px;height:46px;border-radius:50%;background:#fff;display:flex;align-items:center;justify-content:center;color:#6f52ed"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3.5" y="3.5" width="7" height="7" rx="2"/><rect x="13.5" y="3.5" width="7" height="7" rx="2"/><rect x="3.5" y="13.5" width="7" height="7" rx="2"/><rect x="13.5" y="13.5" width="7" height="7" rx="2"/></svg></span>Hamısı';
      last.replaceWith(all);
      tiles[tiles.length - 1] = all;
      allTile = all;
      go(all, "/categories");
    }
    tiles.filter((t) => t !== allTile).forEach((t, i) => {
      const c = catRows[i];
      if (!c) { hide(t); return; }
      const label = c.label || c.name;
      const art = catArt(`${c.slug ?? ""} ${c.name} ${label}`);
      const im = t.querySelector("img"); if (im && art) im.setAttribute("src", `/art/cat-${art}.webp`);
      const tn = Array.from(t.childNodes).find((n) => n.nodeType === 3 && (n.textContent ?? "").trim()); if (tn) tn.textContent = label;
      const l = Array.from(t.querySelectorAll("span")).find((e) => !e.children.length); const n = catCnt.get(c.name);
      if (l) { if (n) l.textContent = `${n} salon`; else hide(l); }
      go(t, `/search?category=${encodeURIComponent(c.name)}`);
    });
    purgeSamples(r);
  }
}
function fillWeekLook(lk: HTMLElement, l: Look) {
  const im = lk.querySelector("img"); if (im) { im.src = l.photoUrl; im.alt = l.title ?? ""; }
  const tl = lk.querySelector<HTMLElement>(".in > div:first-child"); if (tl) tl.textContent = l.title ?? l.serviceName ?? l.salonName;
  const mt = lk.querySelector(".mt"); if (mt) mt.textContent = [l.salonName, l.priceFrom != null ? `${fmt(l.priceFrom)} ${cur(l.currency)}-dan` : null, l.staffName].filter(Boolean).join(" · ");
  lk.querySelectorAll(".stack").forEach((e) => e.remove());
  const cnt = lk.querySelector<HTMLElement>(".in .row.sp > .row.gap8"); if (cnt) { cnt.textContent = l.weeklyBookings >= PROOF_MIN ? `${l.weeklyBookings} rezerv bu həftə` : ""; if (!(l.weeklyBookings >= PROOF_MIN)) hide(cnt); }
  lk.removeAttribute("data-act"); lk.setAttribute("data-lid", l.id); go(lk, `/looks/${l.id}`);
  lk.querySelectorAll<HTMLElement>(".btn").forEach((b) => { const t = txt(b); if (/istəyirəm/.test(t)) go(b, lookBookUrl(l)); else if (/Bütün/.test(t)) go(b, "/looks"); });
  const h = lk.querySelector<HTMLElement>(".hrt"); if (h) { act(h, "savelook"); h.classList.toggle("on", !!l.savedByMe); }
}
export const lookBookUrl = (l: Look, date?: string, time?: string) => {
  const q = new URLSearchParams(); if (l.serviceId) q.set("service", l.serviceId); if (l.staffId) q.set("staff", l.staffId); q.set("look", l.id); if (l.title) q.set("lt", l.title); if (l.photoUrl) q.set("lp", l.photoUrl); if (date && time) { q.set("date", date); q.set("time", time); }
  return `/booking/${encodeURIComponent(l.salonSlug || l.salonId)}?${q}`;
};

/** Cards into a grid box, or after the header rows when the box is the whole mobile frame (spacer divs are rebuilt). */
const putSig = new WeakMap<HTMLElement, string>();
function putCards(box: HTMLElement, cards: string[], empty: string): HTMLElement[] {
  // Same cards as last time (a hydrator re-run with unchanged data): leave the DOM alone, never remove-and-rebuild a visible block.
  const sig = cards.join("") + (cards.length ? "" : empty);
  const sel = box.querySelector(":scope > .srch, :scope > .chips, :scope > .row.gap8, :scope > .ttl") ? ":scope > .sc" : ".sc";
  if (putSig.get(box) === sig && box.isConnected) return Array.from(box.querySelectorAll<HTMLElement>(sel));
  putSig.set(box, sig);
  const mixed = !!box.querySelector(":scope > .srch, :scope > .chips, :scope > .row.gap8, :scope > .ttl");
  if (!mixed) {
    // patch the existing cards in place; only surplus / missing ones are removed / added
    const t = document.createElement("template"); t.innerHTML = cards.length ? cards.join("") : empty;
    const nu = Array.from(t.content.children) as HTMLElement[], cur_ = Array.from(box.children) as HTMLElement[];
    nu.forEach((n, i) => { const o = cur_[i]; if (o) morph(o, n); else box.append(n); });
    cur_.slice(nu.length).forEach((o) => o.remove());
    return Array.from(box.querySelectorAll<HTMLElement>(".sc"));
  }
  const oldSc = Array.from(box.querySelectorAll<HTMLElement>(":scope > .sc"));
  if (cards.length && oldSc.length) { // mobile list: patch the cards in place, add/remove only the difference
    const t = document.createElement("template"); t.innerHTML = cards.join("");
    const nu = Array.from(t.content.children) as HTMLElement[];
    box.querySelectorAll(":scope > [data-empty]").forEach((e) => e.remove());
    nu.forEach((n, i) => { const o = oldSc[i]; if (o) morph(o, n); else { box.append(document.createElement("div")); box.append(n); } });
    oldSc.slice(nu.length).forEach((o) => { const sp = o.nextElementSibling; if (sp && sp.matches(":empty")) sp.remove(); o.remove(); });
    return Array.from(box.querySelectorAll<HTMLElement>(":scope > .sc"));
  }
  box.querySelectorAll(":scope > .sc, :scope > div:empty, :scope > [data-empty]").forEach((e) => e.remove());
  box.insertAdjacentHTML("beforeend", cards.length ? cards.join("<div></div>") : `<div data-empty>${empty}</div>`);
  return Array.from(box.querySelectorAll<HTMLElement>(":scope > .sc"));
}

// ---- search (W04) -------------------------------------------------------------------------------------------------
/** The frame's sample filter chips are replaced by the real, URL-driven filter bar; the active ones also show as removable chips under the bar. */
function mountFilterUi(r: HTMLElement) {
  const bar = r.querySelector<HTMLElement>(".chips"); if (!bar) return;
  const src = { getAll: () => lastAll };
  if (!bar.hasAttribute("data-fui")) {
    bar.setAttribute("data-fui", "");
    Object.assign(bar.style, { overflowX: "auto", overflowY: "hidden", scrollbarWidth: "none", minWidth: "0", flex: "1" });
    const sb = r.querySelector<HTMLElement>(".srch"); if (sb && r.querySelector(".hd")) { sb.style.width = "340px"; sb.style.flex = "none"; }
  }
  mountInto(bar, createElement(FilterChips, { src }));
  const cnt = Array.from(r.querySelectorAll<HTMLElement>("b, div, span")).find((e) => /^\d+ salon(,| ·|$)/.test(own(e)));
  const rowEl = cnt && (cnt.parentElement?.matches(".row") ? cnt.parentElement : cnt);
  if (rowEl && !r.querySelector("[data-fa]")) { const d = document.createElement("div"); d.setAttribute("data-fa", ""); rowEl.after(d); }
  const fa = r.querySelector<HTMLElement>("[data-fa]"); if (fa) mountInto(fa, createElement(ActiveFilters, { src }));
  // sample controls that did nothing useful now: the old "Filtrlər" pill and the sort chip (sorting lives in the bar)
  r.querySelectorAll<HTMLElement>("span, div, .btn, .chip").forEach((e) => { if (e.children.length > 3 || e.closest(".map,[data-fui],[data-fa]")) return; const t = txt(e); if (/^Filtrlər(\s·\s\d+)?$/.test(t) || (/^Ən yaxın$/.test(t) && e.classList.contains("chip"))) hide(e); });
}
function searchLine(s: PublicSalon, d: number | null | undefined): string {
  const c = toCard(s, d);
  const top = s.topServices?.[0];
  const line = [s.city, d != null ? km(d) : null, top ? `${top}${s.minPrice != null ? ` ${fmt(s.minPrice)} ${cur(s.currency)}` : ""}` : null].filter(Boolean).join(" · ");
  return searchCard(c, line);
}
// ---- real map (MapLibre, lazy) ------------------------------------------------------------------------------------
type Area = { key: string; w: number; s: number; e: number; n: number };
let area: Area | null = null;
let lastList: PublicSalon[] = [];
let lastKey = "";
const hasGeo = (s: PublicSalon) => s.latitude != null && s.longitude != null;
/** Map pin text: the salon's rating when it has one, else its minimum price, else its name initial (never a dash). */
const pinLabel = (s: PublicSalon) => (s.ratingAverage ? `★ ${rate(s.ratingAverage)}` : s.minPrice != null ? `${fmt(s.minPrice)} ${cur(s.currency)}` : (s.name.trim()[0] ?? "B").toUpperCase());
const miniHtml = (s: PublicSalon) => {
  const cv = realCover(s.coverImageUrl) ?? brandFallback(s.name, true);
  return `<img src="${esc(cv)}" alt="" style="width:100%;height:120px;object-fit:cover"><div style="padding:12px 14px;color:var(--ink,#1d1730)"><div class="row sp"><b style="color:var(--ink,#1d1730)">${esc(s.name)}</b><span class="b7 sm">${s.ratingAverage ? `★ ${rate(s.ratingAverage)}` : ""}</span></div><div class="row gap8 sm b7" style="margin-top:6px;flex-wrap:wrap">${s.openNow ? `<span class="ok" style="height:24px;font-size:12px"><span class="dotg"></span>Açıqdır</span>` : ""}${s.minPrice != null ? `<span>${esc(fmt(s.minPrice))} ${esc(cur(s.currency))}-dan</span>` : ""}</div><div class="sm t-m b7" style="margin-top:4px">${esc([s.city, s.businessAddress].filter(Boolean).join(" · "))}</div><div class="row" style="gap:6px;margin-top:10px;flex-wrap:wrap">${(s.topServices ?? []).slice(0, 2).map((t) => `<span class="mchip">${esc(t)}</span>`).join("")}</div></div>`;
};
/** Mounts a live map into a spec `.map` frame: pins = the spec's rating pin, mini card = the spec's card, chip = "Bu ərazidə axtar". */
async function liveMap(host: HTMLElement, mini: HTMLElement | null, chip0: HTMLElement | null, circs: HTMLElement | null, ctx: Ctx, rerun: () => void, getList: () => PublicSalon[], full = false) {
  chip0?.remove(); // the design's "search this area" chip had no readable label (white on white): no blank pill over the map
  const chip = chip0;
  const { mountMap } = await import("./livemap");
  const sal = () => getList().filter(hasGeo);
  const toPts = () => sal().map((s) => ({ id: String(s.id), lat: s.latitude as number, lng: s.longitude as number, label: pinLabel(s) }));
  let cur_: string | null = null;
  const place = () => {
    if (!mini || !cur_) return; const p = ctl.px(cur_); if (!p) return; const W = host.clientWidth;
    const up = p.y - 292 >= 8;
    mini.style.left = `${Math.max(8, Math.min(W - 308, p.x - 150))}px`; mini.style.top = `${up ? p.y - 292 : p.y + 14}px`;
  };
  const sel = (id: string | null) => {
    cur_ = id; const s = id ? sal().find((x) => String(x.id) === id) : null;
    ctx.roots.forEach((r) => { r.querySelectorAll<HTMLElement>(".sc[data-sid]").forEach((c) => { const on = !!id && c.getAttribute("data-sid") === id; c.style.boxShadow = on ? "0 0 0 2px #6f52ed" : ""; c.style.borderRadius = on ? "20px" : c.style.borderRadius; if (on) c.scrollIntoView({ block: "nearest", behavior: "smooth" }); }); });
    if (!mini) return;
    if (!s) { hide(mini); return; }
    mini.innerHTML = miniHtml(s); mini.style.display = ""; mini.style.cursor = "pointer"; mini.removeAttribute("data-go"); mini.onclick = (e) => { e.stopPropagation(); location.href = salonPath(s); }; place();
  };
  host.setAttribute("data-map-loading", "1");
  let ctl!: Awaited<ReturnType<typeof mountMap>>;
  const showChip = (t: string) => { if (!chip) return; chip.style.display = ""; const n = chip.lastChild; if (n && n.nodeType === 3) n.textContent = t; };
  ctl = await mountMap(host, {
    points: toPts(), dark: !!host.closest(".dk"), zoomButtons: !!circs, scrollHint: !full,
    onSelect: sel, onMove: place,
    onMoved: () => showChip("Bu ərazidə axtar"),
  });
  host.removeAttribute("data-map-loading"); host.classList.add("live");
  if (chip) { hide(chip); chip.setAttribute("role", "button"); chip.setAttribute("tabindex", "0"); chip.style.cursor = "pointer";
    const run = () => { const b = ctl.getBounds(); if (!b) return; if (area && area.key === lastKey && chip.textContent?.includes("sil")) { area = null; hide(chip); rerun(); return; } area = { key: lastKey, w: b.getWest(), s: b.getSouth(), e: b.getEast(), n: b.getNorth() }; showChip("Ərazi filtrini sil"); rerun(); };
    chip.removeAttribute("data-go"); chip.onclick = (e) => { e.stopPropagation(); e.preventDefault(); chip.removeAttribute("data-go"); run(); }; chip.onkeydown = (e) => { if (e.key === "Enter") { e.stopPropagation(); run(); } }; }
  const own_ = host as HTMLElement & { _ctl?: typeof ctl; _sel?: (id: string | null) => void; _pts?: () => ReturnType<typeof toPts> };
  own_._ctl = ctl; own_._sel = sel; own_._pts = toPts;
  return ctl;
}
type HostX = HTMLElement & { _ctl?: import("./livemap").MapCtl; _sel?: (id: string | null) => void; _pts?: () => import("./livemap").GeoSalon[]; _key?: string };
/** Desktop: the map column is sticky and exactly the visible viewport height under the header + filter bar; the list scrolls with the page. */
function stickMap(map: HTMLElement) {
  if (map.hasAttribute("data-stuck") || !map.getClientRects().length) return;
  const grid = map.parentElement, site = map.closest<HTMLElement>(".site"); if (!grid || !site) return;
  const top = Math.round(map.getBoundingClientRect().top + window.scrollY);
  map.setAttribute("data-stuck", "");
  // the frame carries a fixed pixel height (spec artboard): drop it so the page is exactly as tall as the list or the viewport, never more
  site.style.overflow = "visible"; site.style.minHeight = "0"; site.style.height = "auto";
  const hd = site.querySelector<HTMLElement>(":scope > .hd"), bar = hd?.nextElementSibling as HTMLElement | null;
  if (hd && bar) {
    const hh = Math.round(hd.getBoundingClientRect().height);
    Object.assign(hd.style, { position: "sticky", top: "0", zIndex: "30", background: "var(--canvas)" });
    Object.assign(bar.style, { position: "sticky", top: `${hh}px`, zIndex: "29" });
  }
  grid.style.height = "auto"; grid.style.minHeight = `calc(100dvh - ${top}px)`; grid.style.alignItems = "start";
  Object.assign(map.style, { position: "sticky", top: `${top}px`, height: `calc(100dvh - ${top}px)` });
  (grid.firstElementChild as HTMLElement | null)?.style.setProperty("overflow", "visible");
}
/** Blue dot for a known position; "Yaxında" centres on it; an empty map falls back to the chosen (or default) city's centre. */
function syncMap(map: HostX) {
  const c = map._ctl; if (!c) return;
  const me = getUserPos(); c.setMe(me);
  const fs = parseSearch(lastKey);
  if (me && fs.near) c.flyTo(me.lat, me.lng, 13);
  else if (!lastList.some(hasGeo)) { const city = cityById(fs.city) ?? DEFAULT_CITY; c.flyTo(city.lat, city.lng, 11); }
}
function mapPins(r: HTMLElement, list: PublicSalon[], ctx: Ctx) {
  const map = r.querySelector<HTMLElement>(".map") as HostX | null; if (!map) return;
  stickMap(map);
  const mini = Array.from(map.querySelectorAll<HTMLElement>(".card")).find((c) => c.style.position === "absolute" && c.querySelector("img") && c.querySelector("b")) ?? null;
  const chip = Array.from(map.querySelectorAll<HTMLElement>(".chip")).find((c) => /ərazidə/.test(c.textContent ?? "")) ?? null;
  const circs = (Array.from(map.children) as HTMLElement[]).find((c) => c.querySelector(":scope > .circ")) ?? null;
  lastList = list;
  const geo = list.filter(hasGeo);
  // the frame's drawn pins, "me" dot, sample salon card and "search this area" chip are design art, never results: gone before the first look
  map.querySelectorAll(":scope > .pin, :scope > .park, :scope > .me-dot").forEach((e) => e.remove());
  if (mini && !map._ctl) hide(mini); if (chip && !map._ctl) hide(chip);
  const rerun = () => { void search(ctx); };
  const pts = geo.map((s) => ({ id: String(s.id), lat: s.latitude as number, lng: s.longitude as number, label: pinLabel(s) }));
  if (map._ctl) { const fitIt = map._key !== lastKey || !area; map._key = lastKey; map._ctl.setPoints(pts, fitIt); if (fitIt) { map._sel?.(null); if (chip && !area) hide(chip); syncMap(map); } return; }
  map._key = lastKey; if (mini) hide(mini);
  const sh = () => (map as HostX & { _l?: PublicSalon[] })._l ?? [];
  (map as HostX & { _l?: PublicSalon[] })._l = list;
  // one map per frame: `booqi:ready` and the 3.5s fallback may both call this
  const io = () => { if (map._ctl || (map as HostX & { _boot?: boolean })._boot) return; (map as HostX & { _boot?: boolean })._boot = true; void liveMap(map, mini, chip, circs, ctx, rerun, () => lastList).then((c) => { c.setPoints(lastList.filter(hasGeo).map((s) => ({ id: String(s.id), lat: s.latitude as number, lng: s.longitude as number, label: pinLabel(s) })), true); syncMap(map); }).catch(() => { (map as HostX & { _boot?: boolean })._boot = false; }); };
  void sh;
  // lazy: after the data and first paint
  if (!map.getClientRects().length) return; // hidden twin frame (390 vs 1512): never boot a second map in display:none
  const later = () => (window.requestIdleCallback ?? ((f: () => void) => setTimeout(f, 200)))(io, { timeout: 1500 } as never);
  later(); // the live map mounts right after the first results (empty results too: a map without pins, never the sample one)
}
/** Full-screen map for 390: the same map, a "Siyahı" button returns to the list. */
function openMapSheet(ctx: Ctx) {
  const root = ctx.roots.find((r) => r.offsetParent !== null && !r.querySelector(".map")) ?? ctx.roots[ctx.roots.length - 1]; if (!root) return;
  if (root.querySelector("[data-mapsheet]")) return;
  const sh = document.createElement("div"); sh.setAttribute("data-mapsheet", ""); sh.setAttribute("role", "dialog"); sh.setAttribute("aria-modal", "true"); sh.setAttribute("aria-label", "Xəritə");
  sh.className = "map"; sh.style.cssText = "position:fixed;inset:0;z-index:300;margin:0;border-radius:0;height:100dvh";
  sh.innerHTML = `<div class="card" style="position:absolute;z-index:4;width:300px;overflow:hidden;display:none"></div><span class="chip" style="position:absolute;z-index:4;left:50%;top:max(64px,calc(env(safe-area-inset-top) + 56px));transform:translateX(-50%);box-shadow:var(--sh);white-space:nowrap"><svg class="ic" aria-hidden="true"><use href="#i-refresh"/></svg>Bu ərazidə axtar</span><div style="position:absolute;z-index:4;right:14px;bottom:110px;display:flex;flex-direction:column;gap:8px"><span class="circ"><svg class="ic" aria-hidden="true"><use href="#i-plus"/></svg></span><span class="circ"><svg class="ic" aria-hidden="true"><use href="#i-minus"/></svg></span><span class="circ"><svg class="ic" aria-hidden="true"><use href="#i-locate"/></svg></span></div><span class="btn btn-ink s" role="button" tabindex="0" data-sheetlist style="position:absolute;z-index:5;left:50%;transform:translateX(-50%);bottom:max(28px,calc(env(safe-area-inset-bottom) + 20px));box-shadow:0 10px 24px -8px rgba(29,23,48,.6)"><svg class="ic" aria-hidden="true"><use href="#i-grid"/></svg>Siyahı</span>`;
  sh.insertAdjacentHTML("beforeend", `<span class="circ" role="button" tabindex="0" aria-label="Bağla" data-sheetclose style="position:absolute;z-index:5;left:14px;top:max(14px,calc(env(safe-area-inset-top) + 8px));cursor:pointer"><svg class="ic" aria-hidden="true"><use href="#i-x"/></svg></span>`);
  root.appendChild(sh);
  const close = () => { (sh as HostX)._ctl?.destroy(); sh.remove(); document.removeEventListener("keydown", esc_); };
  const esc_ = (e: KeyboardEvent) => { if (e.key === "Escape") close(); };
  document.addEventListener("keydown", esc_);
  const lb = sh.querySelector<HTMLElement>("[data-sheetlist]")!; lb.onclick = close; lb.onkeydown = (e) => { if (e.key === "Enter") close(); };
  const cx = sh.querySelector<HTMLElement>("[data-sheetclose]")!; cx.onclick = (e) => { e.stopPropagation(); close(); }; cx.onkeydown = (e) => { if (e.key === "Enter") close(); };
  const mini = sh.querySelector<HTMLElement>(".card"); const chip = sh.querySelector<HTMLElement>(".chip"); const circs = sh.querySelector<HTMLElement>(":scope > div");
  void liveMap(sh, mini, chip, circs, ctx, () => { void search(ctx).then(() => (sh as HostX)._ctl?.setPoints(lastList.filter(hasGeo).map((s) => ({ id: String(s.id), lat: s.latitude as number, lng: s.longitude as number, label: pinLabel(s) })), false)); }, () => lastList, true)
    .then((c) => { c.setPoints(lastList.filter(hasGeo).map((s) => ({ id: String(s.id), lat: s.latitude as number, lng: s.longitude as number, label: pinLabel(s) })), true); { const me = getUserPos(); c.setMe(me); if (me && parseSearch(lastKey).near) c.flyTo(me.lat, me.lng, 13); } lb.focus(); }).catch(() => {});
}
/** Hovering a list card highlights its pin. */
function hoverLink(r: HTMLElement) {
  const x = r as HTMLElement & { _hv?: boolean }; if (x._hv) return; x._hv = true;
  const m = () => document.querySelector<HTMLElement>("[data-mapsheet]") ?? r.querySelector<HTMLElement>(".map");
  r.addEventListener("mouseover", (e) => { const c = (e.target as HTMLElement).closest<HTMLElement>(".sc[data-sid]"); (r.querySelector<HTMLElement>(".map") as HostX | null)?._ctl?.hover(c?.getAttribute("data-sid") ?? null); void m; });
  r.addEventListener("mouseleave", () => (r.querySelector<HTMLElement>(".map") as HostX | null)?._ctl?.hover(null));
}
let lastAll: PublicSalon[] = [];
let searchRun = 0; // rapid chip/filter taps start overlapping runs: only the newest renders (each render rebuilds ~100 cards and the map pins)
async function search(ctx: Ctx) {
  const my = ++searchRun;
  const all = await loadSalons();
  if (my !== searchRun) return;
  if (ctx.token) savedIds = new Set((await api.savedSalons(ctx.token).catch(() => [])).map(String));
  lastAll = all;
  const fs = parseSearch(ctx.here.split("?")[1] ?? "");
  const { cat, pmin, pmax, rmin, sort } = fs;
  const q = ctx.q.toLowerCase();
  // The date filter asks the API for salons with a free slot that day. If that call fails the filter is skipped (never "0 salons").
  let dateIds: Set<string> | null = null; let dateFailed = false;
  if (fs.date) { try { dateIds = new Set((await api.salons({ date: fs.date })).map((s) => String(s.id))); } catch { dateFailed = true; } }
  const base = (drop = "") => {
    let l = all.slice();
    if (q && drop !== "q") l = l.filter((s) => `${hay(s)} ${s.city ?? ""} ${s.businessAddress ?? ""}`.toLowerCase().includes(q) || (s.matchedService?.name ?? "").toLowerCase().includes(q));
    if (dateIds && drop !== "date") l = l.filter((s) => dateIds!.has(String(s.id)));
    if (rmin && drop !== "rating") l = l.filter((s) => (s.ratingAverage ?? 0) >= rmin);
    if (cat && drop !== "cat") l = l.filter((s) => salonInCat(s, cat));
    if (fs.open && drop !== "open") l = l.filter((s) => s.openNow === true);
    if ((pmin || pmax) && drop !== "price") l = l.filter((s) => s.minPrice != null && s.minPrice >= pmin && (!pmax || s.minPrice <= pmax));
    if (fs.city && drop !== "city") l = l.filter((s) => salonInCity(s, fs.city));
    return l;
  };
  let list = base();
  let note = dateFailed ? "Tarix üzrə boş vaxtlar yüklənmədi, filtr tətbiq olunmadı" : "";
  lastKey = ctx.here.split("?")[1] ?? "";
  if (area && area.key !== lastKey) area = null;
  if (area) { const A = area; list = list.filter((s) => !hasGeo(s) ? false : (s.latitude as number) >= A.s && (s.latitude as number) <= A.n && (s.longitude as number) >= A.w && (s.longitude as number) <= A.e); }
  const dmap = new Map<string, number | null>();
  const me = getUserPos(); // position known (asked once, kept in memory/sessionStorage): distances show on cards even without "Yaxında"
  if (me) list.forEach((s) => dmap.set(String(s.id), dist(me, s)));
  if (fs.near) {
    if (!me) note = HINT;
    else list = list.filter((s) => dmap.get(String(s.id)) != null).sort((a, b) => dmap.get(String(a.id))! - dmap.get(String(b.id))!);
  }
  if (sort === "rating") list = list.slice().sort((a, b) => (b.ratingAverage ?? 0) - (a.ratingAverage ?? 0) || b.reviewCount - a.reviewCount);
  else if (sort === "price") list = list.slice().sort((a, b) => (a.minPrice ?? 1e9) - (b.minPrice ?? 1e9));
  if (my !== searchRun) return;
  lastList = list; // the phone has no inline map in its frame, but the full-screen sheet reads the list
  // Empty result: what would the user get with one filter less? (counts come from the same pipeline, so they are exact)
  const alts: [string, string, number][] = [];
  if (!list.length) {
    const drops: [string, string, boolean][] = [["date", "Tarix filtrini sil", !!dateIds], ["cat", "Xidmət filtrini sil", !!cat], ["price", "Qiymət filtrini sil", !!(pmin || pmax)], ["rating", "Reytinq filtrini sil", !!rmin], ["open", "«İndi açıqdır» filtrini sil", fs.open], ["city", "Şəhər filtrini sil", !!fs.city], ["q", "Axtarış sözünü sil", !!q]];
    for (const [k, label, on] of drops) { if (!on) continue; const n = base(k).length; if (n) alts.push([k, label, n]); }
    if (dateIds && fs.date) { // the nearest days after the chosen one that have free slots
      const d0 = parseIso(fs.date)!; const days = [1, 2, 3].map((i) => iso(addDays(d0, i))).filter((d) => d >= iso(new Date()));
      const got = await Promise.all(days.map((d) => api.salons({ date: d }).then((r) => [d, base("date").filter((x) => r.some((y) => String(y.id) === String(x.id))).length] as const).catch(() => [d, 0] as const)));
      if (my !== searchRun) return;
      got.forEach(([d, n]) => { if (n) alts.push([`day:${d}`, `${dateLabel(d)} · ${n} salon`, n]); });
    }
  }
  const alt = alts.length ? `<div class="t-m sm" style="margin:0 0 10px">Bunlardan birini sınayın:</div><div style="display:flex;flex-wrap:wrap;gap:8px;justify-content:center;margin-bottom:16px">${alts.map(([k, l, n]) => `<span class="chip" role="button" tabindex="0" data-act="altf:${esc(k)}" style="cursor:pointer">${esc(l)}${k.startsWith("day:") ? "" : ` · ${n} salon`}</span>`).join("")}</div>` : "";
  const anyFilter = !!(q || fs.date || cat || pmin || pmax || rmin || fs.open || fs.city || fs.near);
  const empty = emptyCard("Bu filtrlərə uyğun salon tapılmadı", q && !fs.date && !cat && !pmin && !pmax && !rmin && !fs.open && !fs.city ? `«${esc(ctx.q)}» üçün nəticə yoxdur. Başqa söz yazın.` : "Filtrləri dəyişin və ya hamısını təmizləyin.", `${alt}${anyFilter ? `<span class="btn btn-ol" role="button" tabindex="0" data-act="clearf:all" style="cursor:pointer">Filtrləri təmizlə</span>` : ""}`, true);
  for (const r of ctx.roots) {
    mountFilterUi(r);
    r.querySelectorAll<HTMLElement>(".card").forEach((c) => { if (c.style.position === "absolute" && /^Qiymət/.test(txt(c))) hide(c); });
    // the results header and the mobile "Xəritə" pill both carry the count; "N salon göstər" (filter panel) is a different button
    const cnts = Array.from(r.querySelectorAll<HTMLElement>("b, div, span")).filter((e) => /^\d+ salon(,| ·|$)/.test(own(e)));
    cnts.forEach((e) => { e.textContent = `${list.length} salon${ctx.q ? ` · «${ctx.q}»` : ""}`; });
    const rowEl = cnts[0] && (cnts[0].parentElement?.matches(".row") ? cnts[0].parentElement : cnts[0]);
    if (rowEl) { // a visible hint line (not part of the count) under the filter chips
      let fn = r.querySelector<HTMLElement>("[data-fn]");
      if (!fn) { fn = document.createElement("div"); fn.setAttribute("data-fn", ""); fn.setAttribute("role", "status"); fn.style.cssText = "margin:0 0 12px;font-size:13.5px;color:var(--muted)"; (r.querySelector("[data-fa]") ?? rowEl).after(fn); }
      fn.textContent = note; fn.style.display = note ? "" : "none";
    }
    mapPins(r, list, ctx); hoverLink(r);
    r.querySelectorAll<HTMLElement>(".btn-ink").forEach((x) => { if (/^Xəritə/.test(txt(x))) act(x, "openmap"); });
    // The card container is remembered on the root: an empty result replaces every .sc with the empty state, and without this
    // the next render (filter removed) found no .sc, skipped the frame and left the empty state on screen.
    const rx = r as HTMLElement & { _sbox?: HTMLElement };
    const box = rx._sbox?.isConnected ? rx._sbox : r.querySelector<HTMLElement>(".sc")?.parentElement ?? null;
    if (!box) continue;
    rx._sbox = box;
    window.dispatchEvent(new Event("booqi:search"));
    wireSalons(putCards(box, list.map((s) => noLink(searchLine(s, dmap.get(String(s.id))))), empty), list);
  }
  markLive(ctx); // first real results are on screen: the loading veil may go
}
/** Lifts the loading veil of the search frames (CSS: [data-spec=W04]:not([data-live]) > .w04sk). */
function markLive(ctx: Ctx) { ctx.roots.forEach((r) => r.setAttribute("data-live", "")); }
/** The salon list could not be loaded: say so (with a retry) instead of leaving the veil or the design's sample cards. */
function failSearch(ctx: Ctx) {
  for (const r of ctx.roots) {
    r.querySelectorAll<HTMLElement>(".map .pin, .map .me-dot, .map .park").forEach((e) => e.remove());
    const cnt = Array.from(r.querySelectorAll<HTMLElement>("b, div, span")).find((e) => /^\d+ salon(,| ·|$)/.test(own(e))); if (cnt) cnt.textContent = "";
    const rx = r as HTMLElement & { _sbox?: HTMLElement }; const box = rx._sbox ?? r.querySelector<HTMLElement>(".sc")?.parentElement; if (!box) continue; rx._sbox = box;
    box.innerHTML = emptyCard("Salonlar yüklənmədi", "Bağlantını yoxlayın və yenidən cəhd edin.", `<span class="btn btn-ol" role="button" tabindex="0" data-act="retrys" style="cursor:pointer">Yenidən yoxla</span>`, true);
  }
  markLive(ctx);
}

// ---- looks (W02 / W03 / saved) ------------------------------------------------------------------------------------
const KW: Record<string, string[]> = { "saç": ["saç", "hair"], "dırnaq": ["dırnaq", "nail", "manik", "gel"], "kirpik": ["kirpik", "lash"], "qaş": ["qaş", "brow"], "barber": ["barber", "bərbər", "saqqal", "fade", "beard"], "makiyaj": ["makiyaj", "makeup", "make-up"], "baxım": ["baxım", "spa", "care", "masaj", "massage", "facial"] };
type Feed = { mode: "forYou" | "nearby" | "trend"; cat: string; items: Look[]; idx: number; note: string; saved: Set<string>; liked: Set<string>; tab: "salons" | "looks" };
export const feed: Feed = { mode: "forYou", cat: "Hamısı", items: [], idx: 0, note: "", saved: new Set(), liked: new Set(), tab: "salons" };
const lookText = (l: Look) => `${l.category ?? ""} ${l.tags.join(" ")} ${l.title ?? ""} ${l.serviceName ?? ""}`.toLowerCase();
const catOf = (items: Look[]) => (feed.cat === "Hamısı" ? items : items.filter((l) => (KW[feed.cat.toLowerCase()] ?? [feed.cat.toLowerCase()]).some((w) => lookText(l).includes(w))));
const lookMt = (l: Look) => [l.salonName, l.priceFrom != null ? `${fmt(l.priceFrom)} ${cur(l.currency)}-dan` : null].filter(Boolean).join(" · ");
const lookHtml = (l: Look, st: string) => `<div class="look" style="${esc(st)}" data-lid="${esc(l.id)}"><img src="${esc(l.photoUrl)}" alt="${esc(l.title ?? "")}" loading="lazy"><span class="hrt${feed.saved.has(l.id) ? " on" : ""}">${ic("heart", feed.saved.has(l.id) ? "icf" : "")}</span><div class="in">${l.weeklyBookings > 0 ? `<span class="proof" style="background:#fff;margin-bottom:8px"><i></i>Bu həftə ${l.weeklyBookings} nəfər</span><br>` : ""}<div class="tl">${esc(l.title ?? l.serviceName ?? l.salonName)}</div><div class="mt">${esc(lookMt(l))}</div></div></div>`;
async function loadFeed(ctx: Ctx) {
  feed.note = "";
  if (ctx.token) feed.saved = new Set((await api.savedLooks(ctx.token)).items.map((l) => l.id));
  let pos: { lat: number; lng: number } | null = null;
  if (feed.mode === "nearby") { pos = await getPos(); if (!pos) { feed.items = []; feed.note = "Yaxındakı görünüşlər üçün brauzerdə məkan icazəsi verin."; return; } }
  feed.items = (await api.looks({ mode: feed.mode, limit: 50, ...(pos ?? {}) })).items;
}
const share = async (l: Look | undefined) => { if (!l) return; const url = `${location.origin}/looks/${l.id}`; try { if (navigator.share) await navigator.share({ title: l.title ?? l.salonName, url }); else await navigator.clipboard.writeText(url); } catch { /* cancelled */ } };

function renderLooks(ctx: Ctx) {
  const items = catOf(feed.items);
  const cur0 = items[Math.min(feed.idx, Math.max(items.length - 1, 0))];
  for (const r of ctx.roots) {
    const mob = !!r.closest(".mob");
    r.querySelectorAll<HTMLElement>(".segc > span").forEach((s, i) => { const m = (["forYou", "nearby", "trend"] as const)[i]; if (m) { s.classList.toggle("on", feed.mode === m); act(s, `mode:${m}`); } });
    r.querySelectorAll<HTMLElement>(".chips .chip").forEach((c) => { const t = txt(c); if (/vaxtı olan/.test(t)) { hide(c.parentElement!.matches(".chips") ? c : c.parentElement); return; } c.classList.toggle("on", t === feed.cat); act(c, `cat:${t}`); });
    if (!mob) {
      const box = r.querySelector<HTMLElement>(".look")?.parentElement; if (!box) continue;
      if (!(box as HTMLElement & { _st?: string[] })._st) (box as HTMLElement & { _st?: string[] })._st = Array.from(box.querySelectorAll<HTMLElement>(".look")).slice(0, 6).map((e) => e.getAttribute("style") ?? "");
      const st = (box as HTMLElement & { _st?: string[] })._st!;
      const fade = Array.from(r.querySelectorAll<HTMLElement>("div[style*='linear-gradient(transparent,var(--canvas))']")); fade.forEach((f) => hide(f, !items.length));
      if (!items.length) { box.innerHTML = fanEmpty(feed.note ? "Məkan lazımdır" : "Hələ görünüş yoxdur", feed.note || "Salonlar real işlərini yüklədikcə burada görünəcək. Gələnə qədər salonlara baxın və bəyəndiyinizi seçin.", feed.note ? "" : `<span class="btn btn-v" data-go="/search" style="cursor:pointer"><svg class="ic" aria-hidden="true"><use href="#i-search"/></svg>Salonları kəşf et</span><span class="btn btn-ol" data-go="/" style="cursor:pointer">Ana səhifə</span>`); continue; }
      const els = fillBox(box, items.map((l, i) => lookHtml(l, st[i % st.length])).join(""));
      els.forEach((el, i) => { go(el, `/looks/${items[i].id}`); act(el.querySelector(".hrt"), "savelook"); });
    } else {
      const mb = r.querySelector<HTMLElement>(".mb"); if (!mb) continue; const kids = Array.from(mb.children) as HTMLElement[];
      const [bg, tabs, side, info] = kids; if (!bg || !info) continue;
      tabs?.querySelectorAll<HTMLElement>(":scope > span").forEach((s, i) => { const m = (["forYou", "nearby", "trend"] as const)[i]; if (m) { act(s, `mode:${m}`); s.style.opacity = feed.mode === m ? "" : ".75"; s.style.borderBottom = feed.mode === m ? `2px solid ${cur0 ? "#fff" : "#6d4cf0"}` : ""; } });
      mb.querySelectorAll("[data-empty]").forEach((e) => e.remove());
      if (tabs) tabs.style.color = cur0 ? "" : "#1d1730";
      if (!cur0) { [bg, side, info].forEach((e) => hide(e)); mb.insertAdjacentHTML("beforeend", `<div data-empty style="position:relative;margin:80px 16px 0;color:var(--ink,#fff)">${fanEmpty(feed.note ? "Məkan lazımdır" : "Hələ görünüş yoxdur", feed.note || "Salonlar real işlərini yüklədikcə burada görünəcək. Gələnə qədər salonlara baxın.", feed.note ? "" : `<span class="btn btn-v" data-go="/search" style="cursor:pointer"><svg class="ic" aria-hidden="true"><use href="#i-search"/></svg>Salonları kəşf et</span><span class="btn btn-ol" data-go="/" style="cursor:pointer">Ana səhifə</span>`, 260, false)}</div>`); continue; }
      [bg, side, info].forEach((e) => hide(e, false));
      const im = bg.querySelector("img"); if (im) { im.src = cur0.photoUrl; im.alt = cur0.title ?? ""; }
      const sd = Array.from(side?.children ?? []) as HTMLElement[];
      const ring = sd[0]; const lg = ring?.querySelector("img"); if (lg) { if (cur0.salonLogoUrl) lg.src = cur0.salonLogoUrl; else hide(ring); }
      sd.slice(1).forEach((d) => { const t = txt(d); const ico = d.querySelector("use")?.getAttribute("href") ?? "";
        if (/chat/.test(ico)) hide(d); // comments: no backend (commentCount not built)
        else if (/heart/.test(ico)) { act(d, "likelook"); const n = d.lastChild; if (n && n.nodeType === 3) n.textContent = String(cur0.likeCount); d.querySelector("svg")?.classList.toggle("icf", feed.liked.has(cur0.id)); }
        else if (/bookmark/.test(ico)) { act(d, "savelook"); d.lastChild && (d.lastChild.textContent = feed.saved.has(cur0.id) ? "Saxlanıb" : "Saxla"); d.querySelector("svg")?.classList.toggle("icf", feed.saved.has(cur0.id)); }
        else if (/send/.test(ico)) act(d, "share"); void t; });
      const chips = info.querySelector<HTMLElement>(".row.gap8"); if (chips && chips.querySelector(".chip")) { const cs = (chips.querySelector(".chip") as HTMLElement).getAttribute("style") ?? ""; chips.innerHTML = [cur0.category, cur0.serviceName, cur0.staffName].filter(Boolean).map((c) => `<span class="chip" style="${esc(cs)}">${esc(String(c))}</span>`).join(""); }
      const kk = Array.from(info.children) as HTMLElement[];
      const title = kk.find((e) => !e.className && !e.children.length && own(e)); if (title) title.textContent = cur0.title ?? cur0.serviceName ?? cur0.salonName;
      const srow = info.querySelector<HTMLElement>(".row.gap8.b7"); if (srow) { const avs = srow.querySelector("img")?.getAttribute("style") ?? "width:26px;height:26px;"; srow.innerHTML = `${cur0.salonLogoUrl ? `<img class="av" src="${esc(cur0.salonLogoUrl)}" alt="" style="${esc(avs)}">` : ""}${esc(cur0.salonName)}`; }
      const sm = info.querySelector<HTMLElement>(".sm"); if (sm) sm.textContent = [cur0.serviceName, cur0.durationMinutes ? (cur0.durationMinutes >= 60 ? `${Math.floor(cur0.durationMinutes / 60)} saat${cur0.durationMinutes % 60 ? ` ${cur0.durationMinutes % 60} dəq` : ""}` : `${cur0.durationMinutes} dəq`) : null, cur0.priceFrom != null ? `${fmt(cur0.priceFrom)} ${cur(cur0.currency)}-dan` : null, cur0.distanceKm != null ? km(cur0.distanceKm) : null].filter(Boolean).join(" · ");
      const pf = info.querySelector<HTMLElement>(".proof"); if (pf) { pf.innerHTML = `<i></i>Bu həftə ${cur0.weeklyBookings} nəfər bu görünüşə yazılıb`; hide(pf, !(cur0.weeklyBookings >= PROOF_MIN)); }
      info.querySelectorAll<HTMLElement>(".btn").forEach((b) => go(b, lookBookUrl(cur0)));
      const nx = info.querySelector<HTMLElement>(".circ"); if (nx) act(nx, "nextlook");
      go(bg, `/looks/${cur0.id}`);
    }
  }
}
async function looks(ctx: Ctx) { feed.idx = 0; await loadFeed(ctx); renderLooks(ctx); }

// ---- saved (me/saved on the W02 frame) ----------------------------------------------------------------------------
/** A saved salon from the favorites row, in the shape the salon card reads (fields the list does not send stay empty). */
const favSalon = (f: SavedSalon): PublicSalon => ({
  id: f.businessId, logoUrl: null, slug: null, name: f.name, currency: null, businessAddress: f.address, latitude: null, longitude: null, minPrice: null,
  hasTeam: false, coverImageUrl: f.coverImageUrl, ratingAverage: f.ratingAverage, reviewCount: f.reviewCount, createdAt: null, recentBookings: 0, category: f.category,
  onlineBookingEnabled: false, verified: false, featured: false, discountPercent: null, discountEndsOn: null,
});
async function saved(ctx: Ctx) {
  if (!ctx.token) { ctx.router.replace(`/signin?next=${encodeURIComponent(ctx.here)}`); return; }
  // The saved list comes from the favorites rows themselves (the server joins the salon name, address and cover).
  // Matching them against the public salon list dropped every salon outside that list, so the page looked empty.
  const [favs, all, sl] = await Promise.all([api.myFavorites(ctx.token).catch(() => [] as SavedSalon[]), loadSalons(), api.savedLooks(ctx.token)]);
  savedIds = new Set(favs.map((f) => String(f.businessId))); feed.saved = new Set(sl.items.map((l) => l.id));
  const mine = favs.map((f) => all.find((s) => String(s.id) === String(f.businessId)) ?? favSalon(f));
  for (const r of ctx.roots) {
    if (r.closest(".mob")) {
      const mb = r.querySelector<HTMLElement>(".mb"); if (!mb) continue;
      Array.from(mb.querySelectorAll<HTMLElement>(":scope > .row.gap8, :scope > .chips, :scope > .row.sp")).forEach((e) => hide(e));
      if (!mb.querySelector(":scope > .ttl")) mb.insertAdjacentHTML("afterbegin", `<div class="ttl">Saxlanılanlar</div>`);
      // "Salonlar | Görünüşlər": the desktop W26 tab switch (.segc)
      mb.querySelector(":scope > [data-stabs]")?.remove();
      mb.querySelector(":scope > .ttl")?.insertAdjacentHTML("afterend", `<div class="segc" data-stabs style="margin:12px 0 14px"><span class="${feed.tab === "salons" ? "on" : ""}" data-act="stab:salons" role="tab" tabindex="0" aria-selected="${feed.tab === "salons"}" style="cursor:pointer">Salonlar · ${mine.length}</span><span class="${feed.tab === "looks" ? "on" : ""}" data-act="stab:looks" role="tab" tabindex="0" aria-selected="${feed.tab === "looks"}" style="cursor:pointer">Görünüşlər · ${sl.items.length}</span></div>`);
      mb.querySelectorAll(":scope > [data-lk]").forEach((e) => e.remove());
      if (feed.tab === "looks") {
        putSig.delete(mb); // the salon cards / empty card are removed below; coming back must rebuild them, not skip as "unchanged"
        mb.querySelectorAll(":scope > .sc, :scope > div:empty, :scope > [data-empty]").forEach((e) => e.remove());
        mb.insertAdjacentHTML("beforeend", sl.items.length ? `<div data-lk style="columns:2;column-gap:12px">${sl.items.map((l, i) => lookHtml(l, `height:${i % 2 ? 190 : 250}px;margin-bottom:12px;break-inside:avoid;`)).join("")}</div>` : `<div data-lk>${emptyCard("Hələ saxlanılan görünüş yoxdur", "Görünüşlərdə yer işarəsinə toxunun, burada toplansın.", `<span class="btn btn-v" data-go="/looks" style="cursor:pointer">Görünüşlərə bax</span>`, false)}</div>`);
        Array.from(mb.querySelectorAll<HTMLElement>("[data-lk] .look")).forEach((el, i) => { go(el, `/looks/${sl.items[i].id}`); act(el.querySelector(".hrt"), "savelook"); });
        continue;
      }
      wireSalons(putCards(mb, mine.map((s) => noLink(salonCard(toCard(s)))), emptyCard("Hələ saxlanılan salon yoxdur", "Ürək işarəsinə toxunun, bəyəndiyiniz salon burada qalsın.", `<span class="btn btn-v" data-go="/search" style="cursor:pointer">Salon tap</span>`, false)), mine);
      continue;
    }
    const h1 = r.querySelector(".h1"); if (h1) h1.textContent = "Saxlanılanlar";
    const sub = h1?.nextElementSibling; if (sub) sub.textContent = "Bəyəndiyiniz salonlar və görünüşlər bir yerdə.";
    r.querySelectorAll(".chips").forEach((c) => hide(c));
    const seg = r.querySelectorAll<HTMLElement>(".segc > span"); const lbl = [`Salonlar · ${mine.length}`, `Görünüşlər · ${sl.items.length}`];
    seg.forEach((s, i) => { if (i > 1) { hide(s); return; } s.textContent = lbl[i]; s.classList.toggle("on", feed.tab === (i ? "looks" : "salons")); act(s, `stab:${i ? "looks" : "salons"}`); });
    const segc = r.querySelector<HTMLElement>(".segc"); if (segc) segc.style.gridTemplateColumns = "repeat(2,1fr)";
    const keep = r as HTMLElement & { _box?: HTMLElement | null };
    const box = (keep._box ??= r.querySelector<HTMLElement>(".look")?.parentElement ?? null); // the first render may empty the grid; keep it for the tab switch
    if (!box) continue;
    r.querySelectorAll<HTMLElement>("div[style*='linear-gradient(transparent,var(--canvas))']").forEach((f) => hide(f)); // the spec's bottom fade would sit on top of the empty-state button
    if (feed.tab === "salons") {
      box.removeAttribute("style"); box.style.cssText = "display:grid;grid-template-columns:repeat(auto-fill,minmax(260px,1fr));gap:24px;margin-top:24px";
      if (!mine.length) box.innerHTML = emptyCard("Hələ saxlanılan salon yoxdur", "Ürək işarəsinə toxunun, bəyəndiyiniz salon burada qalsın.", `<span class="btn btn-v" data-go="/search" style="cursor:pointer">Salon tap</span>`);
      else wireSalons(fillBox(box, mine.map((s) => noLink(salonCard(toCard(s)))).join("")), mine);
    } else {
      box.style.cssText = "columns:4;column-gap:16px;margin-top:24px";
      if (!sl.items.length) box.innerHTML = emptyCard("Hələ saxlanılan görünüş yoxdur", "Görünüşlərdə yer işarəsinə toxunun, burada toplansın.", `<span class="btn btn-v" data-go="/looks" style="cursor:pointer">Görünüşlərə bax</span>`);
      else { const hs = [420, 300, 360, 320]; fillBox(box, sl.items.map((l, i) => lookHtml(l, `height:${hs[i % 4]}px;margin-bottom:16px;break-inside:avoid;`)).join("")); Array.from(box.querySelectorAll<HTMLElement>(".look")).forEach((el, i) => { go(el, `/looks/${sl.items[i].id}`); act(el.querySelector(".hrt"), "savelook"); }); }
    }
  }
}

// ---- one look (W03) -----------------------------------------------------------------------------------------------
type LD = { look: Look | null; days: { d: string; label: string }[]; sel: string; slots: Record<string, string[]>; time: string | null };
const ld: LD = { look: null, days: [], sel: "", slots: {}, time: null };
const DAY = ["B.", "B.e.", "Ç.a.", "Ç.", "C.a.", "C.", "Ş."];
async function slotsFor(ctx: Ctx, l: Look, d: string) {
  if (ld.slots[d]) return ld.slots[d];
  ld.slots[d] = l.serviceId ? await api.slots(ctx.token, l.salonId, l.serviceId, d, l.staffId ?? undefined).catch(() => []) : [];
  return ld.slots[d];
}
async function lookPage(ctx: Ctx) {
  const id = ctx.param; if (!id) return;
  const [l, top] = await Promise.all([api.look(id), api.weeklyTopLook(), loadFeed(ctx)]);
  if (!l) { ctx.router.replace("/looks"); return; }
  ld.look = l; ld.slots = {}; ld.time = null; ld.days = Array.from({ length: 5 }, (_, i) => { const d = new Date(); d.setDate(d.getDate() + i); return { d: iso(d), label: i === 0 ? "Bu gün" : i === 1 ? "Sabah" : `${DAY[d.getDay()]} ${d.getDate()}` }; }); ld.sel = ld.days[0].d;
  const sim = feed.items.filter((x) => x.id !== l.id);
  const [s0, s1] = await Promise.all([slotsFor(ctx, l, ld.days[0].d), slotsFor(ctx, l, ld.days[1].d)]);
  void s0; void s1;
  const dur = l.durationMinutes ? (l.durationMinutes >= 60 ? `${Math.floor(l.durationMinutes / 60)} saat${l.durationMinutes % 60 ? ` ${l.durationMinutes % 60} dəq` : ""}` : `${l.durationMinutes} dəq`) : null;
  const sub = [l.serviceName, dur, l.priceFrom != null ? `${fmt(l.priceFrom)} ${cur(l.currency)}-dan` : null].filter(Boolean).join(" · ");
  for (const r of ctx.roots) {
    const mob = !!r.closest(".mob");
    // backdrop feed (desktop)
    if (!mob) { renderLooks({ ...ctx, roots: [r] }); }
    else { const im = r.querySelector<HTMLImageElement>(".mb img"); if (im) im.src = l.photoUrl; }
    r.querySelectorAll<HTMLElement>(".scrim").forEach((s) => go(s, "/looks"));
    if (!mob) {
      const m = r.querySelector<HTMLElement>(".mdl"); if (!m) continue;
      const im = m.querySelector<HTMLImageElement>(":scope > div:first-child img"); if (im) { im.src = l.photoUrl; im.alt = l.title ?? ""; }
      m.querySelectorAll(".sticker").forEach((e) => hide(e, top?.id !== l.id));
      const dots = m.querySelector<HTMLElement>(":scope > div:first-child > div:last-child:not(.sticker)"); if (dots && !dots.children.length === false && dots.querySelector("i")) hide(dots);
      const right = m.children[1] as HTMLElement; if (!right) continue;
      const head = right.querySelector<HTMLElement>(".row.sp > .row.gap12"); if (head) { const lg = head.querySelector("img"); if (lg) { lg.src = l.salonLogoUrl || brandFallback(l.salonName, true); } const b = head.querySelector("b"); if (b) b.textContent = l.salonName; const sm = head.querySelector(".sm"); if (sm) sm.textContent = [l.salonCity, l.distanceKm != null ? km(l.distanceKm) : null].filter(Boolean).join(" · "); go(head, `/salon/${encodeURIComponent(l.salonSlug || l.salonId)}`); }
      const circs = right.querySelectorAll<HTMLElement>(".row.gap8 > .circ"); circs.forEach((c) => { const ico = c.querySelector("use")?.getAttribute("href") ?? ""; if (/bookmark/.test(ico)) act(c, "savelook"); else if (/send/.test(ico)) act(c, "share"); else if (/#i-x/.test(ico)) go(c, "/looks"); });
      const chipRow = Array.from(right.querySelectorAll<HTMLElement>(".row.gap8")).find((e) => e.querySelector(":scope > .chip")); if (chipRow) chipRow.innerHTML = [l.category, l.serviceName, l.staffName].filter(Boolean).map((c) => `<span class="chip ">${esc(String(c))}</span>`).join("");
      const h1 = right.querySelector(".h1"); if (h1) { h1.textContent = l.title ?? l.serviceName ?? l.salonName; const t = h1.nextElementSibling; if (t) t.textContent = sub; }
      const stf = Array.from(right.querySelectorAll<HTMLElement>(".row.gap12")).find((e) => e.querySelector(".ring") && e.querySelector(".star"));
      if (stf) { if (!l.staffName) hide(stf); else { const rg = stf.querySelector<HTMLElement>(".ring"); const ia = rg?.querySelector("img"); if (ia) { ia.src = l.staffAvatarUrl || initialsFallback(l.staffName); } const bx = stf.querySelector<HTMLElement>(":scope > div:nth-child(2)"); if (bx) bx.innerHTML = `<b>${esc(l.staffName)}</b><div class="sm t-m">Bu işi görən usta</div>`; const pf = stf.querySelector<HTMLElement>(".proof"); if (pf) { pf.innerHTML = `<i></i>Bu həftə ${l.weeklyBookings} nəfər yazılıb`; hide(pf, !l.weeklyBookings); } } }
      right.querySelectorAll<HTMLElement>(".btn-v").forEach((b) => go(b, lookBookUrl(l)));
      const lab = Array.from(right.querySelectorAll<HTMLElement>(".b8")); const sl = right.querySelector<HTMLElement>(".slots");
      if (lab[0]) lab[0].textContent = "Ən yaxın boş vaxtlar";
      if (sl) { const g = (d: string, name: string) => { const a = ld.slots[d] ?? []; return a.length ? `<span class="slot ln">${name}</span>${a.slice(0, 3).map((t) => `<span class="slot" data-go="${esc(lookBookUrl(l, d, t))}" style="cursor:pointer">${t}</span>`).join("")}` : ""; }; const h = g(ld.days[0].d, "Bu gün") + g(ld.days[1].d, "Sabah"); sl.innerHTML = h || `<span class="sm t-m">Yaxın günlərdə boş vaxt yoxdur</span>`; }
      const grid = Array.from(right.querySelectorAll<HTMLElement>("div")).find((e) => e.querySelector(":scope > img") && e.children.length >= 3);
      if (lab[1]) hide(lab[1], !sim.length); if (grid) { hide(grid, !sim.length); grid.querySelectorAll("img").forEach((i, k) => { const x = sim[k]; if (!x) { i.remove(); return; } (i as HTMLImageElement).src = x.photoUrl; go(i, `/looks/${x.id}`); }); }
      const arr = r.querySelectorAll<HTMLElement>(".circ[style*='absolute']"); arr.forEach((c) => { const ico = c.querySelector("use")?.getAttribute("href") ?? ""; const i = feed.items.findIndex((x) => x.id === l.id); const t = feed.items[(i + (/back/.test(ico) ? -1 : 1) + feed.items.length) % Math.max(feed.items.length, 1)]; if (t && feed.items.length > 1) go(c, `/looks/${t.id}`); else hide(c); });
    } else renderLookSheet(r, ctx);
  }
}
function renderLookSheet(r: HTMLElement, ctx: Ctx) {
  const l = ld.look; const sh = r.querySelector<HTMLElement>(".sheet"); if (!l || !sh) return;
  r.querySelectorAll<HTMLElement>(".xs").forEach((x) => { if (/^Hesab yoxdursa/.test(own(x))) hide(x, !!ctx.token); });
  const card = sh.querySelector<HTMLElement>(".card"); if (card) { const im = card.querySelector("img"); if (im) im.src = l.photoUrl; const b = card.querySelector("b"); if (b) b.textContent = l.title ?? l.serviceName ?? l.salonName; const sm = card.querySelector(".sm"); if (sm) sm.textContent = [l.serviceName, l.staffName, l.priceFrom != null ? `${fmt(l.priceFrom)} ${cur(l.currency)}` : null].filter(Boolean).join(" · "); }
  const ch = sh.querySelector<HTMLElement>(".chips"); if (ch) ch.innerHTML = ld.days.map((d) => `<span class="chip ${d.d === ld.sel ? "on" : ""}" data-act="lookday:${d.d}" style="cursor:pointer">${esc(d.label)}</span>`).join("");
  const lab = sh.querySelectorAll<HTMLElement>(".b8"); if (lab[1]) lab[1].textContent = "Boş vaxtlar";
  const a = ld.slots[ld.sel]; const sl = sh.querySelector<HTMLElement>(".slots");
  if (sl) sl.innerHTML = a === undefined ? `<span class="sm t-m">…</span>` : a.length ? a.map((t) => `<span class="slot ln${t === ld.time ? " on" : ""}" data-act="lookslot:${t}" style="cursor:pointer">${t}</span>`).join("") : `<span class="sm t-m">Bu gün boş vaxt yoxdur</span>`;
  const btn = sh.querySelector<HTMLElement>(".btn-v"); if (btn) { btn.textContent = ld.time ? `Davam et · ${ld.time}` : "Vaxt seçin"; btn.style.opacity = ld.time ? "" : ".55"; if (ld.time) go(btn, lookBookUrl(l, ld.sel, ld.time)); else { btn.removeAttribute("data-go"); } }
  void ctx;
}

// ---- entry + actions ----------------------------------------------------------------------------------------------
export async function hydrateLive(ctx: Ctx) {
  try {
    if (ctx.id === "W01" || ctx.id === "W24") await home(ctx);
    else if (ctx.id === "W04") { try { await search(ctx); } catch { failSearch(ctx); } }
    else if (ctx.id === "W02") await looks(ctx);
    else if (ctx.id === "W03") await lookPage(ctx);
    else if (ctx.id === "SAVED") { await loadFeed(ctx).catch(() => {}); await saved(ctx); }
  } catch { /* the spec's static frame stays */ }
}

/** Click actions of this module; returns true when handled. */
export function liveAct(k: string, v: string, a: HTMLElement, ctx: Ctx): boolean {
  if (k === "clearf") { ctx.router.replace(buildSearch(v === "all" ? {} : { q: ctx.q })); return true; }
  if (k === "retrys") { void hydrateLive(ctx); return true; }
  if (k === "altf") {
    const cur0 = parseSearch(ctx.here.split("?")[1] ?? "");
    const off: Record<string, Partial<SearchState>> = { date: { date: "" }, cat: { cat: "" }, price: { pmin: 0, pmax: 0 }, rating: { rmin: 0 }, open: { open: false }, city: { city: "" }, q: { q: "" } };
    ctx.router.replace(buildSearch({ ...cur0, ...(v.startsWith("day:") ? { date: v.slice(4) } : off[v] ?? {}) })); return true;
  }
  if (k === "openmap") { openMapSheet(ctx); return true; }
  const items = catOf(feed.items);
  if (k === "mode") { feed.mode = v as Feed["mode"]; feed.idx = 0; void loadFeed(ctx).then(() => renderLooks(ctx)); return true; }
  if (k === "cat") { feed.cat = v; feed.idx = 0; renderLooks(ctx); return true; }
  if (k === "nextlook") { feed.idx = (feed.idx + 1) % Math.max(items.length, 1); renderLooks(ctx); return true; }
  if (k === "stab") { feed.tab = v as Feed["tab"]; void saved(ctx); return true; }
  if (k === "share") { void share(ld.look ?? items[feed.idx]); return true; }
  if (k === "likelook") {
    if (!ctx.token) { ctx.router.push(`/signin?next=${encodeURIComponent(ctx.here)}`); return true; }
    const it = items[feed.idx]; if (!it) return true;
    const on = feed.liked.has(it.id);
    const mark = (s: boolean) => { if (s) feed.liked.add(it.id); else feed.liked.delete(it.id); it.likeCount = Math.max(0, it.likeCount + (s ? 1 : -1)); a.querySelector("svg")?.classList.toggle("icf", s); const n = a.lastChild; if (n && n.nodeType === 3) n.textContent = String(it.likeCount); };
    mark(!on); void api.likeLook(ctx.token, it.id, on).catch(() => mark(on));
    return true;
  }
  if (k === "savelook") {
    if (!ctx.token) { ctx.router.push(`/signin?next=${encodeURIComponent(ctx.here)}`); return true; }
    const id = a.closest("[data-lid]")?.getAttribute("data-lid") ?? ld.look?.id ?? items[feed.idx]?.id; if (!id) return true;
    const on = feed.saved.has(id);
    const mark = (s: boolean) => { if (s) feed.saved.add(id); else feed.saved.delete(id); a.classList.toggle("on", s); a.querySelector("svg")?.classList.toggle("icf", s); };
    mark(!on); void api.saveLook(ctx.token, id, on).catch(() => mark(on));
    return true;
  }
  if (k === "lookday") { ld.sel = v; ld.time = null; const l = ld.look; if (l) void slotsFor(ctx, l, v).then(() => ctx.roots.forEach((r) => renderLookSheet(r, ctx))); ctx.roots.forEach((r) => renderLookSheet(r, ctx)); return true; }
  if (k === "lookslot") { ld.time = v; ctx.roots.forEach((r) => renderLookSheet(r, ctx)); return true; }
  return false;
}

// ---- me (W14): the frame's sample person, numbers, saved salons and gift cards are replaced by the account's own data -----
export async function hydrateMe(ctx: Ctx) {
  if (!ctx.token) return;
  try {
    const [books, ids, all, wal, sl, payOn] = await Promise.all([api.myBookings(ctx.token).catch(() => []), api.savedSalons(ctx.token), loadSalons(), api.myWallet(ctx.token).catch(() => null), api.savedLooks(ctx.token).catch(() => null), giftBuyOn()]);
    // online payments off: «Kart al» says so instead of opening a checkout that cannot run
    const FF = await platformFeatures();
    const buyCta = payOn ? `<a class="btn btn-v s" href="/gift">Kart al</a>` : "";
    const gifts = (wal?.giftCards ?? []).filter((g) => (g.balance ?? 0) > 0);
    const slooks = (sl as { items?: Look[] } | null)?.items ?? [];
    const saved = ids.map(String).map((id) => all.find((s) => String(s.id) === id)).filter((s): s is PublicSalon => !!s);
    const salons = new Set(books.map((b) => String(b.companyId))).size;
    for (const r of ctx.roots) {
      r.querySelectorAll<HTMLElement>(".h3").forEach((e) => { if (txt(e) === "Leyla Məmmədova") { e.textContent = ctx.name; go(e.parentElement, "/me/profile"); } });
      r.querySelectorAll<HTMLElement>(".mb .circ").forEach((c) => go(c, "/me/settings"));
      r.querySelectorAll<HTMLElement>(".sm.t-m.b7").forEach((e) => { if (/^booqi-də .* bəri/.test(txt(e))) hide(e); });
      // stat trio: bookings, salons; reviews have no count in the API -> that cell is hidden
      const nums = Array.from(r.querySelectorAll<HTMLElement>("b")).filter((b) => !b.closest("[data-acct-side]") && /^(9|4|6)$/.test(txt(b)) && /görüş|salon|rəy/.test(txt(b.parentElement ?? b)));
      nums.forEach((b) => { const k = txt(b.parentElement ?? b); if (/görüş/.test(k)) b.textContent = String(books.length); else if (/salon/.test(k)) b.textContent = String(salons); else hide(b.parentElement); });
      // row counters
      r.querySelectorAll<HTMLElement>(".row.gap12").forEach((row) => { if (row.closest("[data-acct-side]")) return; const l = txt(row.children[1] ?? row); const c = row.querySelector<HTMLElement>(":scope > .sm.t-m"); if (!c) return;
        if (/^Saxlanılanlar/.test(l)) c.textContent = String(saved.length); else if (/^Hədiyyə/.test(l)) c.textContent = gifts.length ? String(gifts.length) : ""; else if (/^Mesajlar/.test(l)) { c.textContent = ""; if (ctx.token) void messagingApi.unread(ctx.token).then((u) => { if (u.unread > 0) c.textContent = String(u.unread); }).catch(() => undefined); } else if (/^Ödəniş/.test(l)) c.textContent = "";
        const dest: Record<string, string> = { "Saxlanılanlar": "/me/saved", "Hədiyyə kartlarım": "/me/gift-cards", "Sadiqlik": "/me/loyalty", "Dəvət et": "/me/invite", "Mesajlar": "/me/messages", "Bildirişlər": "/me/notifications", "Şəxsi məlumatlar": "/me/profile", "Ayarlar": "/me/settings", "Ödənişlər": "/me/payments", "Dəstək": "/me/support" };
        const key = Object.keys(dest).find((k) => l.startsWith(k)); if (key) go(row, dest[key]);
        });
      r.querySelectorAll<HTMLElement>(".row.sp").forEach((row) => { if (/^(Dil|Görünüş|Bildirişlər)/.test(txt(row)) && row.parentElement?.classList.contains("card")) go(row, "/me/settings"); });
      r.querySelectorAll<HTMLElement>(".h-sec").forEach((h) => { if (/^Ayarlar/.test(txt(h))) go(h.querySelector("a"), "/me/settings"); });
      // backend-needed blocks (saved looks boards, gift list) and sample gift card: hidden
      r.querySelectorAll<HTMLElement>(".h-sec").forEach((h) => { const t = txt(h);
        if (/Saxladığım görünüşlər/.test(t)) { const a = h.querySelector("a"); const box = h.nextElementSibling as HTMLElement | null; h.querySelector(".be")?.remove();
          if (!slooks.length || !box) { hide(h); hide(box); } else { go(a, "/me/saved"); if (a) a.textContent = `Hamısı · ${slooks.length}`; const ims = Array.from(box.querySelectorAll<HTMLImageElement>("img")); ims.forEach((im, i) => { const l = slooks[i]; if (l) { im.src = l.photoUrl; go(im, "/me/saved"); } else im.remove(); }); } }
        if (/^Hədiyyə kartlarım/.test(t) && !FF.flag("gift_cards")) { hide(h); hide(h.nextElementSibling as HTMLElement | null); hide(h.nextElementSibling?.nextElementSibling as HTMLElement | null); }
        else if (/^Hədiyyə kartlarım/.test(t)) { const a = h.querySelector("a"); if (payOn) { go(a, "/gift"); if (a) a.textContent = "Kart al"; } else if (a) { hide(a); } const box = h.nextElementSibling as HTMLElement | null;
          if (box) { box.innerHTML = gifts.length ? gifts.map((g) => giftTile(150, g.businessName ?? "Salon", realCover(assetUrl((g as { salonCoverUrl?: string | null }).salonCoverUrl ?? null)), `${fmt(g.balance)} ${cur(g.currency)}`)).join("") : `<div class="card" style="grid-column:1/-1;padding:22px"><b>Hələ hədiyyə kartınız yoxdur</b><div class="sm t-m" style="margin:4px 0 12px">Sevdiyiniz salon üçün kart alın və ya sizə göndərilən kartı burada görün.</div>${buyCta}</div>`; const note = box.nextElementSibling; if (note && /Balans və pul kisəsi/.test(txt(note)) && !gifts.length) hide(note); } }
        if (/^Sadiqlik/.test(t) && !FF.flag("loyalty_cards")) { hide(h); hide(h.nextElementSibling as HTMLElement | null); }
        else if (/^Sadiqlik/.test(t)) { const a = h.querySelector("a"); if (a) a.textContent = ""; const box = h.nextElementSibling as HTMLElement | null; if (box) box.innerHTML = `<div class="card" style="padding:16px"><div class="sm t-m">Sadiqlik kartlarınız burada görünür.</div><div class="btn btn-ol s" style="margin-top:10px" role="button" tabindex="0" data-act="me:loyalty">Bax</div></div>`; }
        if (/^Sevimli salonlar/.test(t)) { const a = h.querySelector("a"); if (a) a.textContent = saved.length ? `Hamısı · ${saved.length}` : ""; const box = h.nextElementSibling as HTMLElement | null;
          if (box) { if (!saved.length) { hide(h); hide(box); } else { const cards = Array.from(box.querySelectorAll<HTMLElement>(":scope > .card")); cards.forEach((c, i) => { const s = saved[i]; if (!s) { c.remove(); return; } const k = toCard(s); const bb = c.querySelector("b"); if (bb) bb.textContent = s.name; const x = c.querySelector(".xs"); if (x) x.textContent = [k.rating ? `★ ${rate(k.rating)}` : "", k.open ? "Açıqdır" : "", k.price].filter(Boolean).join(" · "); const im = c.querySelector("img"); if (im) im.src = k.photos[0]; go(c, salonPath(s)); }); } } }
      });
      if (!r.querySelector('[data-act="logout"]') && !Array.from(r.querySelectorAll("span, b")).some((e) => own(e) === "Çıxış")) {
        const host = r.querySelector<HTMLElement>(".mb > div:last-of-type"); const btn = document.createElement("div"); btn.className = "btn btn-ol"; btn.style.cssText = "margin:20px 16px 0;justify-content:center"; btn.textContent = "Çıxış"; act(btn, "logout"); host?.after(btn);
      }
    }
  } catch { /* frame stays */ }
}

// Warm the category-name catalog so card meta lines read in the visitor's language (first paint may use the readable fallback).
if (typeof document !== "undefined") void loadCategoryLabels(document.documentElement.lang || "az");

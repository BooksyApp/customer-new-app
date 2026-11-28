/**
 * Real data for the bookings frames: W12 list, W13 one booking (+ Gecikirəm, reschedule, cancel), W19 empty state.
 * The spec's own cards are cloned and filled; the late / reschedule / cancel panel reuses the frame's modal (desktop) or sheet (mobile).
 */
import { api, ApiError, mergeVisits, salonPath, type CustomerBooking as B } from "@/lib/api";
import { downloadBookingIcs } from "@/lib/api-booking";
import { bookingErrorText } from "@/lib/booking-errors";
import { cancelWindowText } from "@/lib/booking-pricing";
import { canCancel, groupOf, statusLabel } from "@/lib/booking-status";
import { brandFallback, initialsFallback } from "@/lib/brandFallback";
import { realCover } from "@/lib/format";
import { act, azDate, cur, fmt, go, hide, txt } from "./dom";
import { esc, ic } from "./h";
import { loadSalons, toCard, type Ctx } from "./live";
import d29 from "@/spec-html/W29.desktop.html";
import m29 from "@/spec-html/W29.mobile.html";
import m29r from "@/spec-html/W29.mobile2.html";
import m29c from "@/spec-html/W29.mobile3.html";

/** Reasons the customer can give for a cancellation (the salon sees the chosen one). Same four as the mobile app. */
const REASONS = ["Planım dəyişdi", "Xəstələndim", "Başqa vaxt lazımdır", "Başqa salon seçdim"];

const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const hm = (s: string) => s.slice(11, 16);
const dayLong = (s: string) => azDate(new Date(s), true);
const dayShort = (s: string) => azDate(new Date(s));
const price = (b: B) => { const v = b.priceAfterDiscount ?? b.price; return v != null ? `${fmt(v)} ${cur(b.currency)}` : ""; };
/** A combo shows its own name (the rows carry only its id, looked up in the salon profile); else the services joined. */
const names = (b: B) => (b.packageId && st.combo[b.packageId]) || (b.visitServices?.length ? b.visitServices.join(" + ") : b.serviceName ?? "");
const dayDiff = (s: string) => Math.round((new Date(iso(new Date(s))).getTime() - new Date(iso(new Date())).getTime()) / 86400000);

type St = {
  list: B[]; tab: "up" | "past"; cur: B | null; mins: number; panel: "late" | "resched" | "cancel" | null; days: string[]; day: string; slots: Record<string, string[]>; time: string | null; busy: boolean; msg: string; late: string;
  /** Reason picked for the cancellation (sent with it). */
  reason: string;
  /** Combo id -> its name, from the salon profiles of the bookings. */
  combo: Record<string, string>;
  /** Salon id -> free-cancel window in hours (null when none). */
  windows: Record<string, number | null>;
};
const st: St = { list: [], tab: "up", cur: null, mins: 10, panel: null, days: [], day: "", slots: {}, time: null, busy: false, msg: "", late: "", reason: REASONS[0], combo: {}, windows: {} };
const upcoming = () => st.list.filter((b) => groupOf(b) === "upcoming").sort((a, b) => a.startAt.localeCompare(b.startAt));
const pastList = () => st.list.filter((b) => groupOf(b) !== "upcoming").sort((a, b) => b.startAt.localeCompare(a.startAt));
let ctxRef: Ctx;

/** The visits of the customer: one row per visit (a multi-service visit arrives as one row per service). */
const loadList = async (token: string) => mergeVisits(await api.myBookings(token));
/** Combo names and free-cancel windows of the salons the bookings are with. A failed profile leaves its rows as they are. */
async function loadMeta(rows: B[]) {
  const companies = Array.from(new Set(rows.map((b) => b.companyId).filter(Boolean)));
  await Promise.all(companies.map(async (id) => {
    const sp = await api.salonProfile(id).catch(() => null);
    if (!sp) return;
    st.windows[id] = sp.cancellationWindowHours ?? null;
    sp.services.forEach((s) => { if (s.combo) st.combo[s.id] = s.name; });
  }));
}

const cloneInto = (tpl: HTMLElement, host: HTMLElement) => { const el = tpl.cloneNode(true) as HTMLElement; host.append(el); return el; };
const setImg = (card: HTMLElement, src: string | null, name?: string | null) => { const im = card.querySelector("img"); if (!im) return; const s = realCover(src); im.src = s ?? brandFallback(name, true); };

/** The "live" card (next booking) of W12 / W13: text and the Marşrut / Gecikirəm / Təqvim actions. */
function fillLive(live: HTMLElement, b: B | null) {
  if (!b) { hide(live); return; }
  hide(live, false);
  const d = dayDiff(b.startAt);
  const k = live.querySelector(".k"); if (k) k.textContent = d === 0 ? "BU GÜN" : d === 1 ? "SABAH" : `${dayShort(b.startAt).toLocaleUpperCase("az")}`;
  if (d === 0 && ctxRef?.token && canCancel(b)) {
    const tok = ctxRef.token; const id = (b.visitItems?.[0] ?? b).id;
    const run = (pos: { lat: number; lng: number } | null) => void api.bookingEta(tok, id, pos).then((e) => { if (!e || !k0) return; const pin = live.parentElement?.querySelector<HTMLElement>(".map .pin:not(.ph)"); if (pin) { if (e.travelMinutes != null) { pin.lastChild && (pin.lastChild.textContent = `${e.travelMinutes} dəq`); pin.style.display = ""; } else pin.style.display = "none"; } k0.textContent = e.leaveBy ? `BU GÜN · ÇIXMAQ VAXTI ${e.leaveBy.slice(11, 16)}` : e.minutesUntilStart > 0 ? `BU GÜN · ${e.minutesUntilStart} DƏQ QALIB` : "BU GÜN"; });
    const k0 = live.querySelector(".k");
    if (typeof navigator !== "undefined" && navigator.geolocation) navigator.geolocation.getCurrentPosition((p) => run({ lat: p.coords.latitude, lng: p.coords.longitude }), () => run(null), { timeout: 4000, maximumAge: 300000 }); else run(null);
  }
  const t = live.querySelector(".t"); if (t) t.textContent = `${hm(b.startAt)} · ${b.companyName}`;
  const sm = live.querySelector(".row.sp .sm"); if (sm) sm.textContent = [names(b), b.staffName].filter(Boolean).join(" · ");
  setImg(live, b.coverImageUrl, b.companyName);
  live.querySelectorAll<HTMLElement>(".btn").forEach((x) => {
    const s = txt(x);
    if (/Marşrut/.test(s)) act(x, `route:${b.addressFull ?? b.companyName}`);
    else if (/Gecikirəm/.test(s)) { if (d === 0 && canCancel(b)) { go(x, `/bookings/${b.id}?late=1`); } else hide(x); }
    else if (/Təqvim/.test(s)) act(x, `ics:${b.id}`);
  });
}

/** Rows of a list: clone the spec's first card for every booking. */
function fillList(card: HTMLElement | null, items: B[]) {
  if (!card) return;
  const host = card.parentElement!; const tpl = card.cloneNode(true) as HTMLElement;
  host.querySelectorAll(":scope > .card.row.gap12").forEach((e) => e.remove());
  items.forEach((b) => {
    const el = cloneInto(tpl, host); setImg(el, b.coverImageUrl, b.companyName);
    const bb = el.querySelector("b"); if (bb) bb.textContent = `${b.companyName} · ${names(b)}`;
    const sm = el.querySelector(".sm"); if (sm) sm.textContent = [`${dayShort(b.startAt)} · ${hm(b.startAt)}`, price(b), b.status === "CONFIRMED" ? "" : statusLabel(b.status)].filter(Boolean).join(" · ");
    go(el, `/bookings/${b.id}`);
  });
}

function renderList(ctx: Ctx) {
  for (const r of ctx.roots) {
    const up = upcoming(), past = pastList(), mob = !!r.closest(".mob");
    r.querySelectorAll<HTMLElement>(".segc > span").forEach((s, i) => { s.textContent = i === 0 ? `Gələcək · ${up.length}` : "Keçmiş"; s.classList.toggle("on", (i === 0) === (st.tab === "up")); act(s, `btab:${i === 0 ? "up" : "past"}`); });
    const live = r.querySelector<HTMLElement>(".live");
    const secs = Array.from(r.querySelectorAll<HTMLElement>(".h-sec"));
    const after = secs[0], rev = secs[1];
    const tab = st.tab === "up";
    if (live) fillLive(live, tab ? (up.find((b) => dayDiff(b.startAt) <= 1) ?? null) : null);
    const liveId = live && live.style.display !== "none" ? up.find((b) => dayDiff(b.startAt) <= 1) : null;
    const rest = tab ? up.filter((b) => b !== liveId) : past;
    if (after) {
      const lab = after.querySelector("b"); if (lab) lab.textContent = tab ? "Sonra" : "Keçmiş";
      after.querySelectorAll("a").forEach((a) => hide(a));
      const card = after.nextElementSibling as HTMLElement | null; const tplCard = card?.matches(".card") ? card : (after.parentElement?.querySelector(":scope > .card.row.gap12") as HTMLElement | null);
      const empty = after.parentElement?.querySelector("[data-empty]"); empty?.remove();
      if (tplCard) { if (!(tplCard as HTMLElement & { _t?: HTMLElement })._t) (tplCard as HTMLElement & { _t?: HTMLElement })._t = tplCard.cloneNode(true) as HTMLElement; }
      const tpl = tplCard && (tplCard as HTMLElement & { _t?: HTMLElement })._t;
      if (tplCard && tpl) { tplCard.replaceWith(tpl); fillList(tpl, rest); }
      if (!rest.length) { hide(after); if (tpl) hide(tpl); } else hide(after, false);
    }
    // reviews waiting: past completed bookings without a review
    if (rev) {
      const body = rev.nextElementSibling as HTMLElement | null;
      const todo = tab ? past.filter((b) => b.status === "COMPLETED" && b.reviewRating == null && !b.reviewed).slice(0, 2) : [];
      if (!todo.length || !body) { hide(rev); hide(body); }
      else {
        hide(rev, false); hide(body, false);
        const item = body.firstElementChild as HTMLElement & { _t?: HTMLElement }; if (!item._t) item._t = item.cloneNode(true) as HTMLElement; const tpl = item._t;
        body.innerHTML = "";
        todo.forEach((b) => {
          const el = cloneInto(tpl, body); setImg(el, b.coverImageUrl, b.companyName);
          const bb = el.querySelector("b"); if (bb) bb.textContent = `${b.companyName} · ${names(b)}`; const sm = el.querySelector(".sm"); if (sm) sm.textContent = [dayShort(b.startAt), b.staffName].filter(Boolean).join(" · ");
          const rv = (x: HTMLElement) => { act(x, `me:review:${b.id}`); x.setAttribute("data-cid", String(b.companyId)); x.setAttribute("data-bn", b.companyName ?? ""); };
          el.querySelectorAll<HTMLElement>(".btn").forEach((x) => { if (/Yenidən/.test(txt(x))) go(x, salonPath({ id: b.companyId })); else rv(x); });
          el.querySelectorAll<HTMLElement>(".row.gap8 > svg").forEach((s) => rv(s as unknown as HTMLElement));
        });
      }
    }
    // map is decorative sample data
    r.querySelectorAll<HTMLElement>(".be").forEach((m) => hide(m));
    r.querySelectorAll<HTMLElement>(".map .pin:not(.ph)").forEach((m) => hide(m)); // sample "14 dəq" until a real ETA arrives
    // desktop: the design's decorative map beside the list has no real data behind it, so its column goes and the list takes the width
    if (!r.closest(".mob")) {
      r.querySelectorAll<HTMLElement>(".map").forEach((m) => { const cell = m.parentElement as HTMLElement | null; if (cell && cell.style.gridColumn?.includes("span 5")) hide(cell); });
      const liveCell = r.querySelector<HTMLElement>(".live")?.parentElement as HTMLElement | null;
      if (liveCell && liveCell.style.gridColumn?.includes("span 7")) liveCell.style.gridColumn = "span 12";
    }
    void mob;
  }
}

function fillTicket(tk: HTMLElement | null, b: B, items: B[]) {
  if (tk) {
    const top = tk.querySelector(".top"); if (top) { const im = top.querySelector("img"); const c = realCover(b.coverImageUrl); if (im) { im.src = c ?? brandFallback(b.companyName, true); } const bb = top.querySelector("b"); if (bb) bb.textContent = b.companyName; const sm = top.querySelector(".sm"); if (sm) sm.textContent = b.addressFull ?? ""; go(top, salonPath({ id: b.companyId })); }
    const v = tk.querySelectorAll(".v"); if (v[0]) v[0].textContent = dayLong(b.startAt); if (v[1]) v[1].textContent = `${hm(b.startAt)}–${hm(b.endAt)}`;
    const stf = tk.querySelector<HTMLElement>(".row.gap12:has(.av)"); const stfRow = Array.from(tk.querySelectorAll<HTMLElement>(".row.gap12")).find((e) => e.querySelector(".av") && !e.closest(".top"));
    void stf; if (stfRow) { if (!b.staffName) hide(stfRow); else { { const si = stfRow.querySelector("img"); if (si) si.src = initialsFallback(b.staffName); } const bx = stfRow.querySelector("b"); if (bx) bx.textContent = b.staffName; const xs = stfRow.querySelector(".xs"); if (xs) xs.textContent = b.staffAutoAssigned ? "Usta · avtomatik seçildi" : "Usta"; } }
    const cut = tk.querySelector(".cut"); const sums = cut?.nextElementSibling as HTMLElement | null;
    if (sums) {
      const payn = sums.querySelector(".payn"); sums.querySelectorAll(":scope > .row.sp").forEach((e) => e.remove());
      // Every part of the visit, struck through when it was cancelled.
      const rows = items.map((x) => `<div class="row sp" style="${x.status === "CANCELLED" ? "opacity:.5;text-decoration:line-through" : ""}"><span>${esc(x.serviceName ?? "")}</span><b>${esc(price(x))}</b></div>`).join("") + `<div class="row sp"><b>Cəmi</b><b>${esc(fmt(items.reduce((a, x) => a + (x.priceAfterDiscount ?? x.price ?? 0), 0)))} ${esc(cur(b.currency))}</b></div>`;
      if (payn) payn.insertAdjacentHTML("beforebegin", rows); else sums.insertAdjacentHTML("afterbegin", rows);
    }
  }
}

// ---- W13 one booking ----------------------------------------------------------------------------------------------
const panelBox = (r: HTMLElement) => r.querySelector<HTMLElement>(".mdl, .sheet");
function renderDetail(ctx: Ctx) {
  // the booking detail's drawn map is sample artwork with no real position behind it; the address and the Marşrut button stay
  ctx.roots.forEach((r) => r.querySelectorAll<HTMLElement>(".map").forEach((m) => hide(m)));
  const b = st.cur; if (!b) return;
  const items = b.visitItems?.length ? b.visitItems : [b];
  for (const r of ctx.roots) {
    const mob = !!r.closest(".mob");
    if (!mob) {
      const left = r.querySelector<HTMLElement>(".g12 > div:first-child"); const right = r.querySelector<HTMLElement>(".g12 > div:nth-child(2)");
      const crumb = r.querySelector(".sm.t-m.b7 span"); if (crumb) crumb.textContent = names(b);
      const hero = left?.firstElementChild as HTMLElement | undefined; if (hero) { const im = hero.querySelector("img"); const c = realCover(b.coverImageUrl); if (im) { im.src = c ?? brandFallback(b.companyName, true); } const ok = hero.querySelector<HTMLElement>(".ok"); if (ok) { const sv = ok.querySelector("svg"); ok.textContent = statusLabel(b.status); if (sv) ok.prepend(sv); if (b.status === "CANCELLED") ok.style.cssText += ";background:#ffe3e8;color:#b3123a"; } }
      const h1 = r.querySelector(".h1"); if (h1) { h1.textContent = names(b); const sub = h1.nextElementSibling; if (sub) sub.textContent = `${b.companyName} · Rezerv ${b.id.slice(0, 8).toUpperCase()}`; }
      fillTicket(r.querySelector<HTMLElement>(".tk"), b, items);
      const card = right?.querySelector<HTMLElement>(".card");
      if (card) {
        const today = dayDiff(b.startAt) === 0 && canCancel(b), can = canCancel(b);
        card.querySelectorAll<HTMLElement>(".btn").forEach((x) => { const s = txt(x); if (/Marşrut/.test(s)) act(x, `route:${b.addressFull ?? b.companyName}`); else if (/Gecikirəm/.test(s)) { if (today) act(x, "openlate"); else hide(x); } else if (/Vaxtı dəyiş/.test(s)) { if (can) act(x, "openresched"); else hide(x); } else if (/Ləğv et|Əminsiniz/.test(s)) { if (can) { x.textContent = "Ləğv et"; act(x, "cancel"); } else hide(x); } });
        const ad = Array.from(card.querySelectorAll<HTMLElement>(".sm.b7.row")).find((e) => e.querySelector("svg")); if (ad) { const sv = ad.querySelector("svg"); ad.textContent = b.addressFull ?? ""; if (sv) ad.prepend(sv); hide(ad, !b.addressFull); }
        card.querySelectorAll<HTMLElement>(".hr").forEach((h) => hide(h, !can));
      }
    } else {
      const live = r.querySelector<HTMLElement>(".live"); if (live) { fillLive(live, b); live.querySelectorAll<HTMLElement>(".btn").forEach((x) => { if (/Gecikirəm|Dəyiş \/ ləğv et/.test(txt(x))) { if (dayDiff(b.startAt) === 0 && canCancel(b)) act(x, "openlate"); else if (canCancel(b)) { x.textContent = "Dəyiş / ləğv et"; hide(x, false); act(x, "openresched"); } else hide(x); } }); }
      r.querySelectorAll<HTMLElement>(".segc > span").forEach((e, i) => go(e, i === 0 ? "/bookings" : "/bookings?tab=past"));
      const t = r.querySelector(".ttl"); if (t) t.textContent = statusLabel(b.status) || "Rezerv";
    }
    r.querySelectorAll<HTMLElement>(".be").forEach((e) => hide(e));
    renderPanel(r);
  }
}


// ---- W29 past visit (completed / cancelled / no-show): the frame's own blocks, filled with the booking ------------------
const block = (html: string, sel: string) => new DOMParser().parseFromString(html, "text/html").querySelector<HTMLElement>(sel);
function renderPast(ctx: Ctx) {
  const b = st.cur; if (!b) return;
  const items = b.visitItems?.length ? b.visitItems : [b];
  const state = b.status === "CANCELLED" || /DECLIN|REJECT/i.test(b.status) ? "cancel" : b.status === "NO_SHOW" ? "noshow" : "done";
  for (const r of ctx.roots) {
    const mob = !!r.closest(".mob");
    r.innerHTML = mob ? m29 : d29;
    const badge = r.querySelector<HTMLElement>("[data-w=status]");
    if (badge) { const sv = badge.querySelector("svg"); badge.textContent = statusLabel(b.status); if (sv) badge.prepend(sv); if (state === "cancel") badge.style.cssText += ";background:#ffe3e8;color:#b3123a"; else if (state === "noshow") badge.style.cssText += ";background:var(--fill2);color:var(--muted)"; }
    const hero = r.querySelector<HTMLElement>(".g12 > div:first-child > div:first-child img"); if (hero) (hero as HTMLImageElement).src = realCover(b.coverImageUrl) ?? brandFallback(b.companyName, true);
    const crumb = r.querySelector(".sm.t-m.b7 span"); if (crumb) crumb.textContent = names(b);
    const h = r.querySelector(".h1, .h2"); if (h) { h.textContent = names(b); const sub = h.nextElementSibling; if (sub) sub.textContent = `${b.companyName} · Rezerv ${b.id.slice(0, 8).toUpperCase()}`; }
    const tk = r.querySelector<HTMLElement>(".tk");
    fillTicket(tk, b, items);
    // Why the salon cancelled or declined it, or the customer's own reason, when there is one.
    if (tk && state === "cancel" && b.cancellationReason) tk.insertAdjacentHTML("afterend", `<div style="margin-top:12px;padding:12px 14px;border-radius:14px;background:var(--fill2)"><div class="xs t-m b7">Səbəb</div><div class="sm" style="margin-top:4px">${esc(b.cancellationReason)}</div></div>`);
    const slot = r.querySelector<HTMLElement>("[data-w=rate]");
    if (state === "done" && b.reviewRating != null) {
      const mine = block(m29r, "[data-w=myrev]"); if (mine && slot) { slot.replaceWith(mine); mine.querySelectorAll("svg").forEach((x, i) => { (x as unknown as HTMLElement).style.opacity = i < (b.reviewRating ?? 0) ? "1" : ".25"; }); mine.querySelector(".sm.t-m")?.remove(); }
    } else if (state !== "done") {
      const note = block(m29c, "[data-w=note]"); if (note && slot) { if (state === "noshow") note.textContent = "Bu vaxta gəlmədiniz. İstəsəniz, yeni vaxt seçin."; slot.replaceWith(note); }
    } else if (slot) {
      // Reviewed already (no rating kept): no "Rəy yaz" any more.
      if (b.reviewed) slot.remove();
      else {
        const rv = (x: Element | null) => { if (!x) return; act(x, `me:review:${b.id}`); x.setAttribute("data-cid", String(b.companyId)); x.setAttribute("data-bn", b.companyName ?? ""); };
        rv(slot.querySelector("[data-w=review]")); slot.querySelectorAll("[data-w=stars] svg").forEach((x) => rv(x));
      }
    }
    go(r.querySelector("[data-w=rebook]"), salonPath({ id: b.companyId }));
    const call = r.querySelector<HTMLElement>("[data-w=call]"); if (call) { if (b.businessPhone) { act(call, `tel:${b.businessPhone}`); } else hide(call); }
    const top = r.querySelector<HTMLElement>(".tk .top"); if (top) go(top, salonPath({ id: b.companyId }));
  }
}

function renderPanel(r: HTMLElement) {
  const b = st.cur; const box = panelBox(r); const scrim = r.querySelector<HTMLElement>(".scrim");
  if (!box || !b) return;
  const open = st.panel !== null;
  hide(box, !open); hide(scrim, !open);
  r.querySelectorAll<HTMLElement>(".circ[style*='absolute']").forEach((c) => hide(c, open));
  if (!open) return;
  const mob = box.classList.contains("sheet");
  const x = `<span class="circ" data-act="closesheet" style="cursor:pointer">${ic("x")}</span>`;
  const gr = mob ? '<div class="gr"></div>' : x;
  if (scrim) act(scrim, "closesheet");
  const msg = st.msg ? `<div class="xs" data-msg style="color:#e83e63;margin-top:10px;font-weight:700">${esc(st.msg)}</div>` : "";
  if (st.panel === "late") {
    const tile = (m: number, label: string) => `<div data-act="mins:${m}" style="cursor:pointer;${st.mins === m ? "box-shadow:inset 0 0 0 2px var(--violet)" : ""}"><b>${label}</b><span class="xs b7">dəq</span></div>`;
    const minsLabel = st.mins >= 15 ? "15+" : String(st.mins);
    box.innerHTML = `${gr}<div class="${mob ? "ttl" : "h2"}">Gecikirsiniz?</div><div class="t-m sm">Salona əvvəlcədən xəbər verək ki, ${esc(b.staffName ?? "usta")} planını tənzimləsin. Qərarı salon verir.</div><div class="row gap8">${tile(5, "5")}${tile(10, "10")}${tile(15, "15+")}</div>` +
      `<span class="btn btn-ink w" data-act="latesend" style="cursor:pointer${st.busy || st.late ? ";opacity:.7" : ""}">${st.late ? esc(st.late) : `Salona xəbər ver: ${minsLabel} dəq`}</span>${msg}` +
      `<div class="card row gap12" data-act="openresched" style="cursor:pointer"><span>${ic("cal")}</span><div><b>Vaxtı dəyiş</b><div class="sm t-m">Başqa boş vaxt seçin</div></div>${ic("chev")}</div>` +
      (b.businessPhone ? `<a class="card row gap12" href="tel:${esc(b.businessPhone)}" style="color:inherit"><span>${ic("phone")}</span><div><b>Salona zəng et</b><div class="sm t-m">${esc(b.businessPhone)}</div></div>${ic("chev")}</a>` : "");
  } else if (st.panel === "cancel") {
    // Cancel: the reason (the salon sees it), how many services go, and the free-cancel rule. A visit goes as a whole.
    const parts = b.visitItems?.length && b.visitItems.length > 1 ? b.visitItems.length : 0;
    const windowText = cancelWindowText(st.windows[b.companyId]);
    const chips = REASONS.map((rs) => `<span class="chip ${st.reason === rs ? "on" : ""}" data-act="cxreason:${esc(rs)}" style="cursor:pointer">${esc(rs)}</span>`).join("");
    box.innerHTML = `${gr}<div class="${mob ? "ttl" : "h2"}">Rezervi ləğv edin</div>` +
      `<div class="t-m sm">${esc(names(b))}${parts ? ` · ${parts} xidmətin hamısı ləğv ediləcək` : ""}</div>` +
      (windowText ? `<div class="sm" style="margin-top:8px;font-weight:700">${esc(windowText)}</div>` : "") +
      `<div class="sm t-m b7" style="margin-top:14px">Səbəb</div><div class="chips" style="margin-top:8px">${chips}</div>` +
      `<span class="btn btn-dg w" data-act="cancelgo" style="cursor:pointer;margin-top:14px;opacity:${st.busy ? 0.7 : 1}">${st.busy ? "…" : "Bəli, ləğv et"}</span>${msg}` +
      `<div style="text-align:center;margin-top:12px"><span class="btn btn-ol w s" data-act="closesheet" style="cursor:pointer">Geri</span></div>`;
  } else {
    const a = st.slots[st.day]; const days = st.days.map((d) => { const dt = new Date(d + "T12:00:00"); const diff = dayDiff(d + "T12:00:00"); return `<span class="chip ${d === st.day ? "on" : ""}" data-act="rsday:${d}" style="cursor:pointer">${diff === 0 ? "Bu gün" : diff === 1 ? "Sabah" : `${dt.getDate()}, ${azDate(dt, true).split(",")[0]}`}</span>`; }).join("");
    box.innerHTML = `${gr}<div class="${mob ? "ttl" : "h2"}">Vaxtı dəyiş</div><div class="t-m sm">${esc(names(b))}${b.staffName ? ` · ${esc(b.staffName)}` : ""}. Yalnız boş vaxtlar görünür.</div><div class="chips" style="margin-top:14px">${days}</div>` +
      `<div class="slots" style="margin-top:12px">${a === undefined ? '<span class="sm t-m">…</span>' : a.length ? a.map((t) => `<span class="slot${t === st.time ? " on" : ""}" data-act="rsslot:${t}" style="cursor:pointer">${t}</span>`).join("") : '<span class="sm t-m">Bu gün boş vaxt yoxdur</span>'}</div>` +
      `<span class="btn btn-ink w" data-act="rsok" style="cursor:pointer;margin-top:14px;opacity:${st.time && !st.busy ? 1 : 0.55}">${st.busy ? "…" : st.time ? `Təsdiqlə · ${st.time}` : "Vaxt seçin"}</span>${msg}` +
      `<div style="text-align:center;margin-top:14px"><span class="btn btn-dg w s" data-act="cancel" style="cursor:pointer">Rezervi ləğv et</span></div>`;
    if (!canCancel(b)) box.querySelectorAll<HTMLElement>("[data-act=cancel]").forEach((e) => hide(e.parentElement));
  }
}

/** Free times for the booking's own services with its master, its own time counted as free (basket slots, the customer's token). */
async function loadSlots(day: string) {
  const b = st.cur; if (!b || st.slots[day]) return;
  const parts = (b.visitItems?.length ? b.visitItems : [b]).filter((x) => x.serviceId);
  if (!parts.length) { st.slots[day] = []; return; }
  const items = parts.map((x) => ({ serviceId: x.serviceId as string, staffId: x.staffAutoAssigned ? null : x.staffId ?? null }));
  const r = await api.basketSlots(b.companyId, { date: day, items }, { excludeBookingId: b.id, token: ctxRef.token }).catch(() => null);
  st.slots[day] = r ? r.slots.map((x) => x.startTime) : [];
}

// ---- entry --------------------------------------------------------------------------------------------------------
export async function hydrateBookings(ctx: Ctx) {
  ctxRef = ctx;
  if (!ctx.token) { ctx.router.replace(`/signin?next=${encodeURIComponent(ctx.here)}`); return; }
  try { st.list = await loadList(ctx.token); } catch { st.list = []; }
  await loadMeta(st.list);
  st.panel = null; st.msg = ""; st.late = ""; st.tab = new URLSearchParams(ctx.here.split("?")[1] ?? "").get("tab") === "past" ? "past" : "up";
  if (ctx.id === "W13") {
    const id = ctx.param;
    st.cur = id && id !== "current" ? (st.list.find((b) => b.id === id || b.visitItems?.some((i) => i.id === id)) ?? null) : (upcoming().find((b) => dayDiff(b.startAt) === 0) ?? upcoming()[0] ?? null);
    if (!st.cur) { ctx.router.replace("/bookings"); return; }
    const d0 = new Date(); st.days = Array.from({ length: 7 }, (_, i) => { const d = new Date(d0); d.setDate(d.getDate() + i); return iso(d); }); st.day = st.days[0]; st.slots = {}; st.time = null;
    if (groupOf(st.cur) !== "upcoming") { renderPast(ctx); return; }
    renderDetail(ctx);
    if (new URLSearchParams(ctx.here.split("?")[1] ?? "").get("late") === "1" && dayDiff(st.cur.startAt) === 0) { st.panel = "late"; ctx.roots.forEach(renderPanel); }
  } else if (ctx.id === "W19") {
    const salons = (await loadSalons()).filter((s) => s.openNow === true);
    for (const r of ctx.roots) {
      r.querySelectorAll<HTMLElement>(".segc > span").forEach((s, i) => { act(s, `btab:${i === 0 ? "up" : "past"}`); });
      r.querySelectorAll<HTMLElement>(".be").forEach((e) => hide(e));
      const h = Array.from(r.querySelectorAll<HTMLElement>(".h-sec")).find((e) => /Yaxınlıqda/.test(txt(e)));
      const box = h?.nextElementSibling as HTMLElement | null;
      if (h && box) { if (!salons.length) { hide(h); hide(box); } else { const cards = Array.from(box.querySelectorAll<HTMLElement>(".sc")); cards.forEach((c, i) => { const s = salons[i]; if (!s) { c.remove(); return; } const k = toCard(s); const t = document.createElement("template"); t.innerHTML = c.outerHTML; const imgs = c.querySelectorAll<HTMLImageElement>(".mo img"); imgs.forEach((im, j) => { if (k.photos[j]) im.src = k.photos[j]; }); const nm = c.querySelector(".nm"); if (nm) nm.textContent = s.name; go(c, salonPath(s)); }); } }
      r.querySelectorAll<HTMLElement>(".btn").forEach((x) => { const s = txt(x); if (/Görünüşlərə/.test(s)) go(x, "/looks"); if (/Salon axtar/.test(s)) go(x, "/search"); });
      if (r.closest(".mob")) { const mb = r.querySelector<HTMLElement>(".mb"); const live = r.querySelector<HTMLElement>(".live"); hide(live); mb?.querySelectorAll(".h-sec, .map, .card").forEach((e) => hide(e as HTMLElement)); if (mb && !mb.querySelector("[data-empty]")) mb.querySelector(".segc")?.insertAdjacentHTML("afterend", `<div data-empty style="text-align:center;padding:48px 0 10px"><div class="h2">Hələ rezerviniz yoxdur</div><div class="t-m" style="margin:6px 0 18px">Real işlərə baxın və bəyəndiyiniz görünüşdən birbaşa yazılın.</div><div class="row gap12" style="justify-content:center"><span class="btn btn-v" data-go="/looks" style="cursor:pointer">Görünüşlərə bax</span><span class="btn btn-ol" data-go="/search" style="cursor:pointer">Salon axtar</span></div></div>`); }
    }
  } else renderList(ctx);
}

const rerender = (ctx: Ctx) => { if (ctx.id === "W13") { renderDetail(ctx); } else renderList(ctx); };
const fail = (e: unknown, ctx: Ctx) => { st.msg = bookingErrorText(e, "Alınmadı, bir az sonra yenidən cəhd edin."); st.busy = false; ctx.roots.forEach(renderPanel); };

/** Click actions of this module; returns true when handled. */
export function bookingAct(k: string, v: string, a: HTMLElement, ctx: Ctx): boolean {
  const token = ctx.token; const b = st.cur;
  if (k === "btab") { st.tab = v as St["tab"]; renderList(ctx); return true; }
  if (k === "route" && v) { window.open(`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(v)}`, "_blank", "noopener"); return true; }
  if (k === "tel" && v) { window.location.href = `tel:${v}`; return true; }
  if (k === "ics") { if (token) void downloadBookingIcs(token, v); return true; }
  if (k === "openlate") { st.panel = "late"; st.msg = ""; ctx.roots.forEach(renderPanel); return true; }
  if (k === "closesheet") { st.panel = null; st.msg = ""; ctx.roots.forEach(renderPanel); return true; }
  if (k === "mins") { st.mins = Number(v); st.late = ""; ctx.roots.forEach(renderPanel); return true; }
  if (k === "latesend") {
    if (!token || !b || st.busy || st.late) return true;
    st.busy = true; st.msg = ""; ctx.roots.forEach(renderPanel);
    void api.lateBooking(token, (b.visitItems?.[0] ?? b).id, st.mins).then(() => { st.busy = false; st.late = "Salona xəbər getdi ✓"; ctx.roots.forEach(renderPanel); }).catch((e) => { st.busy = false; st.msg = e instanceof ApiError && e.status === 409 ? "Gecikmə yalnız rezervin günündə və ləğv edilməmiş rezerv üçün bildirilir." : bookingErrorText(e, "Xəbər göndərilmədi, salona zəng edin."); ctx.roots.forEach(renderPanel); });
    return true;
  }
  if (k === "openresched") { st.panel = "resched"; st.msg = ""; st.time = null; ctx.roots.forEach(renderPanel); void loadSlots(st.day).then(() => ctx.roots.forEach(renderPanel)); return true; }
  if (k === "rsday") { st.day = v; st.time = null; ctx.roots.forEach(renderPanel); void loadSlots(v).then(() => ctx.roots.forEach(renderPanel)); return true; }
  if (k === "rsslot") { st.time = v; ctx.roots.forEach(renderPanel); return true; }
  if (k === "rsok") {
    if (!token || !b || !st.time || st.busy) return true;
    st.busy = true; ctx.roots.forEach(renderPanel);
    // A multi-service visit moves as a whole; a single booking on its own.
    const multi = !!b.visitId && (b.visitItems?.length ?? 0) > 1;
    const p = multi && b.visitId ? api.rescheduleVisit(token, b.visitId, { appointmentDate: st.day, startTime: st.time }) : api.rescheduleBooking(token, b.id, st.day, st.time);
    void p.then(async () => { st.list = await loadList(token); st.cur = st.list.find((x) => x.id === b.id || x.visitItems?.some((i) => i.id === b.id)) ?? b; st.busy = false; st.panel = null; st.slots = {}; ctx.roots.forEach((r) => renderPanel(r)); rerender(ctx); }).catch((e) => fail(e, ctx));
    return true;
  }
  if (k === "cancel") {
    if (!token || !b) return true;
    st.panel = "cancel"; st.msg = ""; ctx.roots.forEach(renderPanel);
    return true;
  }
  if (k === "cxreason") { st.reason = v; ctx.roots.forEach(renderPanel); return true; }
  if (k === "cancelgo") {
    if (!token || !b || st.busy) return true;
    st.busy = true; st.msg = ""; ctx.roots.forEach(renderPanel);
    // A multi-service visit goes as a whole (one call); a single booking on its own.
    const multi = !!b.visitId && (b.visitItems?.length ?? 0) > 1;
    const p = multi && b.visitId ? api.cancelVisit(token, b.visitId, st.reason) : api.cancelBooking(token, b.id, st.reason);
    void p.then(async () => { st.list = await loadList(token); st.cur = st.list.find((x) => x.id === b.id || x.visitItems?.some((i) => i.id === b.id)) ?? { ...b, status: "CANCELLED" }; st.busy = false; st.panel = null; ctx.roots.forEach(renderPanel); rerender(ctx); }).catch((e) => fail(e, ctx));
    return true;
  }
  void a;
  return false;
}

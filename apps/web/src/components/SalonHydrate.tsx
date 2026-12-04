"use client";

import { brandFallback, initialsFallback } from "@/lib/brandFallback";
import { useEffect } from "react";

import { messagingApi } from "@/lib/api-messaging";
import { TOKEN_KEY } from "@/lib/sessionStore";
import { api, assetUrl, type BusinessHoursItem, type PublicSalonProfile, type StaffWorkPhoto } from "@/lib/api";
import { formatWith } from "@/lib/dates";
import { PROOF_MIN, realCover } from "@/lib/format";
import { fmtPrice } from "@/lib/booking-pricing";
import { esc, ic } from "@/lib/spec/h";

const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
const dur = (m?: number | null) => (m ? (m >= 60 ? `${Math.floor(m / 60)} saat${m % 60 ? ` ${m % 60} dəq` : ""}` : `${m} dəq`) : "");
const MTABS = ["services", "team", "reviews", "about"] as const;
const dayName = (d: string) => formatWith(new Date(2024, 0, ["MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY", "SATURDAY", "SUNDAY"].indexOf(d.toUpperCase()) + 1), "az", { weekday: "long" });
const rate = (n: number) => n.toFixed(1).replace(".", ",");

/** W05: the spec frame is rendered as-is; this swaps text and photos for the live salon and wires service choice and "Vaxt seç". */
export function SalonHydrate({ profile: p, portfolio, hours }: { profile: PublicSalonProfile; portfolio: StaffWorkPhoto[]; hours: BusinessHoursItem[] }) {
  useEffect(() => {
    window.setTimeout(() => window.dispatchEvent(new Event("booqi:ready")), 0);
    const roots = Array.from(document.querySelectorAll<HTMLElement>('[data-spec="W05"]'));
    const cur = !p.currency || p.currency === "AZN" ? "₼" : p.currency;
    const price = (v?: number | null, from?: boolean, type?: string | null, max?: number | null) => (v == null ? "" : fmtPrice(v, cur, type ?? (from ? "FROM" : null), max));
    const photos = [realCover(p.coverImageUrl), ...p.photos.map((u) => realCover(assetUrl(u))), ...portfolio.map((w) => realCover(assetUrl(w.url)))].filter((u, i, a): u is string => !!u && a.indexOf(u) === i);
    const logo = realCover(assetUrl(p.logoUrl)) ?? photos[0];
    const reviewsN = p.reviewCount || p.reviews.length;
    const avg = p.ratingAverage ?? (p.reviews.length ? p.reviews.reduce((a, r) => a + (r.rating ?? 0), 0) / p.reviews.length : null);
    const where = [p.businessAddress, p.city && !(p.businessAddress ?? "").toLowerCase().includes(p.city.toLowerCase()) ? p.city : null].filter(Boolean).join(", ");
    // Plain services, then the combos under their own heading (only when the salon has combos).
    const ordered = [...p.services.filter((s) => !s.combo), ...p.services.filter((s) => s.combo)];
    const firstCombo = ordered.findIndex((s) => s.combo);
    let sel = ordered[0] ?? null;
    let slots: string[] = [];
    const bookHref = (extra = "") => `/booking/${p.id}${sel ? `?service=${sel.id}${extra}` : ""}`;
    let live = true;
    let mtab: (typeof MTABS)[number] = "services";

    const paint = () => {
      for (const r of roots) {
        const desk = !!r.closest(".dsk");
        // name, rating, photos, logo
        r.querySelectorAll(".h1, .ttl").forEach((e) => (e.textContent = p.name));
        const meta = desk ? r.querySelector(".g12 .row.gap12 > span:has(> b)") : r.querySelector(".ttl + div");
        if (meta) meta.innerHTML = `${avg ? `<span class="star">★</span> ${desk ? `<b>${rate(avg)}</b>` : rate(avg)} · ${reviewsN} rəy · ` : ""}${esc(where)}`;
        const imgs = Array.from(r.querySelectorAll<HTMLImageElement>(desk ? 'div[style*="2fr 1fr 1fr"] img' : 'div[style*="height:290px"] img'));
        imgs.forEach((im, i) => { if (photos[i]) im.src = photos[i]; });
        const lg = r.querySelector<HTMLImageElement>(".ring img"); if (lg && logo) lg.src = logo;
        // highlight row: the salon's own photos under the spec's labels (never other salons); hidden when it has none
        const sts = Array.from(r.querySelectorAll<HTMLElement>(".stories .story")).slice(desk ? 0 : 0);
        sts.forEach((st, i) => { const im = st.querySelector("img"); const ph = photos[(i + 1) % Math.max(photos.length, 1)]; if (im && ph) im.src = ph; else st.style.display = "none"; });
        // "Bu həftə N nəfər yazılıb": the real count, and only from PROOF_MIN up (below that the chip says nothing useful)
        r.querySelectorAll<HTMLElement>(".proof").forEach((e) => { if (!/nəfər yazılıb/.test(e.textContent ?? "")) return; if ((p.weekBookings ?? 0) >= PROOF_MIN) { if (e.lastChild) e.lastChild.textContent = `Bu həftə ${p.weekBookings} nəfər yazılıb`; } else e.style.display = "none"; });
        // CTA
        r.querySelectorAll<HTMLElement>(".btn").forEach((b) => { if (/Vaxt seç/.test(b.textContent ?? "")) { b.setAttribute("data-go", bookHref()); b.style.cursor = "pointer"; } });
        if (!desk) {
          // Mobile reviews: the frame ships two invented reviews; show the salon's real ones (with photo).
          const tabs = Array.from(r.querySelectorAll("span")).find((e) => (e.textContent ?? "").trim() === "Haqqında")?.parentElement;
          const box = tabs?.nextElementSibling as HTMLElement | null;
          if (tabs && box) {
            // The frame draws four tabs with only "Rəylər" filled in; live, each tab shows the salon's own data.
            Array.from(tabs.children).forEach((el, i) => { const h = el as HTMLElement; const on = MTABS[i] === mtab; h.dataset.mtab = MTABS[i]; h.style.cssText = `padding-bottom:9px;cursor:pointer${on ? ";color:var(--ink);border-bottom:3px solid var(--violet)" : ""}`; });
            const empty = (txt: string) => `<div class="t-m" style="padding:8px 0">${txt}</div>`;
            const revRow = mtab === "reviews" && p.reviews.length > 0;
            box.className = revRow ? "row gap8" : "";
            box.style.cssText = revRow ? "margin-top:12px;overflow-x:auto;scrollbar-width:none" : "margin-top:4px";
            if (mtab === "services") box.innerHTML = p.services.length
              ? ordered.map((sv, i) => { const on = sel?.id === sv.id; return `${i === firstCombo ? '<div class="sm t-m b7" style="margin:12px 0 4px">Dəstlər</div>' : ""}<div class="svc" data-i="${p.services.indexOf(sv)}" style="cursor:pointer;gap:12px;padding:12px 0"><img class="th" src="${esc(sv.photoUrl || brandFallback("", true))}" alt="" style="width:52px;height:52px"><div class="tx"><b style="font-size:15px">${esc(sv.name)}</b><span style="font-size:13px">${esc(dur(sv.durationMinutes))}</span></div><span class="pr" style="font-size:15px">${esc(price(sv.price, sv.priceFrom, sv.priceType, sv.priceMax))}</span><span aria-hidden="true" style="flex:none;width:28px;height:28px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-weight:800;font-size:14px;${on ? "background:var(--violet);color:#fff" : "border:1.5px solid var(--line);color:var(--ink)"}">${on ? "✓" : "+"}</span></div>`; }).join("")
              : empty("Hələ xidmət əlavə edilməyib.");
            else if (mtab === "team") box.innerHTML = p.staff.length
              ? p.staff.map((m) => `<div class="row gap12" style="padding:10px 0;border-bottom:1px solid var(--line)"><img src="${esc(m.avatarUrl ? assetUrl(m.avatarUrl) ?? "" : initialsFallback(m.name))}" alt="" style="width:48px;height:48px;border-radius:50%;object-fit:cover;flex:none"><div style="min-width:0"><b style="display:block;font-size:15px">${esc(m.name)}</b>${m.rating != null ? `<span class="sm t-m b7"><span class="star">★</span> ${rate(m.rating)}</span>` : ""}</div></div>`).join("")
              : empty("Komanda hələ göstərilməyib.");
            else if (mtab === "reviews") box.innerHTML = p.reviews.length
              ? p.reviews.slice(0, 6).map((rv) => `<div class="card" style="width:150px;flex:none;overflow:hidden">${rv.photos?.[0] ? `<img src="${esc(rv.photos[0])}" alt="" style="width:100%;height:84px;object-fit:cover" loading="lazy">` : ""}<div style="padding:8px 10px" class="xs"><b><span class="star">★</span> ${Math.round(rv.rating ?? 5)} · ${esc(rv.authorName ?? "Müştəri")}</b><div class="t-m b7">${esc(rv.comment ?? "")}</div></div></div>`).join("")
              : empty("Hələ rəy yoxdur.");
            else box.innerHTML = `${p.about ? `<div class="sm" style="padding:8px 0;line-height:1.5">${esc(p.about)}</div>` : ""}${hours.length ? `<div class="b8" style="margin:10px 0 4px">İş saatları</div>${hours.map((h) => `<div class="row sp sm" style="padding:5px 0"><span class="t-m b7">${esc(dayName(h.dayOfWeek))}</span><b>${h.isOpen ? `${esc(h.openTime?.slice(0, 5) ?? "")}–${esc(h.closeTime?.slice(0, 5) ?? "")}` : "Bağlıdır"}</b></div>`).join("")}` : ""}${p.businessAddress ? `<div class="sm b7 row gap8" style="margin-top:12px">${ic("pin")}${esc(p.businessAddress)}</div>` : ""}${p.phone ? `<a class="sm b7" href="tel:${esc(p.phone)}" style="display:block;margin-top:10px;color:var(--vtext)">${esc(p.phone)}</a>` : ""}` || empty("Məlumat yoxdur.");
          }
        }
        if (!desk) { const bar = r.querySelector('div[style*="z-index:41"]'); const t = bar?.querySelector(".xs"); if (t && sel) t.textContent = sel.name; const pr = bar?.querySelector("b"); if (pr && sel) pr.textContent = price(sel.price, sel.priceFrom, sel.priceType, sel.priceMax); }
      }
      // services (desktop list)
      const dsk = document.querySelector<HTMLElement>('.dsk [data-spec="W05"]');
      if (dsk) {
        const first = dsk.querySelector(".svc");
        const box = first?.parentElement;
        if (box && p.services.length) box.innerHTML = ordered.map((s, i) => `${i === firstCombo ? '<div class="sm t-m b7" style="margin:12px 0 4px">Dəstlər</div>' : ""}<div class="svc" data-i="${p.services.indexOf(s)}" style="cursor:pointer"><img class="th" src="${esc(s.photoUrl || brandFallback("", true))}" alt=""><div class="tx"><b>${esc(s.name)}</b><span>${esc(dur(s.durationMinutes))}${s.description ? ` · ${esc(s.description)}` : ""}</span></div><span class="pr">${esc(price(s.price, s.priceFrom, s.priceType, s.priceMax))}</span><span class="add${sel?.id === s.id ? " on" : ""}">${ic(sel?.id === s.id ? "check" : "plus")}</span></div>`).join("");
        const card = dsk.querySelector(".card[style*='sticky']");
        if (card && sel) {
          const rows = card.querySelectorAll(".row.sp");
          const cnt = rows[0]?.querySelector("span.sm"); if (cnt) cnt.textContent = "1 xidmət";
          const line = rows[1]; if (line) line.innerHTML = `<div><b>${esc(sel.name)}</b><div class="sm t-m">${esc(dur(sel.durationMinutes))}</div></div><b>${esc(price(sel.price, sel.priceFrom, sel.priceType, sel.priceMax))}</b>`;
          const lbl = Array.from(card.querySelectorAll(".b7.sm")).find((e) => /bu gün boş/i.test(e.textContent ?? "")); if (lbl) lbl.textContent = slots.length ? `${sel.name} üçün bu gün boş` : "Bu gün boş vaxt yoxdur";
          const sl = card.querySelector(".slots"); if (sl) sl.innerHTML = slots.slice(0, 3).map((s) => `<span class="slot" data-go="${bookHref(`&date=${today()}&time=${s}`)}" style="cursor:pointer">${s}</span>`).join("") + (slots.length > 3 ? `<span class="slot more" data-go="${bookHref()}" style="cursor:pointer">+${slots.length - 3}</span>` : "");
        }
        const crumb = Array.from(dsk.querySelectorAll(".sm.t-m.b7")).find((e) => /^Kəşf \//.test((e.textContent ?? "").trim()));
        if (crumb) crumb.innerHTML = `Kəşf / ${p.category ? `${esc(p.category)} / ` : ""}${p.city ? `${esc(p.city)} / ` : ""}<span style="color:var(--ink)">${esc(p.name)}</span>`;
        const all = Array.from(dsk.querySelectorAll<HTMLElement>(".btn")).find((e) => /Bütün fotolar/.test(e.textContent ?? ""));
        if (all) { all.lastChild!.textContent = `Bütün fotolar · ${photos.length}`; if (photos.length < 2) all.style.display = "none"; }
        // "Bu həftə N nəfər yazılıb": real weekBookings fills the frame's own proof chip
        // team
        const teamHead = Array.from(dsk.querySelectorAll(".h-sec")).find((h) => /Komanda/.test(h.textContent ?? ""));
        const team = teamHead?.nextElementSibling;
        if (team && p.staff.length) team.innerHTML = p.staff.map((m) => `<div style="text-align:center"><div class="ring">${m.avatarUrl ? `<img src="${esc(assetUrl(m.avatarUrl) ?? "")}" alt="" style="width:84px;height:84px">` : `<img src="${esc(initialsFallback(m.name))}" alt="" style="width:84px;height:84px">`}</div><b style="display:block;margin-top:8px">${esc(m.name)}</b><span class="sm t-m b7">${m.rating != null ? `★ ${String(m.rating.toFixed(1)).replace(".", ",")}${m.reviewCount ? ` · ${m.reviewCount} rəy` : ""}` : esc(m.role ?? "")}</span></div>`).join("");
        // reviews
        const revHead = Array.from(dsk.querySelectorAll(".h-sec")).find((h) => /Rəylər/.test(h.textContent ?? ""));
        const revs = revHead?.nextElementSibling;
        if (revHead) { const b = revHead.querySelector("b"); if (b && avg) b.innerHTML = `Rəylər <span class="t-m" style="font-size:18px">★ ${rate(avg)} · ${reviewsN}</span>`; }
        if (revs && p.reviews.length) revs.innerHTML = p.reviews.slice(0, 3).map((r) => `<div class="card" style="overflow:hidden"><div style="padding:12px 14px"><div class="row gap8 sm b7">${Array.from({ length: Math.round(r.rating ?? 5) }, () => '<svg class="ic icf star" style="width:13px;height:13px"><use href="#i-star"/></svg>').join("")} ${esc(r.authorName ?? "Müştəri")}</div><div class="sm" style="margin-top:4px">${esc(r.comment ?? "")}</div></div>${r.photos?.[0] ? `<img src="${esc(r.photos[0])}" alt="" style="width:100%;height:120px;object-fit:cover" loading="lazy">` : ""}</div>`).join("");
        else if (revs) revs.innerHTML = '<div class="t-m">Hələ rəy yoxdur.</div>';
        // hours + address
        const hc = Array.from(dsk.querySelectorAll(".card")).find((c) => /İş saatları/.test(c.textContent ?? ""));
        if (hc) {
          const day = (d: string) => formatWith(new Date(2024, 0, ["MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY", "SATURDAY", "SUNDAY"].indexOf(d.toUpperCase()) + 1), "az", { weekday: "long" });
          hc.innerHTML = `<div class="b8" style="margin-bottom:6px">İş saatları</div>${hours.map((h) => `<div class="row sp sm" style="padding:5px 0"><span class="t-m b7">${esc(day(h.dayOfWeek))}</span><b>${h.isOpen ? `${esc(h.openTime?.slice(0, 5) ?? "")}–${esc(h.closeTime?.slice(0, 5) ?? "")}` : "Bağlıdır"}</b></div>`).join("")}<div class="hr" style="margin:10px 0"></div><div class="sm b7 row gap8">${ic("pin")}${esc(p.businessAddress ?? where)}</div>`;
        }
      }
    };
    paint();
    if (sel && p.onlineBookingEnabled) {
      api.slots(null, p.id, sel.id, today()).then((s) => { if (live) { slots = s; paint(); } }).catch(() => {});
    }
    const click = (e: Event) => {
      // "Salona yaz": open (or create) the conversation, then land in it. Signed-out visitors sign in first.
      const chat = (e.target as Element).closest<HTMLElement>(".row.sp")?.querySelector("svg use[href='#i-chat']") ? (e.target as Element).closest<HTMLElement>(".row.sp") : null;
      if (chat && /Salona yaz/.test(chat.textContent ?? "")) {
        let tok: string | null = null;
        try { tok = localStorage.getItem(TOKEN_KEY); } catch { /* storage blocked */ }
        if (!tok) { window.location.href = `/signin?next=${encodeURIComponent(window.location.pathname)}`; return; }
        messagingApi.open(tok, p.id).then((t) => { window.location.href = `/me/messages?c=${encodeURIComponent(t.conversationId)}`; }).catch(() => {});
        return;
      }
      const tabEl = (e.target as Element).closest<HTMLElement>('[data-spec="W05"] [data-mtab]');
      if (tabEl) { mtab = tabEl.dataset.mtab as (typeof MTABS)[number]; paint(); return; }
      const row = (e.target as Element).closest<HTMLElement>('[data-spec="W05"] .svc[data-i]');
      if (row) { sel = p.services[Number(row.dataset.i)] ?? sel; slots = []; paint(); if (sel && p.onlineBookingEnabled) api.slots(null, p.id, sel.id, today()).then((s) => { if (live) { slots = s; paint(); } }).catch(() => {}); }
    };
    document.addEventListener("click", click);
    return () => { live = false; document.removeEventListener("click", click); };
  }, [p, portfolio, hours]);
  useEffect(() => {
    // W05 map block: the same live map component, one photo pin at the salon and a "Marşrut" link
    if (p.latitude == null || p.longitude == null) return;
    const host = document.querySelector<HTMLElement>('[data-spec="W05"] .map');
    if (!host) return;
    let ctl: { destroy: () => void } | null = null; let off = false;
    const lat = p.latitude, lng = p.longitude;
    const go = () => import("@/lib/spec/livemap").then(async ({ mountMap }) => {
      if (off) return;
      const c = await mountMap(host, { points: [{ id: String(p.id), lat, lng, label: "", cover: realCover(p.coverImageUrl) ?? brandFallback(p.name, true) }], photoPin: true, dark: !!host.closest(".dk"), scrollHint: true });
      if (off) { c.destroy(); return; }
      ctl = c; host.classList.add("live");
      c.select(String(p.id), false);
      const a = document.createElement("a"); a.className = "btn btn-gl s"; a.target = "_blank"; a.rel = "noopener noreferrer"; a.setAttribute("data-route", "");
      a.href = `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`;
      a.style.cssText = "position:absolute;z-index:4;right:12px;bottom:12px;background:var(--surface,#fff);color:#1d1730;box-shadow:var(--sh)";
      a.innerHTML = `${ic("route")}Marşrut`; host.appendChild(a);
    }).catch(() => {});
    const t = (window.requestIdleCallback ?? ((f: () => void) => window.setTimeout(f, 200)))(go);
    return () => { off = true; ctl?.destroy(); void t; host.querySelector("[data-route]")?.remove(); };
  }, [p]);
  return null;
}

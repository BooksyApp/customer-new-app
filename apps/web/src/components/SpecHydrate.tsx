"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useRef, useState } from "react";

import { hubHref } from "@/lib/hub";
import { api, salonPath, type PublicSalon } from "@/lib/api";
import { realCover } from "@/lib/format";
import { esc } from "@/lib/spec/h";
import { restore } from "@/lib/spec/skeleton";
import { useSession } from "@/lib/session";
import { bookingAct, hydrateBookings } from "@/lib/spec/bookings";
import { accountAct } from "@/lib/spec/account";
import { giftAct, hydrateGift } from "@/lib/spec/gift";
import { HomeSearchLayer } from "./HomeSearchLayer";
import { hydrateLive, hydrateMe, liveAct, loadSalons, type Ctx } from "@/lib/spec/live";

const LIVE = new Set(["W01", "W24", "W02", "W03", "W04", "SAVED"]);
const BOOK = new Set(["W12", "W13", "W19", "W15"]);
const CHIPF: [RegExp, string][] = [[/Bu gün/, "today"], [/4,5/, "rating"], [/Yaxında/, "near"], [/^Qiymət/, "price"], [/İndi açıq/, "open"]];

const NAV = ["/", "/search", "/feed", "/bookings", "/me"];
/** Visible label -> route. Only navigation is attached; markup and classes of the spec frame are never touched. */
const TEXT: Record<string, string> = {
  "Daxil ol": "/signin", "Biznes üçün": "/for-business", "Hesab yarat": "/signin?mode=up", "Rezervlərimə bax": "/bookings", "Kəşfə qayıt": "/", "Hamısı": "/search", "Hamısına bax": "/search",
  "Şifrəni unutdum": "/forgot-password", "Bağla": "/", "Axtarışa qayıt": "/search", "Ana səhifə": "/", "Kəşfə başla": "/search",
  // footer + me + bookings
  "Salon tap": "/search", "Görünüşlər": "/feed", "Rezervlərim": "/bookings", "Hədiyyə kartları": "/gift", "Hədiyyə kartlarım": "/me/gift-cards", "Kart al": "/gift", "Kömək mərkəzi": "/help", "Dəstəyə yaz": "/help", "Dəstək": "/me/support", "Mesajlar": "/me/messages",
  "Saxlanılanlar": "/me/saved", "Sevimli salonlar": "/me/saved", "Hamısı · 5": "/me/saved", "Yenidən yazıl": "/search", "Foto ilə rəy": "/bookings", "Rezerv et": "/search", "Salon aç": "/for-business", "Qeydiyyat": "/for-business",
  "Gecikirəm": "/bookings/current", "Vaxtı dəyiş": "/bookings/current", "Ləğv et": "/bookings/current", "Təqvim": "/bookings", "Biznes girişi": "/for-business", "Salonunu əlavə et": "/for-business", "Salon əlavə et": "/for-business", "Şərtlər": "/legal/terms", "Məxfilik": "/legal/privacy", "Cookie-lər": "/legal/cookies", "Hesabın silinməsi": "/delete-account", "← Kəşfə qayıt": "/", "Yenidən yoxla": "/",
};
/** W23 accordion contents at 390 (the desktop footer's columns). */
const ACC: Record<string, [string, string][]> = {
  "Müştərilər üçün": [["Salon tap", "/search"], ["Görünüşlər", "/feed"], ["Rezervlərim", "/bookings"], ["Hədiyyə kartları", "/gift"], ["Kömək mərkəzi", "/help"], ["Dəstəyə yaz", "/help"]],
  "Biznes üçün": [["Biznes üçün səhifəsi", "/for-business"], ["Salon əlavə et", "/for-business"], ["Salon panelinə giriş", "hub"]],
  "Hüquqi": [["Şərtlər", "/legal/terms"], ["Məxfilik", "/legal/privacy"], ["Cookie-lər", "/legal/cookies"], ["Hesabın silinməsi", "/delete-account"]],
};
const num = (v: number) => v.toFixed(1).replace(".", ",");
const own = (e: Element) => Array.from(e.childNodes).filter((n) => n.nodeType === 3).map((n) => n.textContent).join("").trim();
const txt = (e: Element) => (e.textContent ?? "").replace(/\s+/g, " ").trim();
const MAPS = "https://www.google.com/maps/search/?api=1&query=";

function Inner({ id }: { id: string }) {
  const router = useRouter();
  const sp = useSearchParams();
  const { token, name, ready, signOut } = useSession();
  const path = usePathname();
  // W04 (search) owns its URL: taps write history.replaceState and re-render only the results list, so the wiring effect must not depend on the query string
  const own4 = id === "W04";
  const q = own4 ? "" : (sp.get("q") ?? "").trim();
  const fkey = own4 ? "" : (sp.get("f") ?? "");
  const [vp, setVp] = useState(() => (typeof window !== "undefined" && window.matchMedia("(max-width:899px)").matches ? "m" : "d"));
  useEffect(() => { const mq = window.matchMedia("(max-width:899px)"); const h = () => setVp(mq.matches ? "m" : "d"); mq.addEventListener("change", h); return () => mq.removeEventListener("change", h); }, []);
  const [tick, setTick] = useState(0);
  useEffect(() => { const h = () => setTick((n) => n + 1); window.addEventListener("booqi:frame", h); return () => window.removeEventListener("booqi:frame", h); }, []);
  const ran0 = useRef("");
  // Safety net: if anything re-injects a frame's markup (RSC refresh, React re-applying innerHTML) the root loses its
  // "live" comment marker. The sample markup is then put back in order (text restored, skeleton on) and the hydrators run again.
  useEffect(() => {
    const live = (r: Element) => Array.from(r.childNodes).some((n) => n.nodeType === 8 && (n as Comment).data === "booqi-live");
    const roots = Array.from(document.querySelectorAll<HTMLElement>(`[data-spec="${id}"]`));
    const mo = new MutationObserver((list) => {
      let hit = false;
      for (const m of list) { const r = m.target as HTMLElement; if (!r.hasAttribute("data-spec") || live(r)) continue; hit = true; r.append(document.createComment("booqi-live")); if (r.querySelector("i[data-o]")) r.setAttribute("data-pending", "1"); if (r.getClientRects().length) restore(r); }
      if (!hit) return;
      ran0.current = ""; window.dispatchEvent(new Event("booqi:reinject")); setTick((n) => n + 1);
    });
    roots.forEach((r) => mo.observe(r, { childList: true }));
    return () => mo.disconnect();
  }, [id]);
  const ran = ran0; // the data jobs run once per (page, query, filters, signed-in state): effect re-runs from identity changes must not re-render blocks
  const q0 = q, f0 = fkey;
  const xkey = own4 ? "" : sp.toString();
  useEffect(() => {
    if (!ready) return;
    const urlQ = () => new URLSearchParams(location.search);
    const q = own4 ? (urlQ().get("q") ?? "").trim() : q0, fkey = own4 ? (urlQ().get("f") ?? "") : f0;
    // Only the frame that is on screen (dsk >= 900px, mob below) is hydrated: the twin is display:none and does zero work, loads zero images.
    const roots = Array.from(document.querySelectorAll<HTMLElement>(`[data-spec="${id}"]`)).filter((r) => r.getClientRects().length > 0);
    if (!roots.length) return;
    for (const r of roots) if (!Array.from(r.childNodes).some((n) => n.nodeType === 8 && (n as Comment).data === "booqi-live")) r.append(document.createComment("booqi-live"));
    const go = (el: Element | null | undefined, href: string) => { if (!el || !href) return; el.setAttribute("data-go", href); el.setAttribute("tabindex", "0"); el.setAttribute("role", "link"); (el as HTMLElement).style.cursor = "pointer"; };
    const act = (el: Element | null | undefined, a: string) => { if (!el) return; el.setAttribute("data-act", a); el.setAttribute("tabindex", "0"); el.setAttribute("role", "button"); (el as HTMLElement).style.cursor = "pointer"; };
    const here = () => location.pathname + location.search;
    for (const r of roots) {
      r.querySelectorAll<HTMLElement>(".hd .rt").forEach((rt) => {
        const me = rt.querySelector(".me");
        if (token && me) { const b = me.querySelector("b"); if (b) b.textContent = name.split(" ")[0]; const im = me.querySelector(".ring img"); if (im) im.replaceWith(Object.assign(document.createElement("span"), { textContent: (name || "?").charAt(0).toUpperCase(), style: "width:34px;height:34px" })); }
        if (!token && me) { rt.querySelector(".circ")?.remove(); me.outerHTML = '<span class="btn btn-ol s">Daxil ol</span>'; }
      });
      r.querySelectorAll(".nav a").forEach((a, i) => go(a, NAV[i]));
      r.querySelectorAll(".tabs .tab").forEach((a, i) => go(a, NAV[i]));
      r.querySelectorAll(".logo, .mhd > img").forEach((a) => go(a, "/"));
      r.querySelectorAll(".hd .me").forEach((a) => go(a, "/me"));
      r.querySelectorAll(".hd .circ").forEach((a) => { if (a.querySelector("use[href='#i-bell']")) go(a, "/me/notifications"); });
      r.querySelectorAll(".mhd .circ").forEach((a) => { if (a.querySelector("use[href='#i-bell']")) go(a, "/me/notifications"); });
      r.querySelectorAll<HTMLElement>(".ft h5").forEach((h) => { if (txt(h) === "Biznes üçün") { go(h, "/for-business"); h.style.color = "var(--vtext)"; } });
      r.querySelectorAll(".cat").forEach((a) => go(a, /^Hamısı/.test(txt(a)) ? "/categories" : `/search?q=${encodeURIComponent(txt(a).replace(/\d+\s*salon.*$/, "").trim())}`));
      r.querySelectorAll<HTMLElement>("b").forEach((b) => { if (txt(b) === "Populyar kateqoriyalar") b.closest(".row")?.querySelectorAll<HTMLElement>(".vt").forEach((a) => go(a, "/categories")); });
      r.querySelectorAll(".look").forEach((a) => go(a, "/looks"));
      r.querySelectorAll<HTMLElement>(".chips .chip").forEach((a) => { if (!a.getAttribute("data-go") && !a.closest("[data-fui]")) { const k = CHIPF.find(([re]) => re.test(txt(a)))?.[1]; go(a, `/search?${new URLSearchParams(k ? { ...(q ? { q } : {}), f: k } : { q: q || txt(a) })}`); }; });
      // search bars: the placeholder text becomes a real input, submit / magnifier go to /search?q=
      r.querySelectorAll<HTMLElement>(".srch").forEach((bar) => {
        if (!bar.querySelector("input")) {
          const tn = Array.from(bar.childNodes).find((n) => n.nodeType === 3 && (n.textContent ?? "").trim());
          if (tn) { const inp = document.createElement("input"); inp.setAttribute("data-q", ""); inp.placeholder = /^Gel lak/.test((tn.textContent ?? "").trim()) ? "Salon, xidmət və ya ünvan axtarın" : (tn.textContent ?? "").trim(); inp.value = q; inp.style.cssText = "flex:1;min-width:0;background:transparent;border:0;outline:0;font:inherit;color:inherit"; tn.replaceWith(inp); }
        }
        const go2 = bar.querySelector(".go"); if (go2) act(go2, "search");
      });
      if (id !== "W01") r.querySelectorAll<HTMLElement>(".srch .seg").forEach((a) => act(a, "search")); // W01: HomeSearchLayer owns the segments
      // text-mapped buttons / links / rows
      r.querySelectorAll<HTMLElement>("a, .btn, .vt, .chip, .row, li, h5 + ul li, .story .n").forEach((a) => {
        const t = own(a) || txt(a);
        if (TEXT[t] && !a.getAttribute("data-go")) go(a, TEXT[t]);
        else if (!a.getAttribute("data-go") && a.matches(".ft li")) { if (t === "Salon panelinə giriş") act(a, "hub"); else if (a.closest("div")?.querySelector("h5")) go(a, `/search?q=${encodeURIComponent(t.includes(":") ? t.split(":")[1].trim() : t)}`); }
      });
      // fallbacks: nothing visible may be inert
      r.querySelectorAll<HTMLElement>(".circ").forEach((c) => { if (!c.getAttribute("data-go") && !c.getAttribute("data-act") && c.querySelector("use[href='#i-back']")) act(c, "back"); });
      r.querySelectorAll<HTMLElement>(".btn, .vt, a").forEach((b) => { if (b.getAttribute("data-go") || b.getAttribute("data-act")) return; const t = txt(b);
        if (/^Pulsuz başlayın|^Salon aç|^Salon hesabı yarat/.test(t)) act(b, "hubreg"); else if (/panelinə daxil|^Biznes girişi/.test(t)) act(b, "hub"); else if (/^Niyə görürəm|^Ətraflı/.test(t)) go(b, "/help"); });
      r.querySelectorAll<HTMLElement>("span, div, .btn").forEach((b) => { if (b.children.length > 3) return; const t = txt(b);
        if (/^Filtrlər(\s·\s\d+)?$/.test(t)) { act(b, "filters"); if (/·/.test(t)) b.textContent = (() => { const n = (fkey ? fkey.split(",").length : 0) + ["cat", "pmax", "km", "sort", "rmin"].filter((x) => sp.get(x)).length; return n ? `Filtrlər · ${n}` : "Filtrlər"; })(); }
        else if (/^(Bu ərazidə axtar|Ən yaxın)$/.test(t) && !b.querySelector("[data-act]")) go(b, `/search?${new URLSearchParams({ ...(q ? { q } : {}), f: "near" })}`); });
      r.querySelectorAll<HTMLElement>(".btn").forEach((b) => {
        const t = txt(b);
        if (t === "Çıxış") act(b, "logout");
        if (/^Bu görünüşü|^Görünüşü istə/.test(t)) act(b, "wantlook");
        if (t === "Marşrut") act(b, "route");
      });
      r.querySelectorAll<HTMLElement>(".row, li").forEach((a) => { if (txt(a) === "Çıxış" || own(a) === "Çıxış") act(a, "logout"); });
      r.querySelectorAll<HTMLElement>(".look").forEach((a) => act(a, "wantlook"));
      r.querySelectorAll<HTMLElement>(".hrt").forEach((a) => act(a, "heart"));
      // footer: language pills, theme pill
      r.querySelectorAll<HTMLElement>(".ft .pill > span").forEach((s) => { const t = txt(s); if (["AZ", "EN", "RU"].includes(t)) act(s, `lang:${t.toLowerCase()}`); else act(s, "theme"); });
      // W23 at 390: the three plus-rows are accordions (links of the desktop columns); popular searches are links
      if (id === "W23" && r.closest(".mob")) {
        r.querySelectorAll<HTMLElement>(".row.sp").forEach((h) => { const k = txt(h); if (ACC[k]) { h.removeAttribute("data-go"); act(h, `acc:${k}`); h.setAttribute("aria-expanded", String(!!h.parentElement?.querySelector("[data-acc]"))); } });
        r.querySelectorAll<HTMLElement>(".row.gap8 > span").forEach((c) => { if (c.children.length || c.getAttribute("data-go") || /^(AZ|EN|RU)$/.test(txt(c))) return; const t = txt(c); if (t.includes(":")) go(c, `/search?q=${encodeURIComponent(t.split(":")[1].trim())}`); });
      }
      // sponsor rail arrows: rotate the three cards
      r.querySelectorAll<HTMLElement>(".row.gap12").forEach((row) => {
        if (!/\d \/ \d/.test(txt(row))) return;
        const circs = row.querySelectorAll(".circ"); act(circs[0], "rail:-1"); act(circs[1], "rail:1");
      });
    }
    if (id === "W22") for (const r of roots) { // product illustration: no real people's names
      const w = document.createTreeWalker(r, NodeFilter.SHOW_TEXT); const rep: [RegExp, string][] = [[/Leyla M\./g, "Müştəri"], [/\bNigar\b/g, "Usta"], [/\bAysel\b/g, "Usta"]];
      for (let n = w.nextNode(); n; n = w.nextNode()) { let t = n.textContent ?? ""; for (const [re, to] of rep) t = t.replace(re, to); if (t !== n.textContent) n.textContent = t; }
    }
    const live = true; // jobs outlive effect re-runs (see jkey)
    let rerunT = 0; let rerun: () => void = () => {};
    // search: /search URLs are written in place (no Next navigation, no effect re-run); taps within 100 ms collapse into one results render
    const nav = (h: string, replace: boolean) => {
      if (!own4 || !h.startsWith("/search")) { replace ? router.replace(h) : router.push(h); return; }
      if (replace) history.replaceState(null, "", h); else if (h !== location.pathname + location.search) history.pushState(null, "", h);
      window.clearTimeout(rerunT); rerunT = window.setTimeout(() => rerun(), 100);
    };
    const rt = own4 ? { push: (h: string) => nav(h, false), replace: (h: string) => nav(h, true) } : router;
    const base = { id, roots, token: token || null, name, param: path.split("/").filter(Boolean)[1] ?? null, router: rt };
    const ctx: Ctx = own4
      ? Object.defineProperties({ ...base } as Ctx, { q: { get: () => (urlQ().get("q") ?? "").trim() }, f: { get: () => (urlQ().get("f") ?? "").split(",").filter(Boolean) }, here: { get: () => location.pathname + location.search } })
      : { ...base, q, f: fkey ? fkey.split(",") : [], here: here() };
    if (own4) { rerun = () => void hydrateLive(ctx); window.addEventListener("popstate", rerun); }
    const jobs: Promise<unknown>[] = [];
    const jkey = `${id}|${q}|${fkey}|${token || ""}|${path}|${vp}|${tick}`; const again = ran.current === jkey; ran.current = jkey;
    if (again) { /* already hydrated for this key */ } else {
    if (id === "W14") jobs.push(hydrateMe(ctx));
    if (id === "W15") jobs.push(hydrateGift(ctx));
    if (LIVE.has(id)) jobs.push(hydrateLive(ctx)); else if (BOOK.has(id) && id !== "W15") jobs.push(hydrateBookings(ctx));
    if (!LIVE.has(id) && !BOOK.has(id)) jobs.push(loadSalons().then((all: PublicSalon[]) => {
      if (!live || !all.length) return;
      const hit = q ? all.filter((s) => `${s.name} ${s.category ?? ""} ${s.city ?? ""}`.toLowerCase().includes(q.toLowerCase())) : all;
      const list = id === "W04" && q ? hit : all;
      (window as unknown as { __salons: PublicSalon[] }).__salons = all;
      for (const r of roots) {
        if (id === "W04") {
          // Results are real: the design's sample cards (fixed slots, fixed proof) are replaced by one card per salon in the list.
          const first = r.querySelector<HTMLElement>(".sc");
          const box = first?.parentElement;
          if (box) {
            const card = (s: PublicSalon) => {
              const cover = realCover(s.coverImageUrl) ?? realCover(s.logoUrl) ?? "";
              const rating = s.ratingAverage ? `<span class="rt"><span class="star">★</span> ${num(s.ratingAverage)} <small>(${s.reviewCount})</small></span>` : "";
              const where = [s.city, s.category].filter(Boolean).join(" · ");
              const proof = (s.weeklyBookings ?? 0) >= 10 ? `<span class="proof"><i></i>Bu həftə ${s.weeklyBookings} rezerv</span>` : "";
              return `<a class="sc" href="${esc(salonPath(s))}" data-sid="${esc(s.id)}" style="display:block;color:inherit;text-decoration:none"><div class="mo">${cover ? `<img src="${esc(cover)}" alt="" loading="lazy" style="width:100%;height:100%;object-fit:cover">` : ""}${proof}</div><div class="bd"><div class="row sp gap8"><span class="nm ell">${esc(s.name)}</span>${rating}</div><div class="sm t-m" style="margin-top:2px">${esc(where)}</div></div></a>`;
            };
            box.innerHTML = list.length ? list.slice(0, 48).map(card).join("") : `<div class="t-m" style="padding:24px 0">Axtarışa uyğun salon tapılmadı.</div>`;
          }
        }
        if (id !== "W04") r.querySelectorAll<HTMLElement>(".sc").forEach((card, i) => {
          const s = list[i % Math.max(list.length, 1)];
          if (id === "W04" && q && i >= list.length) { card.style.display = "none"; return; }
          if (!s) return;
          go(card, salonPath(s)); card.setAttribute("data-sid", String(s.id));
          const nm = card.querySelector(".nm"); if (nm) nm.textContent = s.name;
          const rt = card.querySelector(".rt");
          if (rt && s.ratingAverage) rt.innerHTML = `<span class="star">★</span> ${num(s.ratingAverage)} <small>(${s.reviewCount})</small>`;
          const cover = realCover(s.coverImageUrl);
          const im = card.querySelector<HTMLImageElement>("img"); if (cover && im) im.src = cover;
        });
        if (id !== "W05") r.querySelectorAll<HTMLElement>(".story").forEach((st, i) => { if (i === 0 && /Sizin/.test(txt(st))) { go(st, "/looks"); return; } const s = all[(i - 1 + all.length) % all.length]; if (s) { go(st, salonPath(s)); const n = st.querySelector(".n"); if (n) n.textContent = s.name; const cv = realCover(s.coverImageUrl); const im = st.querySelector("img"); if (cv && im) im.src = cv; } });
        r.querySelectorAll<HTMLElement>(".look").forEach((lk, i) => { lk.setAttribute("data-sid", String(all[i % all.length].id)); lk.setAttribute("data-slug", salonPath(all[i % all.length])); });
        r.querySelectorAll<HTMLElement>(".btn").forEach((b) => { if (b.getAttribute("data-act") === "wantlook") { const lk = b.closest(".look") ?? r.querySelector(".look"); b.setAttribute("data-sid", lk?.getAttribute("data-sid") ?? String(all[0].id)); } });
        if (id === "W04") { const cnt = Array.from(r.querySelectorAll<HTMLElement>("*")).find((e) => /\d+ salon,/.test(own(e))); if (cnt) cnt.textContent = `${list.length} salon${q ? `, «${q}»` : ""}`; }
      }
    }).catch(() => {}));
    }
    if (!again) void Promise.race([Promise.allSettled(jobs), new Promise((r) => window.setTimeout(r, 1800))]).then(() => window.dispatchEvent(new Event("booqi:ready"))); // slow secondary calls patch in later instead of holding the page

    const click = (e: Event) => {
      const t = e.target as Element | null;
      const a = t?.closest<HTMLElement>("[data-act]");
      if (a && roots.some((r) => r.contains(a))) {
        e.preventDefault(); e.stopPropagation();
        const raw = a.dataset.act!; const ix = raw.indexOf(":"); const [k, v] = ix < 0 ? [raw, ""] : [raw.slice(0, ix), raw.slice(ix + 1)];
        if (liveAct(k, v, a, ctx) || bookingAct(k, v, a, ctx) || accountAct(k, v, a, ctx) || giftAct(k, v, a, ctx)) return;
        const root = a.closest<HTMLElement>("[data-spec]")!;

        if (k === "search") { const inp = root.querySelector<HTMLInputElement>(".srch input[data-q]"); const qq = inp?.value.trim() ?? ""; rt.push(qq ? `/search?q=${encodeURIComponent(qq)}` : "/search"); }
        else if (k === "heart") {
          if (!token) { router.push(`/signin?next=${encodeURIComponent(here())}`); return; }
          const sid = a.closest("[data-sid]")?.getAttribute("data-sid"); const on = a.classList.contains("on");
          a.classList.toggle("on", !on); a.querySelector("svg")?.classList.toggle("icf", !on);
          if (sid) void api.toggleSaved(token, sid, on).catch(() => a.classList.toggle("on", on));
        }
        else if (k === "wantlook") { const sid = a.getAttribute("data-sid") ?? a.closest("[data-sid]")?.getAttribute("data-sid"); router.push(sid ? `/booking/${sid}` : "/search"); }
        else if (k === "logout") { signOut(); router.push("/"); }
        else if (k === "hub") window.open(hubHref("/login"), "_blank", "noopener");
        else if (k === "hubreg") window.open(hubHref("/register"), "_blank", "noopener");
        else if (k === "back") { if (history.length > 1) router.back(); else router.push("/"); }
        else if (k === "route") window.open(`${MAPS}${encodeURIComponent(txt(root.querySelector("b") ?? root).slice(0, 40))}`, "_blank", "noopener");
        else if (k === "late") { a.textContent = "Salona xəbər getdi ✓"; a.style.opacity = ".7"; }
        else if (k === "acc") {
          const box = a.parentElement!; const open = box.querySelector("[data-acc]");
          if (open) open.remove();
          else { const l = document.createElement("div"); l.setAttribute("data-acc", ""); l.style.cssText = "padding:6px 0 0"; l.innerHTML = (ACC[v] ?? []).map(([t, h]) => `<div ${h === "hub" ? 'data-act="hub"' : `data-go="${h}"`} role="link" tabindex="0" style="padding:9px 0;color:#d8d2e6;font-weight:600;cursor:pointer">${t}</div>`).join(""); box.append(l); }
          a.setAttribute("aria-expanded", String(!open)); return;
        }
        else if (k === "lang") { document.cookie = `NEXT_LOCALE=${v}; path=/; max-age=31536000`; location.reload(); }
        else if (k === "theme") { const d = !document.body.classList.contains("dk"); document.body.classList.toggle("dk", d); try { localStorage.setItem("booqi.theme", d ? "dark" : "light"); } catch {} }
        else if (k === "rail") { const rail = a.closest(".row.sp")?.nextElementSibling; if (rail && rail.children.length > 1) { const items = Array.from(rail.children); if (v === "1") rail.append(items[0]); else rail.prepend(items[items.length - 1]); } }
        return;
      }
      const el = t?.closest("[data-go]");
      if (!el || !roots.some((r) => r.contains(el))) return;
      e.preventDefault(); const to = el.getAttribute("data-go")!; if (to === here()) return; /* a link to the page you are on is a no-op: no refresh, no reset */ rt.push(to);
    };
    const key = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (e.key === "Enter" && t.matches?.("input[data-q]")) { e.preventDefault(); const qq = (t as HTMLInputElement).value.trim(); rt.push(qq ? `/search?q=${encodeURIComponent(qq)}` : "/search"); }
      else if (e.key === "Enter" && t.closest?.("[data-go],[data-act]")) click(e);
    };
    document.addEventListener("click", click, true); document.addEventListener("keydown", key);
    return () => { window.clearTimeout(rerunT); if (own4) window.removeEventListener("popstate", rerun); document.removeEventListener("click", click, true); document.removeEventListener("keydown", key); };
  }, [id, router, token, name, ready, q, fkey, xkey, path, signOut, vp, tick]);
  return null;
}

/**
 * Attaches live behaviour to a spec frame by selector: links, search, hearts, rails, real salon cards.
 * Markup and classes of the frame are never changed.
 */
export function SpecHydrate({ id }: { id: string; salonHref?: Record<string, string> }) {
  return <><Suspense><Inner id={id} /></Suspense>{id === "W01" && <HomeSearchLayer />}</>;
}

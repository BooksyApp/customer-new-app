/**
 * W15 gift card: the frame's salon row, design tiles, amount chips, recipient fields and total are live.
 * Same API as the salon's online sales: GET /public/salons/{id}/online-sales, POST /customer/salons/{id}/gift-cards/checkout (Stripe).
 */
import { api, assetUrl, type OnlineSales, type PublicSalon } from "@/lib/api";
import { realCover } from "@/lib/format";
import { brandFallback } from "@/lib/brandFallback";
import { cur, fmt, hide, own, txt } from "./dom";
import { esc } from "./h";
import { loadSalons, type Ctx } from "./live";
import { giftBuyOn, PAY_OFF, PAY_OFF_NOTE } from "@/lib/payments";

type S = { salons: { s: PublicSalon; o: OnlineSales }[]; sel: number; amount: number; design: number; name: string; email: string; msg: string; err: string; busy: boolean; pay: boolean };
const st: S = { salons: [], sel: 0, amount: 0, design: 0, name: "", email: "", msg: "", err: "", busy: false, pay: false };
const pic = (s: PublicSalon) => [realCover(s.coverImageUrl), ...(s.photos ?? []).map((p) => realCover(assetUrl(p)))].filter(Boolean) as string[];
const NAMES = ["Salon", "Baxım", "Görünüş"];

function inputIn(b: HTMLElement, k: keyof S, ph: string, type = "text") {
  let i = b.querySelector("input");
  if (!i) { b.classList.remove("ph"); b.innerHTML = `<input data-gk="${k}" type="${type}" placeholder="${esc(ph)}" style="width:100%;background:transparent;font:inherit;color:inherit;border:0;outline:0">`; i = b.querySelector("input")!; }
  if (document.activeElement !== i) i.value = String(st[k] ?? "");
}

function render(ctx: Ctx) {
  const cur0 = st.salons[st.sel];
  const done = new URLSearchParams(location.search).has("done");
  for (const r of ctx.roots) {
    const main = r.querySelector<HTMLElement>(".g12, .mb");
    if (done && main) { if (!main.querySelector("[data-done]")) { main.innerHTML = `<div data-done class="card" style="padding:40px 24px;text-align:center;grid-column:1/-1;margin:24px 0"><div class="h2">Ödəniş qəbul edildi</div><div class="t-m" style="margin:8px 0 18px">Hədiyyə kartı alıcıya e-poçtla göndərilir. Kartlarınız Mən bölməsində görünür.</div><a class="btn btn-v" href="/me">Kartlarıma bax</a></div>`; } continue; }
    if (!cur0) { if (main && !main.querySelector("[data-none]")) main.innerHTML = `<div data-none class="card" style="padding:40px 24px;text-align:center;grid-column:1/-1;margin:24px 0"><div class="h2">Hazırda hədiyyə kartı satan salon yoxdur</div><div class="t-m" style="margin:8px 0 18px">Salonlar hədiyyə kartını aktivləşdirdikcə burada görünəcək.</div><a class="btn btn-v" href="/search">Salon tap</a></div>`; continue; }
    const { s, o } = cur0; const c = o.currency ? cur(o.currency) : "₼"; const imgs = pic(s); const cover = imgs[st.design] ?? imgs[0] ?? brandFallback(s.name);
    const tot = `${fmt(st.amount)} ${c}`;
    // salon row: name becomes a picker
    const salonB = Array.from(r.querySelectorAll<HTMLElement>("b")).find((b) => /^(Mirvari Beauty Lounge)$/.test(own(b)) && b.nextElementSibling && /alnız bu salon/i.test(txt(b.nextElementSibling)) || b.querySelector("select"));
    if (salonB && !salonB.querySelector("select")) salonB.innerHTML = `<select data-gk="sel" aria-label="Salon" style="width:100%;background:transparent;font:inherit;color:inherit;border:0;outline:0;cursor:pointer">${st.salons.map((x, i) => `<option value="${i}">${esc(x.s.name)}</option>`).join("")}</select>`;
    const sel = salonB?.querySelector("select"); if (sel) sel.value = String(st.sel);
    const lead = salonB?.closest(".card")?.querySelector<HTMLImageElement>("img"); if (lead) lead.src = imgs[0] ?? brandFallback(s.name);
    const crumb = r.querySelector<HTMLElement>(".sm.t-m.b7 span"); const cb = crumb?.parentElement; if (cb && /\//.test(txt(cb))) cb.firstChild!.textContent = `${s.name} / `;
    // preview card
    r.querySelectorAll<HTMLElement>("b").forEach((b) => {
      const t = own(b);
      if (/^\d+ ₼$/.test(t) || /^(\d|,)+ .$/.test(t) && b.closest("[style*='radial-gradient']")) b.textContent = tot;
      if (t === "Mirvari Beauty Lounge" && b.closest("[style*='radial-gradient']")) b.textContent = s.name;
    });
    r.querySelectorAll<HTMLElement>("[style*='radial-gradient'] .xs").forEach((x) => { if (/Günelə|Leyladan/.test(txt(x))) x.textContent = st.name ? `${st.name} üçün` : "Hədiyyə kartı"; });
    r.querySelectorAll<HTMLImageElement>("[style*='radial-gradient'] img").forEach((im) => { im.src = cover; });
    // design tiles (desktop): real photos, selectable
    const tiles = Array.from(r.querySelectorAll<HTMLElement>(".sm.b7")).filter((x) => NAMES.includes(own(x)));
    tiles.forEach((lab, i) => { const box = lab.previousElementSibling as HTMLElement | null; if (!box) return; const im = box.querySelector("img"); const src = imgs[i]; if (!src) { hide(lab.parentElement); return; } hide(lab.parentElement, false); if (im) im.src = src; box.style.boxShadow = i === st.design ? "0 0 0 3px var(--violet)" : ""; lab.parentElement!.setAttribute("data-act", `gdesign:${i}`); lab.parentElement!.setAttribute("role", "button"); lab.parentElement!.setAttribute("tabindex", "0"); lab.parentElement!.style.cursor = "pointer"; });
    // amounts
    const chips = r.querySelector<HTMLElement>(".chips");
    const pre = o.giftCards.presets?.length ? o.giftCards.presets : [20, 50, 100];
    if (chips) { chips.innerHTML = pre.map((p) => `<span class="chip ${p === st.amount ? "on" : ""}" role="button" tabindex="0" data-act="gamt:${p}">${fmt(p)} ${c}</span>`).join("") + `<span class="chip ${pre.includes(st.amount) ? "" : "on"}" role="button" tabindex="0" data-act="gamt:custom">${pre.includes(st.amount) ? "Başqa məbləğ" : `<input data-gk="amount" type="number" min="${o.giftCards.min ?? 1}" max="${o.giftCards.max ?? 1000}" value="${st.amount}" aria-label="Məbləğ" style="width:64px;background:transparent;font:inherit;color:inherit;border:0;outline:0"> ${c}`}</span>`; }
    // recipient fields
    const flds = Array.from(r.querySelectorAll<HTMLElement>("label.fld"));
    const email = flds.find((l) => /e-poçt/i.test(txt(l.querySelector("small") ?? l)));
    if (email && !r.querySelector("[data-gk=name]")) {
      if (r.classList.contains("mob") || !flds.some((l) => /adı/.test(txt(l.querySelector("small") ?? l)))) { const extra = email.cloneNode(true) as HTMLElement; extra.querySelector("small")!.textContent = "Alıcının adı"; email.before(extra); extra.style.marginTop = "12px"; const m = email.cloneNode(true) as HTMLElement; m.querySelector("small")!.textContent = "Mesaj (istəyə görə)"; email.after(m); m.style.marginTop = "12px"; }
    }
    Array.from(r.querySelectorAll<HTMLElement>("label.fld")).forEach((l) => { const k = txt(l.querySelector("small") ?? l); const b = l.querySelector<HTMLElement>("b"); if (!b) return; l.classList.remove("on");
      if (/Alıcının adı/.test(k)) inputIn(b, "name", "Alıcının adı"); else if (/e-poçt/i.test(k)) inputIn(b, "email", "ad@mail.az", "email"); else if (/Mesaj/.test(k)) inputIn(b, "msg", "Ad günün mübarək!"); });
    // totals + CTA
    r.querySelectorAll<HTMLElement>(".card .row.sp > b").forEach((b) => { if (/₼/.test(txt(b)) && b.previousElementSibling === null && !b.closest("[style*='radial']")) b.textContent = tot; });
    r.querySelectorAll<HTMLElement>(".card .row.sp").forEach((row) => { if (/^Cəmi/.test(txt(row))) { const t = row.querySelectorAll("b")[1]; if (t) t.textContent = tot; } });
    if (!st.pay) {
      // online payments off: say so up front and turn the CTA into a disabled notice (no checkout that fails)
      if (main && !main.querySelector("[data-payoff]")) main.insertAdjacentHTML("afterbegin", `<div data-payoff role="status" class="card" style="grid-column:1/-1;padding:14px 18px;margin:0 0 16px;background:var(--vsoft);color:var(--vtext);font-weight:700">${esc(PAY_OFF)}. ${esc(PAY_OFF_NOTE)}</div>`);
      r.querySelectorAll<HTMLElement>(".payn span").forEach((p) => { p.textContent = PAY_OFF_NOTE; });
      r.querySelectorAll<HTMLElement>(".btn.btn-v.w").forEach((b) => { if (/Sifarişi salona göndər|Ödənişə keç|Hələ aktiv deyil/.test(txt(b))) { b.textContent = PAY_OFF; b.removeAttribute("data-act"); b.setAttribute("aria-disabled", "true"); b.removeAttribute("tabindex"); b.style.cssText += ";opacity:.55;cursor:not-allowed;box-shadow:none;pointer-events:none"; } });
      continue;
    }
    r.querySelectorAll<HTMLElement>(".payn span").forEach((p) => { p.textContent = "Kart təhlükəsiz ödəniş səhifəsində ödənilir. Ödənişdən sonra alıcıya e-poçtla gedir və yalnız bu salonda keçərlidir."; });
    r.querySelectorAll<HTMLElement>(".be").forEach((e) => hide(e));
    r.querySelectorAll<HTMLElement>(".btn.btn-v.w").forEach((b) => { if (/Sifarişi salona göndər/.test(txt(b))) { b.textContent = st.busy ? "Gözləyin…" : r.closest(".mob") || r.classList.contains("mob") || b.closest(".mw") ? `Ödənişə keç · ${tot}` : "Ödənişə keç"; b.setAttribute("data-act", "gpay"); b.setAttribute("role", "button"); b.setAttribute("tabindex", "0"); b.style.cursor = "pointer"; } });
    r.querySelectorAll("[data-gerr]").forEach((e) => e.remove());
    if (st.err) r.querySelector<HTMLElement>("[data-act=gpay]")?.insertAdjacentHTML("beforebegin", `<div data-gerr class="sm" role="alert" style="color:#e83e63;font-weight:700;margin-bottom:10px">${esc(st.err)}</div>`);
  }
}

export async function hydrateGift(ctx: Ctx) {
  st.pay = await giftBuyOn();
  if (!st.pay) { ctx.router.replace("/"); return; } // gift cards are bought online only: with payments (or gift_cards) off the page is not offered
  const want = new URLSearchParams(location.search).get("salon");
  const all = await loadSalons().catch(() => [] as PublicSalon[]);
  const pool = all.filter((s) => !/^QA |TEST/i.test(s.name)).slice(0, 16);
  const res = await Promise.all(pool.map((s) => api.salonOnlineSales(s.id).then((o) => ({ s, o })).catch(() => null)));
  st.salons = res.filter((x): x is { s: PublicSalon; o: OnlineSales } => !!x && x.o.giftCards.enabled);
  if (!st.salons.length) st.salons = res.filter((x): x is { s: PublicSalon; o: OnlineSales } => !!x).map((x) => ({ s: x.s, o: { ...x.o, giftCards: { enabled: false, presets: [20, 50, 100], min: 5, max: 500 } } })); // online payments off: the form still reaches checkout, which answers with the pay-at-salon state
  const wi = want ? st.salons.findIndex((x) => String(x.s.id) === want || x.s.slug === want) : -1;
  st.sel = Math.max(wi, 0);
  const pickAmt = () => { const o = st.salons[st.sel]?.o; if (o) st.amount = o.giftCards.presets?.[1] ?? o.giftCards.presets?.[0] ?? o.giftCards.min ?? 50; };
  pickAmt(); render(ctx);
  const root = document.body;
  const onIn = (e: Event) => { const t = e.target as HTMLInputElement | HTMLSelectElement; const k = (t as HTMLElement).dataset?.gk as keyof S | undefined; if (!k) return;
    if (k === "sel") { st.sel = Number(t.value); st.design = 0; pickAmt(); render(ctx); } else if (k === "amount") { st.amount = Number(t.value) || 0; (document.querySelectorAll("[data-spec=W15] [style*=radial] b") as NodeListOf<HTMLElement>).forEach((b) => { if (/\d/.test(b.textContent ?? "") && b.closest(".row.sp")?.querySelector(".xs.b7")) b.textContent = `${fmt(st.amount)} ₼`; }); }
    else (st as unknown as Record<string, string>)[k] = t.value; if (k === "name" || k === "email" || k === "msg") render(ctx); };
  root.addEventListener("input", onIn); root.addEventListener("change", onIn);
  (window as unknown as { __gift?: () => void }).__gift = () => { root.removeEventListener("input", onIn); root.removeEventListener("change", onIn); };
}

export function giftAct(k: string, v: string, _a: HTMLElement, ctx: Ctx): boolean {
  if (k === "gdesign") { st.design = Number(v); render(ctx); return true; }
  if (k === "gamt") { const o = st.salons[st.sel]?.o; st.amount = v === "custom" ? (o?.giftCards.max ? Math.min(100, o.giftCards.max) : 100) : Number(v); render(ctx); return true; }
  if (k !== "gpay") return false;
  if (!st.pay) return true;
  const cur0 = st.salons[st.sel]; if (!cur0 || st.busy) return true;
  if (!ctx.token) { ctx.router.push(`/signin?next=${encodeURIComponent("/gift?salon=" + cur0.s.id)}`); return true; }
  const g = cur0.o.giftCards;
  const bad = !st.name.trim() ? "Alıcının adını yazın." : !/^\S+@\S+\.\S+$/.test(st.email.trim()) ? "Alıcının e-poçtunu düzgün yazın." : !st.amount || (g.min && st.amount < g.min) || (g.max && st.amount > g.max) ? `Məbləğ ${g.min ?? 1} ilə ${g.max ?? 1000} arasında olmalıdır.` : "";
  if (bad) { st.err = bad; render(ctx); return true; }
  st.busy = true; st.err = ""; render(ctx);
  const o = location.origin;
  api.giftCardCheckout(ctx.token, cur0.s.id, { amount: st.amount, recipientName: st.name.trim(), recipientEmail: st.email.trim(), message: st.msg.trim() || undefined, locale: "az", successUrl: `${o}/gift?done=1`, cancelUrl: `${o}/gift?salon=${cur0.s.id}` })
    .then((r) => { window.location.href = r.checkoutUrl; })
    .catch(() => { st.busy = false; st.err = "Onlayn ödəniş hazırda aktiv deyil. Hədiyyə kartını salonda ala bilərsiniz: salona yazın və ya gəlin."; render(ctx); });
  return true;
}

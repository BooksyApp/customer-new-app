/**
 * Mən pages W30-W37 (profile, settings, payments, gift cards, loyalty, invite, messages, support).
 * The frames' markup is untouched: sample text is replaced by the account's own data (or an honest empty state) inside
 * [data-slot] blocks and [data-f] fields; buttons carry data-w and are wired here.
 */
import { api, ApiError, assetUrl, type CustomerBooking } from "@/lib/api";
import { accountApi, type Payment } from "@/lib/api-account";
import { messagingApi, MESSAGE_MAX, type MessagingThread } from "@/lib/api-messaging";
import { CUSTOMER_CATEGORIES, supportApi, type TicketCategory, type TicketStatus } from "@/lib/api-support";
import { apiBase } from "@/lib/api";
import { brandFallback } from "@/lib/brandFallback";
import { realCover } from "@/lib/format";
import { NAME_KEY, announce } from "@/lib/sessionStore";
import { act, cur, fmt, go, hide, txt } from "./dom";
import { esc, ic } from "./h";
import { giftTile } from "./account";
import { apiFetch } from "../apiFetch";
import { onlinePaymentsOn, PAY_OFF } from "@/lib/payments";
import { flagOn, soonCardHtml } from "@/lib/features";

export type MeCtx = { id: string; tok: string; name: string; router: { push: (h: string) => void; replace: (h: string) => void }; signOut: () => void };

const LOCS = [["az", "Azərbaycan"], ["en", "English"], ["ru", "Русский"]] as const;
const store = (k: string, v?: string | null) => { try { if (v === undefined) return localStorage.getItem(k); if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch { /* ignore */ } return null; };
const errText = (x: unknown, d: string) => (x instanceof ApiError && x.message ? x.message : d);
const $$ = <T extends HTMLElement = HTMLElement>(r: ParentNode, s: string) => Array.from(r.querySelectorAll<T>(s));
const el = (html: string) => { const t = document.createElement("template"); t.innerHTML = html.trim(); return t.content.firstElementChild as HTMLElement; };
const LINE = `<div class="hr"></div>`;
const AZM = ["yanvar", "fevral", "mart", "aprel", "may", "iyun", "iyul", "avqust", "sentyabr", "oktyabr", "noyabr", "dekabr"];
const dShort = (iso: string) => { const d = new Date(iso); return Number.isNaN(d.getTime()) ? "" : `${d.getDate()} ${AZM[d.getMonth()]}`; };
const hm = (iso: string) => { const d = new Date(iso); return Number.isNaN(d.getTime()) ? "" : `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`; };
const when = (iso: string | null) => { if (!iso) return ""; const d = new Date(iso); if (Number.isNaN(d.getTime())) return ""; return d.toDateString() === new Date().toDateString() ? hm(iso) : dShort(iso); };
const initial = (n: string, size: number) => `<span style="width:${size}px;height:${size}px;border-radius:50%;background:var(--vsoft);color:var(--vtext);display:flex;align-items:center;justify-content:center;font-weight:800;font-size:${Math.round(size * 0.4)}px">${esc((n.trim()[0] ?? "B").toUpperCase())}</span>`;
const empty = (icon: string, t: string, s: string, btn = "") => `<div style="text-align:center;padding:30px 16px"><span class="circ" style="margin:0 auto 12px;width:52px;height:52px;background:var(--vsoft);color:var(--vtext)">${ic(icon)}</span><b style="font-size:17px">${esc(t)}</b><div class="sm t-m" style="margin:6px auto 0;max-width:340px;line-height:1.5">${esc(s)}</div>${btn}</div>`;
const note = (host: Element, t: string, bad = false) => { let m = host.parentElement?.querySelector<HTMLElement>(":scope > [data-note]"); if (!m) { m = document.createElement("div"); m.setAttribute("data-note", ""); m.setAttribute("role", "status"); m.className = "sm"; m.style.cssText = "margin:10px 0 0;font-weight:700"; host.after(m); } m.style.color = bad ? "#e83e63" : "var(--ok,#1a8f5a)"; m.textContent = t; };
const busy = (b: HTMLElement, on: boolean) => { b.style.opacity = on ? ".6" : ""; b.style.pointerEvents = on ? "none" : ""; };
const click = (e: Element | null | undefined, fn: (ev: Event) => void) => { if (!e) return; e.setAttribute("tabindex", "0"); e.setAttribute("role", "button"); (e as HTMLElement).style.cursor = "pointer"; e.addEventListener("click", fn); e.addEventListener("keydown", (k) => { if ((k as KeyboardEvent).key === "Enter" || (k as KeyboardEvent).key === " ") { k.preventDefault(); fn(k); } }); };

/** Turns the frame's `.fld` sample into a real input (or textarea) and returns a getter. */
function mountF(r: ParentNode, values: Record<string, string> = {}, opts: { dis?: string[]; pw?: string[]; max?: Record<string, number> } = {}) {
  const get = (k: string) => (r.querySelector<HTMLInputElement>(`[data-f="${k}"] [data-i]`)?.value ?? "").trim();
  for (const l of $$(r, "[data-f]")) {
    const k = l.dataset.f!; const b = l.querySelector<HTMLElement>("b"); if (!b || l.querySelector("[data-i]")) continue;
    const ph = b.classList.contains("ph") ? txt(b) : "";
    const multi = k === "message";
    const common = `data-i style="width:100%;background:transparent;font:inherit;color:inherit;border:0;outline:0;${multi ? "resize:vertical;min-height:64px" : ""}" placeholder="${esc(ph)}" autocomplete="off" aria-label="${esc(txt(l.querySelector("small") ?? l))}"`;
    const max = opts.max?.[k];
    b.classList.remove("ph");
    b.innerHTML = multi ? `<textarea ${common} maxlength="${max ?? 2000}">${esc(values[k] ?? "")}</textarea>` : `<input ${common} type="${opts.pw?.includes(k) ? "password" : k === "email" ? "email" : k === "phone" ? "tel" : "text"}" value="${esc(values[k] ?? "")}" ${opts.dis?.includes(k) ? "disabled" : ""} ${max ? `maxlength="${max}"` : ""}>`;
    const inp = b.firstElementChild as HTMLInputElement;
    inp.addEventListener("focus", () => l.classList.add("on")); inp.addEventListener("blur", () => l.classList.remove("on"));
    if (opts.dis?.includes(k)) l.style.opacity = ".7";
  }
  return get;
}

function common(ctx: MeCtx, r: HTMLElement) {
  $$(r, '[data-w="back"]').forEach((b) => click(b, () => ctx.router.push(r.closest(".mob") && ctx.id === "W36" && r.querySelector('[data-slot="msgs"]') ? "/me/messages" : "/me")));
  $$(r, '[data-w="name"]').forEach((n) => { n.textContent = ctx.name; });
  // the frame's sample person photo: initial of the real name
  $$(r, ".ring").forEach((rg) => { if (rg.closest(".hd")) return; const im = rg.querySelector("img"); if (!im || r.dataset.spec === "W36") return; const s = parseInt(im.style.width) || 52; im.replaceWith(el(initial(ctx.name, s))); });
  const dest: Record<string, string> = { "Saxlanılanlar": "/me/saved", "Hədiyyə kartlarım": "/me/gift-cards", "Sadiqlik": "/me/loyalty", "Dəvət et": "/me/invite", "Mesajlar": "/me/messages", "Bildirişlər": "/me/notifications", "Şəxsi məlumatlar": "/me/profile", "Ayarlar": "/me/settings", "Ödənişlər": "/me/payments", "Dəstək": "/me/support" };
  $$(r, ".row.gap12").forEach((row) => { if (row.closest("[data-acct-side]")) return; const l = txt(row.children[1] ?? row); const c = row.querySelector<HTMLElement>(":scope > .sm.t-m"); if (!c || !row.parentElement) return;
    if (l === "Çıxış") { act(row, "logout"); return; }
    if (dest[l]) { go(row, dest[l]); c.textContent = ""; } });
}
const ready = (r: HTMLElement) => $$(r, "[data-slot],[data-f],[data-w=name]").forEach((e) => e.setAttribute("data-ready", ""));

// ---------------------------------------------------------------- W30 profile
async function profile(ctx: MeCtx, r: HTMLElement) {
  const me = await accountApi.profile(ctx.tok);
  const split = (me.fullName ?? "").split(" ");
  const get = mountF(r, { firstName: me.firstName ?? split[0] ?? "", lastName: me.lastName ?? (me.firstName ? "" : split.slice(1).join(" ")), phone: me.phone ?? "", email: me.email, curPass: "", newPass: "" }, { dis: ["email"], pw: ["curPass", "newPass"] });
  $$(r, ".be").forEach((b) => b.remove());
  const photoBtn = r.querySelector<HTMLElement>('[data-w="photo"]');
  if (photoBtn) {
    const ring = photoBtn.closest(".card")?.querySelector<HTMLElement>(".ring");
    const rm = el(`<span class="xs t-m" role="button" tabindex="0" style="margin-left:12px;cursor:pointer;text-decoration:underline">Sil</span>`);
    const paint = (url: string | null | undefined) => { if (!ring) return; const u = assetUrl(url ?? null); ring.innerHTML = u ? `<img src="${esc(u)}${u.includes("?") ? "&" : "?"}w=320" alt="" style="width:72px;height:72px;border-radius:50%;object-fit:cover">` : initial(ctx.name, 72); rm.style.display = u ? "" : "none"; };
    photoBtn.after(rm);
    const input = document.createElement("input"); input.type = "file"; input.accept = "image/jpeg,image/png"; input.hidden = true; photoBtn.after(input);
    click(photoBtn, () => input.click());
    input.addEventListener("change", async () => {
      const f = input.files?.[0]; input.value = ""; if (!f) return;
      if (f.size > 5 * 1024 * 1024 || !/^image\/(jpeg|png)$/.test(f.type)) { note(photoBtn, "Şəkil JPEG və ya PNG olmalı, 5 MB-dan çox olmamalıdır.", true); return; }
      busy(photoBtn, true);
      try { const p = await accountApi.setPhoto(ctx.tok, f); paint(p.photoUrl); note(photoBtn, "Şəkil yeniləndi ✓"); } catch { note(photoBtn, "Şəkil yüklənmədi. Yenidən cəhd edin.", true); } finally { busy(photoBtn, false); }
    });
    click(rm, async () => { try { await accountApi.removePhoto(ctx.tok); paint(null); note(photoBtn, "Şəkil silindi."); } catch { note(photoBtn, "Şəkil silinmədi.", true); } });
    paint(me.photoUrl);
  }
  const save = r.querySelector<HTMLElement>('[data-w="save"]')!;
  click(save, async () => {
    if (!get("firstName")) { note(save, "Adı yazın.", true); return; }
    busy(save, true);
    try { const p = await accountApi.updateProfile(ctx.tok, { firstName: get("firstName"), lastName: get("lastName"), phone: get("phone") }); store(NAME_KEY, p.fullName || get("firstName")); announce(); $$(r, '[data-w="name"]').forEach((n) => { n.textContent = p.fullName || get("firstName"); }); note(save, "Yadda saxlanıldı ✓"); }
    catch (x) { note(save, errText(x, "Yadda saxlanmadı. Yenidən cəhd edin."), true); } finally { busy(save, false); }
  });
  const pb = r.querySelector<HTMLElement>('[data-w="passbtn"]')!;
  click(pb, async () => {
    if (!get("curPass") || get("newPass").length < 8) { note(pb, "Cari şifrəni və ən azı 8 simvolluq yeni şifrəni yazın.", true); return; }
    busy(pb, true);
    try { await accountApi.changePassword(ctx.tok, get("curPass"), get("newPass")); r.querySelectorAll<HTMLInputElement>('[data-f="curPass"] [data-i],[data-f="newPass"] [data-i]').forEach((i) => { i.value = ""; }); note(pb, "Şifrə dəyişdirildi ✓"); }
    catch (x) { note(pb, errText(x, "Şifrə dəyişmədi."), true); } finally { busy(pb, false); }
  });
  const ex = r.querySelector<HTMLElement>('[data-w="export"]')!;
  click(ex, async () => { busy(ex, true); try { await accountApi.exportMyData(ctx.tok); } catch { note(ex.parentElement!, "Fayl hazırlanmadı. Yenidən cəhd edin.", true); } finally { busy(ex, false); } });
  const del = r.querySelector<HTMLElement>('[data-w="delete"]')!;
  click(del, () => {
    const host = del.closest(".row")!; if (host.nextElementSibling?.hasAttribute("data-confirm")) return;
    const box = el(`<div data-confirm style="margin-top:14px"><label class="fld" style="display:block"><small>Təsdiq üçün şifrəniz</small><b><input data-pw type="password" autocomplete="current-password" aria-label="Şifrə" style="width:100%;background:transparent;font:inherit;color:inherit;border:0;outline:0"></b></label><div class="row gap8" style="margin-top:10px"><span class="btn btn-ink s" role="button" tabindex="0" data-ok style="background:#b3123a">Hesabı bağla</span><span class="btn btn-ol s" role="button" tabindex="0" data-no>Ləğv et</span></div></div>`);
    host.after(box);
    box.querySelector("[data-no]")!.addEventListener("click", () => box.remove());
    const ok = box.querySelector<HTMLElement>("[data-ok]")!;
    ok.addEventListener("click", async () => {
      const pw = box.querySelector<HTMLInputElement>("[data-pw]")!.value; if (!pw) { note(ok.parentElement!, "Şifrəni yazın.", true); return; }
      busy(ok, true);
      try { await accountApi.deleteAccount(ctx.tok, pw); ctx.signOut(); ctx.router.push("/"); }
      catch (x) { note(ok.parentElement!, errText(x, "Hesab bağlanmadı. Şifrəni yoxlayın."), true); busy(ok, false); }
    });
    box.querySelector<HTMLInputElement>("[data-pw]")!.focus();
  });
}

// ---------------------------------------------------------------- W31 settings
function systemDark() { try { return matchMedia("(prefers-color-scheme: dark)").matches; } catch { return false; } }
async function settings(ctx: MeCtx, r: HTMLElement) {
  const cur0 = document.cookie.match(/NEXT_LOCALE=(\w+)/)?.[1] ?? "az";
  const lang = r.querySelector<HTMLElement>('[data-slot="lang"]')!;
  lang.innerHTML = LOCS.map(([k, n]) => `<span class="chip ${k === cur0 ? "on" : ""}" role="button" tabindex="0" data-lang="${k}">${n}</span>`).join("");
  lang.addEventListener("click", (e) => { const l = (e.target as HTMLElement).closest<HTMLElement>("[data-lang]")?.dataset.lang; if (!l) return;
    document.cookie = `NEXT_LOCALE=${l}; path=/; max-age=31536000`; void accountApi.updateProfile(ctx.tok, { preferredLocale: l }).catch(() => undefined).finally(() => location.reload()); });
  const paint = () => { const t = store("booqi.theme"); const k = t === "dark" || t === "light" ? t : ""; $$(r, '[data-w="theme"]').forEach((tile) => { const on = (tile.dataset.k ?? "") === k; const box = tile.firstElementChild as HTMLElement; box.style.boxShadow = on ? "inset 0 0 0 2px var(--violet)" : "inset 0 0 0 1px var(--line)"; tile.lastElementChild?.classList.toggle("vt", on); tile.setAttribute("aria-pressed", String(on)); }); };
  $$(r, '[data-w="theme"]').forEach((tile) => click(tile, () => { const k = tile.dataset.k ?? ""; store("booqi.theme", k || null); document.body.classList.toggle("dk", k ? k === "dark" : systemDark()); paint(); }));
  paint();
  const tgs = $$(r, '[data-w="tg"]');
  try {
    const c = await api.getConsent(ctx.tok) as unknown as Record<string, boolean>;
    tgs.forEach((t) => { const on = !!c[t.dataset.k!]; t.classList.toggle("off", !on); t.setAttribute("aria-checked", String(on)); t.setAttribute("role", "switch"); t.setAttribute("tabindex", "0"); t.style.cursor = "pointer";
      const flip = () => { const nxt = t.classList.contains("off"); t.classList.toggle("off", !nxt); t.setAttribute("aria-checked", String(nxt)); void api.updateConsent(ctx.tok, { [t.dataset.k!]: nxt } as never).catch(() => { t.classList.toggle("off", nxt); t.setAttribute("aria-checked", String(!nxt)); });
        // the same switch also drives the per-type choice the senders read: salon news by e-mail, reminders by SMS
        void accountApi.updateNotificationPrefs(ctx.tok, t.dataset.k === "allowMarketingEmails" ? { SALON_NEWS: { email: nxt } } : { BOOKING_REMINDER: { sms: nxt }, SALON_NEWS: { sms: nxt } }).catch(() => undefined); };
      t.addEventListener("click", flip); t.addEventListener("keydown", (k) => { if ((k as KeyboardEvent).key === "Enter" || (k as KeyboardEvent).key === " ") { k.preventDefault(); flip(); } }); });
  } catch { tgs.forEach((t) => { const row = t.closest(".card"); if (row) row.innerHTML = `<div class="sm t-m" style="padding:14px 0">Bildiriş ayarları yüklənmədi.</div>`; }); }
}

// ---------------------------------------------------------------- W32 payments
const cardRow = (c: { id: string; brand: string | null; last4: string | null; exp_month: number | null; exp_year: number | null; is_default: boolean }) =>
  `<div class="row gap12" style="padding:14px 0" data-id="${esc(c.id)}"><span class="circ" style="width:46px;height:46px;border-radius:14px;box-shadow:none;background:var(--fill)">${ic("wallet")}</span><div style="flex:1;min-width:0"><b>${esc((c.brand ?? "Kart").replace(/^./, (x) => x.toUpperCase()))} ···· ${esc(c.last4 ?? "")}</b>${c.exp_month && c.exp_year ? `<div class="xs t-m b7">Bitmə tarixi ${String(c.exp_month).padStart(2, "0")}/${String(c.exp_year).slice(-2)}</div>` : ""}</div>${c.is_default ? '<span class="ok" style="height:22px">Əsas</span>' : '<span class="sm vt b7" data-def style="cursor:pointer" role="button" tabindex="0">Əsas et</span>'}<span class="circ" style="width:36px;height:36px;box-shadow:none;cursor:pointer" data-rm role="button" tabindex="0" aria-label="Kartı sil">${ic("x")}</span></div>`;
async function payments(ctx: MeCtx, r: HTMLElement) {
  const sid = new URLSearchParams(location.search).get("card_setup");
  if (sid) { try { await accountApi.finishCardSetup(ctx.tok, sid); } catch { /* shown by the list below */ } history.replaceState(null, "", location.pathname); }
  const cardsBox = r.querySelector<HTMLElement>('[data-slot="cards"]')!, histBox = r.querySelector<HTMLElement>('[data-slot="history"]')!;
  $$(r, ".be").forEach((b) => b.remove());
  const drawCards = async () => {
    const cards = await accountApi.cards(ctx.tok).catch(() => null);
    cardsBox.innerHTML = cards === null ? `<div class="sm t-m" style="padding:16px 0">Kartlar yüklənmədi.</div>` : cards.length ? cards.map(cardRow).join(LINE) : empty("wallet", "Saxlanılmış kart yoxdur", "Kartı yalnız depozit istəyən salonlar üçün saxlamaq lazımdır. İstəsəniz, indi əlavə edin.");
  };
  cardsBox.addEventListener("click", async (e) => {
    const t = e.target as HTMLElement; const row = t.closest<HTMLElement>("[data-id]"); if (!row) return; const id = row.dataset.id!;
    try { if (t.closest("[data-def]")) { await accountApi.makeCardDefault(ctx.tok, id); await drawCards(); } else if (t.closest("[data-rm]")) { if (!confirm("Kart silinsin?")) return; await accountApi.removeCard(ctx.tok, id); await drawCards(); } }
    catch (x) { note(cardsBox, errText(x, "Əməliyyat alınmadı."), true); }
  });
  const add = r.querySelector<HTMLElement>('[data-w="addcard"]')!;
  // online payments off: saving a card (Stripe) is not offered yet
  if (!(await onlinePaymentsOn())) { add.textContent = PAY_OFF; add.setAttribute("aria-disabled", "true"); add.removeAttribute("role"); add.removeAttribute("tabindex"); add.style.cssText += ";opacity:.6;cursor:not-allowed;pointer-events:none"; }
  else click(add, async () => { busy(add, true); try { const u = `${location.origin}/me/payments`; const s = await accountApi.startCardSetup(ctx.tok, `${u}?card_setup={CHECKOUT_SESSION_ID}`, u); location.href = s.url; } catch (x) { note(add, errText(x, "Kart əlavə etmə açılmadı."), true); busy(add, false); } });
  await drawCards();
  const payRow = (p: Payment) => `<div class="row gap12" style="padding:14px 0"><div style="flex:1;min-width:0"><b class="ell" style="display:block">${esc(p.salonName)}</b><div class="xs t-m b7">${dShort(p.paidAt)} · ${esc(p.serviceName ?? "")}</div></div><div style="text-align:right"><b>${fmt(p.amount)} ${cur(p.currency ?? undefined)}</b><div class="xs t-m b7">${{ SALON: "Salonda ödənilib", CARD_DEPOSIT: "Kartla ödənilib", GIFT_CARD: "Hədiyyə kartı ilə", POINTS: "Xallarla" }[p.method] ?? ""}</div><div class="xs vt" role="button" tabindex="0" data-receipt="${esc(p.receiptUrl)}" style="cursor:pointer;margin-top:2px">Qəbz</div></div></div>`;
  let page = 0; const rows: string[] = [];
  const drawHist = async () => {
    const res = await accountApi.payments(ctx.tok, page).catch(() => null);
    if (res === null && page === 0) { histBox.innerHTML = `<div class="sm t-m" style="padding:16px 0">Tarixçə yüklənmədi.</div>`; return; }
    if (res) rows.push(...res.items.map(payRow));
    histBox.innerHTML = rows.length ? rows.join(LINE) + (res?.hasMore ? `<div style="text-align:center;padding:12px 0"><span class="btn btn-ol s" role="button" tabindex="0" data-more>Daha çox</span></div>` : "") : empty("cash", "Hələ ödəniş yoxdur", "Tamamlanmış görüşləriniz burada görünəcək.", `<a class="btn btn-v s" href="/search" style="margin-top:14px">Salon tap</a>`);
  };
  histBox.addEventListener("click", async (e) => {
    const t = e.target as HTMLElement;
    if (t.closest("[data-more]")) { page += 1; await drawHist(); return; }
    const rc = t.closest<HTMLElement>("[data-receipt]"); if (!rc) return;
    const tab = window.open("", "_blank"); busy(rc, true);
    try { await accountApi.openReceipt(ctx.tok, rc.dataset.receipt!, tab); } catch { note(histBox, "Qəbz açılmadı. Yenidən cəhd edin.", true); } finally { busy(rc, false); }
  });
  await drawHist();
}

// ---------------------------------------------------------------- W33 gift cards
async function giftCards(ctx: MeCtx, r: HTMLElement) {
  const get = mountF(r, {}, {});
  const box = r.querySelector<HTMLElement>('[data-slot="gifts"]')!;
  const draw = async () => {
    const w = await api.myWallet(ctx.tok).catch(() => null);
    const g = (w?.giftCards ?? []).filter((x) => (x.balance ?? 0) > 0);
    if (!w) { box.style.display = "block"; box.innerHTML = `<div class="sm t-m">Kartlar yüklənmədi.</div>`; return; }
    box.style.display = g.length ? "" : "block";
    box.innerHTML = g.length ? g.map((c) => `<div>${giftTile(150, c.businessName ?? "Salon", realCover(assetUrl((c as { salonCoverUrl?: string | null }).salonCoverUrl ?? null)), `${fmt(c.balance)} ${cur(c.currency)}`)}<div class="row sp" style="margin-top:8px"><span class="sm t-m b7">Kod · ${esc(c.code)}</span>${c.businessId ? `<a class="sm vt b7" href="/search?q=${encodeURIComponent(c.businessName ?? "")}">Salona bax</a>` : ""}</div></div>`).join("") : `<div class="card">${empty("gift", "Hədiyyə kartınız yoxdur", "Kod daxil edin və ya bir salona hədiyyə kartı alın.")}</div>`;
  };
  const claim = r.querySelector<HTMLElement>('[data-w="claim"]')!;
  click(claim, async () => { const code = get("code"); if (!code) { note(claim.parentElement!, "Kodu yazın.", true); return; } busy(claim, true);
    try { const c = await api.claimGiftCard(ctx.tok, code); note(claim.parentElement!, c.message || "Kart əlavə olundu ✓"); r.querySelectorAll<HTMLInputElement>('[data-f="code"] [data-i]').forEach((i) => { i.value = ""; }); await draw(); }
    catch (x) { note(claim.parentElement!, errText(x, "Kod tapılmadı."), true); } finally { busy(claim, false); } });
  await draw();
}

// ---------------------------------------------------------------- W34 loyalty + points
async function loyalty(ctx: MeCtx, r: HTMLElement) {
  if (!(await flagOn("loyalty_cards").catch(() => true))) { const m = r.querySelector<HTMLElement>("[data-slot=\"cards\"]"); if (m) { m.innerHTML = soonCardHtml("Sadiqlik"); const pb0 = r.querySelector<HTMLElement>("[data-slot=\"points\"]"); if (pb0) pb0.innerHTML = ""; return; } }
  const [cards, w] = await Promise.all([api.myLoyaltyCards(ctx.tok).catch(() => null), api.myWallet(ctx.tok).catch(() => null)]);
  const cb = r.querySelector<HTMLElement>('[data-slot="cards"]')!, pb = r.querySelector<HTMLElement>('[data-slot="points"]')!;
  const dots = (n: number, done: number) => `<div class="row" style="gap:8px;flex-wrap:wrap">${Array.from({ length: n }, (_, i) => i < done ? `<span style="width:30px;height:30px;border-radius:50%;background:var(--vsoft);color:var(--vtext);border:2px solid var(--violet);display:flex;align-items:center;justify-content:center">${ic("check")}</span>` : i === n - 1 ? `<span style="width:30px;height:30px;border-radius:50%;background:var(--vsoft);color:var(--vtext);display:flex;align-items:center;justify-content:center">${ic("gift")}</span>` : `<span style="width:30px;height:30px;border-radius:50%;border:2px dashed var(--line)"></span>`).join("")}</div>`;
  cb.innerHTML = cards === null ? `<div class="sm t-m">Kartlar yüklənmədi.</div>` : cards.length ? cards.map((c) => `<div class="card" style="padding:18px"><div class="row sp"><b>${esc(c.business_name ?? c.name)}</b><span class="sm b7 vt">${c.stamps} / ${c.visits_required}</span></div><div style="margin:12px 0">${dots(Math.min(c.visits_required, 12), c.stamps)}</div><div class="sm t-m">${c.stamps >= c.visits_required ? "Hədiyyə hazırdır." : `Növbəti hədiyyəyə ${c.visits_required - c.stamps} ziyarət qaldı.`}${c.reward_service_name ? ` ${esc(c.reward_service_name)}` : ""}</div></div>`).join("") : `<div class="card">${empty("crown", "Hələ ştamp kartınız yoxdur", "Sadiqlik proqramı olan salona yazılın, ştamplar burada görünəcək.", `<a class="btn btn-v s" href="/search" style="margin-top:14px">Salon tap</a>`)}</div>`;
  const pts = (w?.points ?? []).filter((p) => p.points > 0);
  pb.innerHTML = w === null ? `<div class="sm t-m" style="padding:16px 0">Xallar yüklənmədi.</div>` : pts.length ? pts.map((p) => `<div class="row sp" style="padding:14px 0"><div><b>${esc(p.businessName ?? "Salon")}</b><div class="xs t-m b7">Xal balansı</div></div><div style="text-align:right"><b>${p.points} xal</b>${p.worth ? `<div class="xs t-m b7">${fmt(p.worth)} ${cur(p.currency)} dəyərində</div>` : ""}</div></div>`).join(LINE) : empty("star", "Hələ xalınız yoxdur", "Salonlarda xal proqramı varsa, qazandığınız xal burada görünəcək.");
}

// ---------------------------------------------------------------- W35 invite
async function invite(ctx: MeCtx, r: HTMLElement) {
  if (!(await flagOn("platform_referral").catch(() => true))) { const cc0 = r.querySelector<HTMLElement>("[data-w=\"codecard\"]"); if (cc0) { cc0.innerHTML = soonCardHtml("Dəvət et"); ['[data-w="redeem"]', '[data-w="stats"]', '[data-slot="invites"]'].forEach((q) => { const e = r.querySelector<HTMLElement>(q); if (e) { const cd = e.closest<HTMLElement>(".card"); hide(cd && !cd.contains(cc0) && !cc0.contains(cd) ? cd : e); } }); return; } }
  const get = mountF(r, {}, {});
  const red = r.querySelector<HTMLElement>('[data-w="redeem"]')!;
  click(red, async () => { const c = get("ref"); if (!c) { note(red.parentElement!, "Kodu yazın.", true); return; } busy(red, true);
    try { const x = await api.redeemReferral(ctx.tok, c); note(red.parentElement!, x.message || "Kod tətbiq olundu ✓"); } catch (x) { note(red.parentElement!, errText(x, "Kod qəbul olunmadı."), true); } finally { busy(red, false); } });
  const ref = await api.myReferral(ctx.tok).catch(() => null);
  const cc = r.querySelector<HTMLElement>('[data-w="codecard"]')!, ib = r.querySelector<HTMLElement>('[data-slot="invites"]')!, st = r.querySelector<HTMLElement>('[data-w="stats"]')!;
  if (!ref) { cc.innerHTML = `<div style="padding:6px 0"><b style="font-size:17px">Dəvət proqramı hazırda əlçatan deyil</b><div class="sm" style="opacity:.8;margin-top:6px">Bir az sonra yenidən baxın.</div></div>`; hide(st); hide(ib.previousElementSibling); hide(ib); return; }
  cc.querySelector('[data-w="code"]')!.textContent = ref.code;
  cc.querySelector('[data-w="rule"]')!.textContent = ref.referrerPoints || ref.newUserPoints ? `Dostunuz ilk rezervini edəndə siz ${ref.referrerPoints} xal, dostunuz ${ref.newUserPoints} xal qazanırsınız.` : "Dostunuz ilk rezervini edəndə siz və dostunuz xal qazanırsınız.";
  const cp = cc.querySelector<HTMLElement>('[data-w="copy"]')!;
  click(cp, async () => { try { await navigator.clipboard.writeText(ref.code); cp.lastChild!.textContent = "Kopyalandı ✓"; setTimeout(() => { cp.lastChild!.textContent = "Kopyala"; }, 1800); } catch { cp.lastChild!.textContent = ref.code; } });
  const nums = $$(st, "b"); [ref.pending, ref.qualified, ref.pointsEarned].forEach((v, i) => { if (nums[i]) nums[i].textContent = String(v); });
  const label: Record<string, [string, string]> = { PENDING: ["Gözləyir", "background:var(--vsoft);color:var(--vtext)"], QUALIFIED: ["Təsdiqlənib", ""], REWARDED: ["Təsdiqlənib", ""] };
  ib.innerHTML = ref.invites.length ? ref.invites.map((i) => { const l = label[String(i.status).toUpperCase()] ?? [String(i.status), "background:var(--fill2);color:var(--muted)"]; return `<div class="row sp" style="padding:14px 0"><b>${esc(i.name)}</b><span class="ok" style="${l[1]}">${esc(l[0])}</span></div>`; }).join(LINE) : empty("users", "Hələ dəvət etməmisiniz", "Kodunuzu dostunuzla paylaşın, qoşulanlar burada görünəcək.");
}

// ---------------------------------------------------------------- W36 messages
const bubble = (t: string, me: boolean, at: string, st = "") => `<div style="max-width:78%;${me ? "margin-left:auto" : ""}"><div style="${me ? "background:var(--violet);color:#fff;border-bottom-right-radius:6px" : "background:var(--fill);border-bottom-left-radius:6px"};padding:10px 14px;border-radius:18px;line-height:1.45;font-size:14.5px;font-weight:500;white-space:pre-wrap;overflow-wrap:anywhere;${st}">${esc(t)}</div><div class="xs t-m b7" style="margin:3px 6px;${me ? "text-align:right" : ""}">${esc(at)}</div></div>`;
async function messages(ctx: MeCtx, r: HTMLElement) {
  const mobile = !!r.closest(".mob"); const q = new URLSearchParams(location.search); let selected = q.get("c") ?? "";
  const convs = await messagingApi.list(ctx.tok).catch(() => null);
  const lb = r.querySelector<HTMLElement>('[data-slot="convs"]');
  const books = await api.myBookings(ctx.tok).catch(() => [] as CustomerBooking[]);
  const nextOf = (name: string) => books.filter((b) => b.companyName === name && b.startAt > new Date().toISOString() && !/CANCEL/.test(b.status)).sort((a, b) => a.startAt.localeCompare(b.startAt))[0];
  const paintList = () => { if (!lb) return;
    lb.innerHTML = convs === null ? `<div class="sm t-m" style="padding:16px">Söhbətlər yüklənmədi.</div>` : convs.length ? convs.map((c) => { const on = c.conversationId === selected && !mobile;
      return `<div class="row gap12" style="padding:12px;border-radius:14px;${on ? "background:var(--vsoft);" : ""}cursor:pointer" data-c="${esc(c.conversationId)}" role="button" tabindex="0"><div class="ring"><img src="${esc(brandFallback(c.salonName, true))}" alt="" style="width:46px;height:46px"></div><div style="flex:1;min-width:0"><div class="row sp"><b class="ell">${esc(c.salonName)}</b><span class="xs t-m b7">${when(c.lastMessageAt)}</span></div><div class="row sp" style="gap:8px"><span class="sm t-m ell" style="flex:1">${c.unread ? `${c.unread} yeni mesaj` : "Söhbətə bax"}</span>${c.unread ? `<span style="min-width:20px;height:20px;border-radius:10px;background:var(--violet);color:#fff;font-size:11px;font-weight:800;display:flex;align-items:center;justify-content:center;padding:0 6px">${c.unread}</span>` : ""}</div></div></div>`; }).join("") : empty("chat", "Hələ yazışmanız yoxdur", "Salon səhifəsində «Salona yaz» düyməsi ilə söhbət başlayın.", `<a class="btn btn-v s" href="/search" style="margin-top:14px">Salon tap</a>`); };
  paintList();
  const thread = r.querySelector<HTMLElement>('[data-slot="msgs"]');
  const comp = r.querySelector<HTMLElement>('[data-slot="composer"]');
  const ctxRow = r.querySelector<HTMLElement>('[data-slot="ctx"]');
  const open = async (id: string) => {
    selected = id; paintList(); if (!thread) return;
    const t: MessagingThread | null = await messagingApi.get(ctx.tok, id).catch(() => null);
    if (!t) { thread.innerHTML = `<div class="sm t-m">Yazışma yüklənmədi.</div>`; return; }
    const head = r.querySelector<HTMLElement>('[data-w="tname"]'); if (head) head.textContent = t.salonName;
    const ring = head?.closest(".row")?.querySelector("img"); if (ring) (ring as HTMLImageElement).src = brandFallback(t.salonName, true);
    const link = r.querySelector<HTMLElement>('[data-w="tsalon"]'); if (link) { const b = books.find((x) => x.companyName === t.salonName); if (b) { link.setAttribute("href", `/search?q=${encodeURIComponent(t.salonName)}`); } else hide(link); }
    thread.innerHTML = t.messages.length ? t.messages.map((m) => bubble(m.body, !m.fromSalon, when(m.sentAt))).join("") : `<div class="sm t-m" style="margin:auto;text-align:center">Salona ilk mesajı yazın.</div>`;
    thread.scrollTop = thread.scrollHeight;
    if (ctxRow) { const nb = nextOf(t.salonName); if (nb) { ctxRow.lastElementChild!.textContent = `Növbəti görüş · ${dShort(nb.startAt)}, ${hm(nb.startAt)} · ${nb.serviceName ?? ""}`; ctxRow.style.display = ""; } else hide(ctxRow); }
    if (comp) { if (!t.canSend) { comp.innerHTML = `<div class="sm t-m">Bu salon ilə yazışma bağlıdır.</div>`; } }
    const rep = r.querySelector<HTMLElement>('[data-w="report"]'); if (rep && !rep.dataset.bound) { rep.dataset.bound = "1"; click(rep, async () => { const why = prompt("Şikayətin səbəbi?"); if (!why?.trim()) return; try { await messagingApi.report(ctx.tok, selected, why.trim()); rep.textContent = "Göndərildi ✓"; } catch (x) { rep.textContent = errText(x, "Göndərilmədi"); } }); }
  };
  lb?.addEventListener("click", (e) => { const c = (e.target as HTMLElement).closest<HTMLElement>("[data-c]")?.dataset.c; if (!c) return; if (mobile) ctx.router.push(`/me/messages/thread?c=${encodeURIComponent(c)}`); else void open(c); });
  lb?.addEventListener("keydown", (e) => { if ((e as KeyboardEvent).key === "Enter") (e.target as HTMLElement).click(); });
  if (comp) {
    const get = mountF(comp, {}, { max: { msg: MESSAGE_MAX } });
    const send = comp.querySelector<HTMLElement>('[data-w="send"]')!;
    const go2 = async () => { const body = get("msg"); if (!body || !selected || !thread) return; const inp = comp.querySelector<HTMLInputElement>("[data-i]")!; busy(send, true);
      const tmp = el(bubble(body, true, "göndərilir…", "opacity:.6")); thread.append(tmp); thread.scrollTop = thread.scrollHeight;
      try { const m = await messagingApi.send(ctx.tok, selected, body); tmp.replaceWith(el(bubble(m.body, true, when(m.sentAt)))); inp.value = ""; }
      catch (x) { tmp.replaceWith(el(bubble(body, true, errText(x, "Göndərilmədi. Yenidən cəhd edin."), "background:#ffe3e8;color:#b3123a"))); } finally { busy(send, false); thread.scrollTop = thread.scrollHeight; } };
    click(send, () => void go2()); comp.addEventListener("keydown", (e) => { const k = e as KeyboardEvent; if (k.key === "Enter" && !k.shiftKey && (k.target as HTMLElement).matches("input,textarea")) { k.preventDefault(); void go2(); } });
  }
  if (thread) {
    const first = selected || (!mobile ? convs?.[0]?.conversationId : "") || "";
    if (first) await open(first); else { thread.innerHTML = `<div class="sm t-m" style="margin:auto;text-align:center">Söhbət seçin.</div>`; hide(comp?.parentElement); hide(comp); if (ctxRow) hide(ctxRow); hide(r.querySelector('[data-w="tname"]')?.closest(".row.sp")); r.querySelector<HTMLElement>('[data-w="report"]')?.remove(); }
  }
}

// ---------------------------------------------------------------- W37 support
const ST: Record<TicketStatus, [string, string]> = { NEW: ["Yeni", "background:var(--vsoft);color:var(--vtext)"], OPEN: ["Baxılır", "background:var(--vsoft);color:var(--vtext)"], WAITING_ON_USER: ["Cavabınız gözlənilir", "background:#fff1d6;color:#8a5a00"], RESOLVED: ["Həll olundu", ""], CLOSED: ["Bağlandı", "background:var(--fill2);color:var(--muted)"] };
const CATS: Record<string, string> = { BOOKING: "Rezerv", PAYMENT: "Ödəniş", ACCOUNT: "Hesab", BUG: "Xəta", FEEDBACK: "Rəy", OTHER: "Digər" };
async function support(ctx: MeCtx, r: HTMLElement) {
  let cat: TicketCategory = "BOOKING";
  const get = mountF(r, {}, { max: { subject: 160, message: 4000, bookingRef: 40 } });
  const catBox = r.querySelector<HTMLElement>('[data-slot="cats"]')!;
  const drawCats = () => { catBox.innerHTML = CUSTOMER_CATEGORIES.map((k) => `<span class="chip ${k === cat ? "on" : ""}" role="button" tabindex="0" data-cat="${k}">${CATS[k]}</span>`).join(""); };
  drawCats();
  catBox.addEventListener("click", (e) => { const k = (e.target as HTMLElement).closest<HTMLElement>("[data-cat]")?.dataset.cat as TicketCategory | undefined; if (k) { cat = k; drawCats(); } });
  const pick = (k: string) => { cat = k as TicketCategory; drawCats(); r.querySelector<HTMLElement>('[data-slot="form"]')?.scrollIntoView({ behavior: "smooth", block: "center" }); r.querySelector<HTMLInputElement>('[data-f="subject"] [data-i]')?.focus(); };
  $$(r, '[data-w="quick"]').forEach((q) => click(q, () => pick(q.dataset.k!)));
  // FAQ from the operator-edited site content; the frame's sample answers stay out of live mode
  const fb = r.querySelector<HTMLElement>('[data-slot="faq"]')!;
  try {
    const loc = document.cookie.match(/NEXT_LOCALE=(\w+)/)?.[1] ?? "az";
    const rows = (await (await apiFetch(`${apiBase()}/api/public/content?kind=faq&locale=${loc}`)).json()) as { title: string; body: string }[];
    if (Array.isArray(rows) && rows.length) fb.innerHTML = rows.slice(0, 12).map((f, i) => `<div data-faq><div class="row sp" role="button" tabindex="0" aria-expanded="false" style="padding:14px 0;cursor:pointer"><b style="font-size:15px">${esc(f.title)}</b><span style="color:var(--vtext)">${ic("plus")}</span></div><div class="sm t-m" style="display:none;padding:0 0 14px;line-height:1.55;white-space:pre-wrap">${esc(f.body)}</div></div>${i < Math.min(rows.length, 12) - 1 ? LINE : ""}`).join("");
    else fb.innerHTML = `<div class="sm t-m" style="padding:16px 0">Suallar tezliklə burada olacaq. Cavab tapmasanız, «Bizə yaz» ilə yazın.</div>`;
  } catch { fb.innerHTML = `<div class="sm t-m" style="padding:16px 0">Suallar yüklənmədi. «Bizə yaz» ilə yaza bilərsiniz.</div>`; }
  fb.addEventListener("click", (e) => { const h = (e.target as HTMLElement).closest<HTMLElement>("[data-faq] > .row"); if (!h) return; const body = h.nextElementSibling as HTMLElement; const o = body.style.display === "none"; body.style.display = o ? "" : "none"; h.setAttribute("aria-expanded", String(o)); h.querySelector("use")?.setAttribute("href", `#i-${o ? "minus" : "plus"}`); });
  fb.addEventListener("keydown", (e) => { if ((e as KeyboardEvent).key === "Enter") (e.target as HTMLElement).click(); });
  const send = r.querySelector<HTMLElement>('[data-w="send"]')!;
  const tb = r.querySelector<HTMLElement>('[data-slot="tickets"]')!;
  const drawTickets = async () => {
    const list = await supportApi.list(ctx.tok).catch(() => null);
    tb.innerHTML = list === null ? `<div class="sm t-m" style="padding:16px 0">Müraciətlər yüklənmədi.</div>` : list.length ? list.map((t) => `<div data-ref="${esc(t.ref)}"><div class="row gap12" style="padding:14px 0;cursor:pointer" role="button" tabindex="0" data-open><div style="flex:1;min-width:0"><b class="ell" style="display:block">${esc(t.subject)}</b><div class="xs t-m b7">${esc(t.ref)} · ${dShort(t.createdAt)}</div></div><span class="ok" style="${ST[t.status]?.[1] ?? ""}">${esc(ST[t.status]?.[0] ?? t.status)}</span>${ic("chev")}</div><div data-th style="display:none"></div></div>`).join(LINE) : empty("help", "Hələ müraciətiniz yoxdur", "Yazdığınız müraciətlər və cavablar burada görünəcək.");
  };
  tb.addEventListener("click", async (e) => {
    const row = (e.target as HTMLElement).closest<HTMLElement>("[data-open]"); if (!row) return; const wrap = row.parentElement!; const th = wrap.querySelector<HTMLElement>("[data-th]")!;
    if (th.style.display !== "none") { th.style.display = "none"; return; }
    th.style.display = ""; th.innerHTML = `<div class="sm t-m" style="padding:0 0 14px">Yüklənir…</div>`;
    const draw = async (d?: Awaited<ReturnType<typeof supportApi.get>>) => {
      const t = d ?? await supportApi.get(ctx.tok, wrap.dataset.ref!);
      th.innerHTML = `<div style="display:flex;flex-direction:column;gap:6px;padding:0 0 12px">${t.messages.map((m) => bubble(m.body, m.authorType === "USER", `${m.authorType === "USER" ? "Siz" : "booqi dəstək"} · ${dShort(m.createdAt)} ${hm(m.createdAt)}`)).join("")}</div>${t.ticket.status === "CLOSED" ? "" : `<div class="row gap8" style="padding-bottom:14px"><label class="fld" style="flex:1"><small>Cavab</small><b><input data-rp maxlength="4000" placeholder="Cavabınızı yazın…" style="width:100%;background:transparent;font:inherit;color:inherit;border:0;outline:0"></b></label><span class="btn btn-v s" role="button" tabindex="0" data-rps>Göndər</span></div>`}`;
      const go3 = async () => { const inp = th.querySelector<HTMLInputElement>("[data-rp]"); const b = inp?.value.trim(); if (!b) return; try { await draw(await supportApi.reply(ctx.tok, t.ticket.ref, b)); } catch (x) { note(th.querySelector("[data-rps]")!.parentElement!, errText(x, "Göndərilmədi."), true); } };
      th.querySelector("[data-rps]")?.addEventListener("click", () => void go3()); th.querySelector("[data-rp]")?.addEventListener("keydown", (k) => { if ((k as KeyboardEvent).key === "Enter") void go3(); });
    };
    try { await draw(); } catch { th.innerHTML = `<div class="sm t-m" style="padding:0 0 14px">Müraciət yüklənmədi.</div>`; }
  });
  tb.addEventListener("keydown", (e) => { if ((e as KeyboardEvent).key === "Enter") (e.target as HTMLElement).click(); });
  click(send, async () => {
    const subject = get("subject"), message = get("message"), bookingRef = get("bookingRef");
    if (subject.length < 3 || message.length < 5) { note(send, "Mövzu və mesajı yazın.", true); return; }
    busy(send, true);
    try { const t = await supportApi.create(ctx.tok, { category: cat, subject, message, bookingRef: bookingRef || undefined, locale: "az" }); note(send, `Müraciətiniz qəbul edildi (${t.ref}) ✓`);
      r.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>("[data-f] [data-i]").forEach((i) => { i.value = ""; }); await drawTickets(); }
    catch (x) { note(send, errText(x, "Göndərilmədi. Yenidən cəhd edin."), true); } finally { busy(send, false); }
  });
  await drawTickets();
}

const PAGES: Record<string, (ctx: MeCtx, r: HTMLElement) => Promise<void>> = { W30: profile, W31: settings, W32: payments, W33: giftCards, W34: loyalty, W35: invite, W36: messages, W37: support };
export const ME_IDS = Object.keys(PAGES);

export async function hydrateMePage(ctx: MeCtx) {
  const roots = $$(document, `[data-spec="${ctx.id}"]`);
  await Promise.all(roots.map(async (r) => {
    try { common(ctx, r); await PAGES[ctx.id](ctx, r); } catch { /* the frame stays, slots are revealed below */ } finally { ready(r); }
  }));
  window.dispatchEvent(new Event("booqi:ready"));
}

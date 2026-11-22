/**
 * W14 account actions: profile edit, settings (language, theme, notifications), loyalty, gift cards.
 * Panels are built from the spec's own classes (card, fld, chip, btn, tg). Nothing here invents a class.
 */
import { api, ApiError, assetUrl } from "@/lib/api";
import { accountApi } from "@/lib/api-account";
import { realCover } from "@/lib/format";
import { brandFallback } from "@/lib/brandFallback";
import { NAME_KEY, announce } from "@/lib/sessionStore";
import { esc, ic } from "./h";
import type { Ctx } from "./live";

const LOCS = [["az", "Azərbaycan"], ["en", "English"], ["ru", "Русский"]] as const;
const store = (k: string, v?: string) => { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch { /* ignore */ } return null; };

function panel(title: string, body: string): HTMLElement {
  document.querySelectorAll("[data-panel]").forEach((e) => e.remove());
  const el = document.createElement("div");
  el.setAttribute("data-panel", "");
  el.style.cssText = "position:fixed;inset:0;z-index:80;background:rgba(20,15,35,.5);display:flex;align-items:center;justify-content:center;padding:16px";
  el.innerHTML = `<div role="dialog" aria-modal="true" aria-label="${esc(title)}" class="card" style="width:100%;max-width:460px;max-height:90vh;overflow:auto;padding:22px;background:var(--surface,#fff)"><div class="row sp" style="margin-bottom:16px"><div class="h3">${esc(title)}</div><button type="button" class="circ" data-x aria-label="Bağla" style="width:38px;height:38px;box-shadow:none">${ic("x")}</button></div>${body}</div>`;
  el.addEventListener("click", (e) => { const t = e.target as Element; if (t === el || t.closest("[data-x]")) el.remove(); });
  el.addEventListener("keydown", (e) => { if ((e as KeyboardEvent).key === "Escape") el.remove(); });
  document.body.append(el);
  (el.querySelector("input,button:not([data-x])") as HTMLElement | null)?.focus();
  return el;
}
const fld = (k: string, label: string, v: string, type = "text", dis = false) => `<label class="fld" style="margin-bottom:12px"><small>${esc(label)}</small><b><input data-f="${k}" type="${type}" value="${esc(v)}" ${dis ? "disabled" : ""} autocomplete="off" style="width:100%;background:transparent;font:inherit;color:inherit;border:0;outline:0"></b></label>`;
const msg = (el: HTMLElement, t: string, bad = false) => { let m = el.querySelector<HTMLElement>("[data-msg]"); if (!m) { m = document.createElement("div"); m.setAttribute("data-msg", ""); m.className = "sm"; m.style.cssText = "margin:8px 0;font-weight:700"; el.querySelector(".btn")?.before(m); } m.style.color = bad ? "#e83e63" : "var(--ok,#1a8f5a)"; m.textContent = t; };

async function profile(ctx: Ctx) {
  const tok = ctx.token; if (!tok) return;
  const p = panel("Şəxsi məlumat", `<div class="sm t-m">Yüklənir…</div>`);
  try {
    const me = await accountApi.profile(tok);
    const box = p.querySelector(".card")!; box.querySelector(".sm.t-m")?.remove();
    box.insertAdjacentHTML("beforeend", `${fld("firstName", "Ad", me.firstName ?? (me.fullName ?? "").split(" ")[0])}${fld("lastName", "Soyad", me.lastName ?? (me.firstName ? "" : (me.fullName ?? "").split(" ").slice(1).join(" ")))}${fld("phone", "Telefon", me.phone ?? "", "tel")}${fld("email", "E-poçt", me.email, "email", true)}<div class="btn btn-v w" role="button" tabindex="0" data-save>Yadda saxla</div>`);
    const save = async () => {
      const g = (k: string) => (box.querySelector<HTMLInputElement>(`[data-f="${k}"]`)?.value ?? "").trim();
      if (!g("firstName")) { msg(box as HTMLElement, "Adı yazın.", true); return; }
      try {
        const r = await accountApi.updateProfile(tok, { firstName: g("firstName"), lastName: g("lastName"), phone: g("phone") });
        store(NAME_KEY, r.fullName || g("firstName")); announce(); msg(box as HTMLElement, "Yadda saxlanıldı ✓");
        document.querySelectorAll<HTMLElement>("[data-spec='W14'] .h3").forEach((h) => { if (h.closest(".card") && !h.closest("[data-panel]") && h.nextElementSibling?.classList.contains("sm")) h.textContent = r.fullName || g("firstName"); });
      } catch (x) { msg(box as HTMLElement, x instanceof ApiError && x.message ? x.message : "Yadda saxlanmadı. Yenidən cəhd edin.", true); }
    };
    box.querySelector("[data-save]")!.addEventListener("click", save);
    box.addEventListener("keydown", (e) => { if ((e as KeyboardEvent).key === "Enter") void save(); });
  } catch { p.querySelector(".sm.t-m")!.textContent = "Məlumat yüklənmədi."; }
}

async function settings(ctx: Ctx) {
  const tok = ctx.token; if (!tok) return;
  const dk = document.body.classList.contains("dk");
  const cur = (document.cookie.match(/NEXT_LOCALE=(\w+)/)?.[1] ?? "az");
  const p = panel("Ayarlar", `<div class="xs b8 t-m">DİL</div><div class="chips" style="margin:8px 0 16px">${LOCS.map(([k, n]) => `<span class="chip ${k === cur ? "on" : ""}" role="button" tabindex="0" data-lang="${k}">${n}</span>`).join("")}</div>
  <div class="xs b8 t-m">GÖRÜNÜŞ</div><div class="chips" style="margin:8px 0 16px"><span class="chip ${!dk ? "on" : ""}" role="button" tabindex="0" data-theme="light">Açıq</span><span class="chip ${dk ? "on" : ""}" role="button" tabindex="0" data-theme="dark">Qaranlıq</span></div>
  <div class="xs b8 t-m">BİLDİRİŞLƏR</div><div class="card" style="margin-top:8px" data-notif><div class="sm t-m" style="padding:14px">Yüklənir…</div></div>
  <div class="row gap8" style="margin-top:16px"><span class="btn btn-ol s" role="button" tabindex="0" data-me="profile">Şəxsi məlumat</span><span class="btn btn-ol s" role="button" tabindex="0" data-me="logout">Çıxış</span></div>`);
  p.addEventListener("click", (e) => {
    const t = e.target as HTMLElement;
    const m = t.closest<HTMLElement>("[data-me]")?.dataset.me;
    if (m === "profile") { void profile(ctx); return; }
    if (m === "logout") { ctx.router.push("/"); document.querySelector<HTMLElement>("[data-act=logout]")?.click(); p.remove(); return; }
    const l = t.closest<HTMLElement>("[data-lang]")?.dataset.lang;
    if (l) { document.cookie = `NEXT_LOCALE=${l}; path=/; max-age=31536000`; void accountApi.updateProfile(tok, { preferredLocale: l }).catch(() => undefined).finally(() => location.reload()); }
    const th = t.closest<HTMLElement>("[data-theme]")?.dataset.theme;
    if (th) { document.body.classList.toggle("dk", th === "dark"); store("booqi.theme", th); p.querySelectorAll("[data-theme]").forEach((c) => c.classList.toggle("on", (c as HTMLElement).dataset.theme === th)); }
  });
  try {
    const c = await api.getConsent(tok);
    const row = (k: string, t: string, s: string, on: boolean) => `<div class="row sp" style="padding:14px 16px"><div><b>${t}</b><div class="xs t-m b7">${s}</div></div><span class="tg ${on ? "" : "off"}" role="switch" aria-checked="${on}" tabindex="0" data-tg="${k}"></span></div>`;
    const box = p.querySelector<HTMLElement>("[data-notif]")!;
    box.innerHTML = row("allowMarketingEmails", "Salon yenilikləri", "Salonlardan e-poçt", c.allowMarketingEmails) + row("allowSmsNotifications", "SMS bildirişləri", "Rezerv xatırlatması", c.allowSmsNotifications);
    box.addEventListener("click", (e) => {
      const tg = (e.target as HTMLElement).closest<HTMLElement>("[data-tg]"); if (!tg) return;
      const on = tg.classList.contains("off"); tg.classList.toggle("off", !on); tg.setAttribute("aria-checked", String(on));
      void api.updateConsent(tok, { [tg.dataset.tg!]: on } as never).catch(() => { tg.classList.toggle("off", on); });
    });
  } catch { p.querySelector("[data-notif]")!.innerHTML = `<div class="sm t-m" style="padding:14px">Bildiriş ayarları yüklənmədi.</div>`; }
}

async function loyalty(ctx: Ctx) {
  const p = panel("Sadiqlik", `<div class="sm t-m">Yüklənir…</div>`);
  const cards = ctx.token ? await api.myLoyaltyCards(ctx.token).catch(() => []) : [];
  const box = p.querySelector(".card")!; box.querySelector(".sm.t-m")?.remove();
  box.insertAdjacentHTML("beforeend", cards.length ? cards.map((c) => `<div class="card" style="padding:16px;margin-bottom:10px"><div class="row sp"><b>${esc(c.business_name ?? c.name)}</b><span class="sm b7 vt">${c.stamps} / ${c.visits_required}</span></div><div class="sm t-m" style="margin-top:6px">${c.stamps >= c.visits_required ? "Hədiyyə hazırdır." : `Növbəti hədiyyəyə ${c.visits_required - c.stamps} ziyarət qaldı.`}${c.reward_service_name ? ` ${esc(c.reward_service_name)}` : ""}</div></div>`).join("") : `<div class="t-m">Hələ sadiqlik kartınız yoxdur. Sadiqlik proqramı olan salona yazılın, ştamplar burada görünəcək.</div><a class="btn btn-v w" href="/search" style="margin-top:14px">Salon tap</a>`);
}

function review(ctx: Ctx, id: string, cid: string, salon: string) {
  const tok = ctx.token; if (!tok) return;
  let rating = 5; const files: File[] = [];
  const p = panel(`Rəy yaz · ${salon}`, `<div class="chips" style="margin-bottom:14px" data-stars>${[1, 2, 3, 4, 5].map((n) => `<span class="chip ${n === 5 ? "on" : ""}" role="button" tabindex="0" data-n="${n}">${n} ★</span>`).join("")}</div>
  <label class="fld" style="margin-bottom:12px"><small>Rəyiniz (istəyə görə)</small><b><input data-f="comment" maxlength="1000" placeholder="Necə keçdi?" style="width:100%;background:transparent;font:inherit;color:inherit;border:0;outline:0"></b></label>
  <label class="fld" style="margin-bottom:12px"><small>Foto (istəyə görə, 3-ə qədər)</small><b><input data-f="photos" type="file" accept="image/jpeg,image/png" multiple style="width:100%;font:inherit"></b></label>
  <div class="btn btn-v w" role="button" tabindex="0" data-send>Göndər</div>`);
  p.addEventListener("click", (e) => { const n = (e.target as HTMLElement).closest<HTMLElement>("[data-n]"); if (n) { rating = Number(n.dataset.n); p.querySelectorAll("[data-n]").forEach((c) => c.classList.toggle("on", c === n)); } });
  p.querySelector<HTMLInputElement>("[data-f=photos]")!.addEventListener("change", (e) => { files.splice(0, files.length, ...Array.from((e.target as HTMLInputElement).files ?? []).slice(0, 3)); });
  const box = p.querySelector(".card") as HTMLElement;
  p.querySelector("[data-send]")!.addEventListener("click", async () => {
    try {
      const ph = await Promise.all(files.map((f) => api.uploadReviewPhoto(tok, f).then((u) => u.id)));
      await api.createReview(tok, { businessId: cid, appointmentId: id, rating, comment: p.querySelector<HTMLInputElement>("[data-f=comment]")!.value.trim() || undefined, photos: ph.length ? ph : undefined });
      box.innerHTML = `<div class="h3">Təşəkkür edirik!</div><div class="t-m" style="margin:8px 0 16px">Rəyiniz salonun səhifəsində görünəcək.</div><a class="btn btn-v" href="/bookings">Bağla</a>`;
    } catch (x) { msg(box, x instanceof ApiError && x.message ? x.message : "Rəy göndərilmədi. Yenidən cəhd edin.", true); }
  });
}

export function giftTile(h: number, name: string, cover: string | null, amount: string, sub = "Yalnız bu salonda keçərlidir", sz = 15, big = 28): string {
  const im = cover ?? brandFallback(name);
  return `<div style="height:${h}px;border-radius:22px;position:relative;overflow:hidden;color:#fff;padding:16px 18px;background:radial-gradient(closest-side at 90% 20%,rgba(111,82,237,.95),rgba(111,82,237,0) 70%),#1d1730;display:flex;flex-direction:column;justify-content:space-between;isolation:isolate"><img src="${esc(im)}" alt="" style="position:absolute;right:0;top:0;width:58%;height:100%;object-fit:cover;z-index:-1;opacity:.55;-webkit-mask-image:linear-gradient(90deg,transparent,#000 70%);mask-image:linear-gradient(90deg,transparent,#000 70%)"><div class="row sp"><span class="row gap8"><span style="width:38px;height:38px;border-radius:12px;background:rgba(255,255,255,.14);display:flex;align-items:center;justify-content:center">${ic("gift")}</span><span><b style="font-size:${sz}px">${esc(name)}</b><div class="xs" style="opacity:.75;font-weight:600">${esc(sub)}</div></span></span></div><div class="row sp" style="align-items:flex-end"><span class="xs b7" style="opacity:.7;letter-spacing:.08em">HƏDİYYƏ KARTI</span><b style="font-size:${big}px;letter-spacing:-.02em">${esc(amount)}</b></div></div>`;
}

/** Click targets set by hydrateMe (data-act="me:...") and the account rows. */
export function accountAct(k: string, v: string, _a: HTMLElement, ctx: Ctx): boolean {
  if (k !== "me") return false;
  if (v.startsWith("review:")) review(ctx, v.slice(7), _a.dataset.cid ?? "", _a.dataset.bn ?? "Salon"); else if (v === "profile") void profile(ctx); else if (v === "settings") void settings(ctx); else if (v === "loyalty") void loyalty(ctx);
  return true;
}
export { realCover, assetUrl };

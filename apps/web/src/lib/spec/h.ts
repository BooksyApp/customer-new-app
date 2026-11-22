/**
 * HTML helpers ported 1:1 from artifacts/web-redesign/_src/lib.py + home2.py. They return markup with the spec's own
 * class names; every dynamic string goes through esc(). Text and images are the only things replaced by real data.
 */
import { brandFallback } from "@/lib/brandFallback";
export const esc = (s: unknown) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
export const ic = (n: string, c = "") => `<svg class="ic ${c}" aria-hidden="true"><use href="#i-${n}"/></svg>`;
export const P = (f: string) => (f.startsWith("http") || f.startsWith("data:") || f.startsWith("/") ? f : `/img/${f}.jpg`);
export const img = (f: string, alt = "", cls = "", st = "") => `<img src="${esc(P(f))}" alt="${esc(alt)}" class="${cls}" style="${st}" loading="lazy">`;
export const ring = (f: string, size = 44, cls = "") => `<div class="ring ${cls}"><img src="${esc(P(f))}" alt="" style="width:${size}px;height:${size}px" loading="lazy"></div>`;
export const be = (t = "backend lazımdır") => `<span class="be">${esc(t)}</span>`;
export const chip = (t: string, href: string, icon?: string, on = "") => `<a class="chip ${on}" href="${esc(href)}">${icon ? ic(icon) : ""}${esc(t)}</a>`;
export const stars = (n = 5, s = 14) => Array.from({ length: n }, () => `<svg class="ic icf star" style="width:${s}px;height:${s}px"><use href="#i-star"/></svg>`).join("");
export const link = (href: string) => `<a href="${esc(href)}" aria-label="open"></a>`;

/** Generators size cards like the frame being filled: set per root (mobile frames are smaller). */
export let MOB = false;
export const setMob = (b: boolean) => { MOB = b; };

export type Card = { href: string; name: string; rating: number | null; count: number; meta: string; where: string; price: string; chips: string[]; photos: string[]; proof?: string | null; slots?: string[]; slotsMore?: number; slotsLabel?: string; heart?: boolean; sponsored?: string; disc?: number | null; open?: string | null; closed?: string | null };

const salonInfo = (c: Card) =>
  `<div class="row gap8 sm b7" style="margin-top:6px;flex-wrap:wrap">${c.open ? `<span class="ok" style="height:24px;font-size:12px"><span class="dotg"></span>${esc(c.open)}</span>` : c.closed ? `<span class="t-m">${esc(c.closed)}</span>` : ""}${c.price ? `<span>${esc(c.price)}</span>` : ""}</div>` +
  `<div class="sm t-m b7" style="margin-top:4px">${esc(c.where)}</div>` +
  (c.chips.length ? `<div class="row" style="gap:6px;margin-top:10px;flex-wrap:wrap">${c.chips.slice(0, 3).map((x) => `<span class="mchip">${esc(x)}</span>`).join("")}</div>` : "");

/** salon_card(): the 3-photo mosaic card (no time pills — a service is not chosen yet). One photo when the salon has only one. */
export function salonCard(c: Card): string {
  const mosaic = c.photos.length >= 3;
  const mo = mosaic
    ? `<div class="mo">${c.photos.slice(0, 3).map((p) => img(p)).join("")}${c.proof ? `<span class="proof"><i></i>${esc(c.proof)}</span>` : ""}<span class="hrt">${ic("heart")}</span></div>`
    : `<div class="mo" style="display:block">${c.photos[0] ? img(c.photos[0], c.name, "", "width:100%;height:100%;object-fit:cover") : `${img(brandFallback(c.name), c.name, "", "width:100%;height:100%;object-fit:cover")}`}${c.proof ? `<span class="proof"><i></i>${esc(c.proof)}</span>` : ""}<span class="hrt">${ic("heart")}</span></div>`;
  const d = c.disc ? `<span class="dtag">−${c.disc}%</span>` : "";
  return `<div class="sc">${mo}${d}<div class="bd"><div class="row sp gap8"><span class="nm ell">${esc(c.name)}</span>${c.rating ? `<span class="rt"><span class="star">★</span> ${c.rating.toFixed(1).replace(".", ",")} <small>(${c.count})</small></span>` : ""}</div>` +
    `<div class="sm t-m" style="margin-top:2px">${esc(c.meta)}</div>${salonInfo(c)}</div>${link(c.href)}</div>`;
}

/** W04 search card exactly as the frame: mosaic, name + rating, one meta line, "free times" label and slot pills. */
export function searchCard(c: Card, line: string): string {
  const mosaic = c.photos.length >= 3;
  const ph = c.photos.length ? c.photos : [];
  const mo = mosaic
    ? `<div class="mo">${ph.slice(0, 3).map((p) => img(p)).join("")}${c.proof ? `<span class="proof"><i></i>${esc(c.proof)}</span>` : ""}<span class="hrt">${ic("heart")}</span></div>`
    : `<div class="mo" style="display:block">${ph[0] ? img(ph[0], c.name, "", "width:100%;height:100%;object-fit:cover") : `${img(brandFallback(c.name), c.name, "", "width:100%;height:100%;object-fit:cover")}`}${c.proof ? `<span class="proof"><i></i>${esc(c.proof)}</span>` : ""}<span class="hrt">${ic("heart")}</span></div>`;
  const sl = c.slots?.length ? `<div class="xs b7" style="margin-top:10px">${esc(c.slotsLabel ?? "Ən yaxın boş vaxtlar:")}</div><div class="slots" style="margin-top:6px">${c.slots.map((t) => `<span class="slot">${esc(t)}</span>`).join("")}${c.slotsMore ? `<span class="slot more">+${c.slotsMore}</span>` : ""}</div>` : "";
  return `<div class="sc">${mo}<div class="bd"><div class="row sp gap8"><span class="nm ell">${esc(c.name)}</span>${c.rating ? `<span class="rt"><span class="star">★</span> ${c.rating.toFixed(1).replace(".", ",")} <small>(${c.count})</small></span>` : ""}</div><div class="sm t-m" style="margin-top:2px">${esc(line)}</div>${sl}</div>${link(c.href)}</div>`;
}

/** spon_card(): one big photo + the only "Sponsorlu" badge on the site. */
export function sponCard(c: Card, h = 210): string {
  h = MOB ? 170 : h;
  return `<div class="sc"><div style="position:relative;height:${h}px">${c.photos[0] ? img(c.photos[0], c.name, "", "width:100%;height:100%;object-fit:cover") : `${img(brandFallback(c.name), c.name, "", "width:100%;height:100%;object-fit:cover")}`}` +
    `<span style="position:absolute;left:10px;top:10px"><span class="spb">${ic("info")}${esc(c.sponsored)}</span></span><span class="hrt" style="position:absolute;top:10px;right:10px;width:36px;height:36px;border-radius:50%;background:rgba(255,255,255,.92);color:#1d1730;display:flex;align-items:center;justify-content:center">${ic("heart")}</span></div>` +
    `<div class="bd"><div class="row sp gap8"><span class="nm ell">${esc(c.name)}</span>${c.rating ? `<span class="rt"><span class="star">★</span> ${c.rating.toFixed(1).replace(".", ",")} <small>(${c.count})</small></span>` : ""}</div>${salonInfo(c)}</div>${link(c.href)}</div>`;
}

export const campCard = (c: Card, h = 200) => campHtml(c, MOB ? 150 : h);
const campHtml = (c: Card, h: number) =>
  `<div class="sc"><div style="position:relative;height:${h}px">${c.photos[0] ? img(c.photos[0], c.name, "", "width:100%;height:100%;object-fit:cover") : `${img(brandFallback(c.name), c.name, "", "width:100%;height:100%;object-fit:cover")}`}<span class="dtag">−${c.disc}%</span>${c.proof ? `<span class="sticker" style="position:absolute;right:10px;bottom:10px;height:26px;font-size:12px">${ic("clock")}${esc(c.proof)}</span>` : ""}</div>` +
  `<div class="bd"><span class="nm">${esc(c.name)}</span><div class="sm t-m b7">${esc(c.meta)}</div>${c.price ? `<div class="row gap8" style="margin-top:8px"><b style="font-size:20px;color:var(--gink)">${esc(c.price)}</b></div>` : ""}</div>${link(c.href)}</div>`;

export const topRow = (i: number, c: Card) => {
  const z = MOB ? 48 : 64;
  return `<div class="card row gap16" style="padding:${MOB ? "10px" : "12px 16px 12px 12px"}"><span class="rk">${i}</span>${c.photos[0] ? img(c.photos[0], "", "", `width:${z}px;height:${z}px;border-radius:16px;object-fit:cover`) : img(brandFallback(c.name, true), "", "", `width:${z}px;height:${z}px;border-radius:16px;object-fit:cover`)}` +
    `<div style="flex:1;min-width:0"><b class="ell" style="display:block;font-size:16px">${esc(c.name)}</b><div class="sm t-m b7">${esc(c.where)}</div></div><span class="b8" style="font-size:18px"><span class="star">★</span> ${c.rating?.toFixed(1).replace(".", ",")}</span></div>`;
};

export const recCard = (c: Card, why: string, h = 340) =>
  `<div class="look" style="height:${h}px">${img(c.photos[0] ?? brandFallback(c.name), c.name)}<span class="hrt">${ic("heart")}</span><span class="sticker" style="background:rgba(255,255,255,.92)">${ic("spark")}${esc(why)}</span>` +
  `<div class="in"><div class="tl" style="font-size:21px">${esc(c.name)}</div><div class="mt">★ ${c.rating?.toFixed(1).replace(".", ",") ?? ""} · ${esc(c.where)}</div></div>${link(c.href)}</div>`;

export const sec = (title: string, linkText = "", href = "/search", sub = "", extra = "", mt = 52) =>
  `<div class="row sp" style="margin:${mt}px 0 16px;align-items:flex-end"><div><div class="row gap8"><b style="font-size:26px;font-weight:800;letter-spacing:-.02em">${esc(title)}</b>${extra}</div>${sub ? `<div class="t-m sm b7" style="margin-top:2px">${esc(sub)}</div>` : ""}</div>${linkText ? `<a class="vt b7" href="${esc(href)}" style="font-size:14px">${esc(linkText)}</a>` : ""}</div>`;
export const msec = (title: string, sub = "", linkText = "", href = "/search") =>
  `<div class="row sp" style="margin:26px 0 10px;align-items:flex-end"><div><b style="font-size:20px;font-weight:800;letter-spacing:-.012em">${esc(title)}</b>${sub ? `<div class="xs t-m b7">${esc(sub)}</div>` : ""}</div>${linkText ? `<a class="vt b7 sm" href="${esc(href)}">${esc(linkText)}</a>` : ""}</div>`;
export const mrail = (cards: string[], w = 250) => `<div class="mrail">${cards.map((c) => `<div style="width:${w}px">${c}</div>`).join("")}</div>`;

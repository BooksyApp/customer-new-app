import { USE_MOCKS } from "@/lib/mocks";
/** Small DOM helpers shared by the live-data modules. They only set text, images and data-go / data-act hooks; spec markup and classes stay. */
export const own = (e: Element) => Array.from(e.childNodes).filter((n) => n.nodeType === 3).map((n) => n.textContent).join("").trim();
export const txt = (e: Element) => (e.textContent ?? "").replace(/\s+/g, " ").trim();
export const go = (el: Element | null | undefined, href: string) => { if (!el || !href) return; el.removeAttribute("data-act"); el.setAttribute("data-go", href); el.setAttribute("tabindex", "0"); el.setAttribute("role", "link"); (el as HTMLElement).style.cursor = "pointer"; };
export const act = (el: Element | null | undefined, a: string) => { if (!el) return; el.removeAttribute("data-go"); el.setAttribute("data-act", a); el.setAttribute("tabindex", "0"); el.setAttribute("role", "button"); (el as HTMLElement).style.cursor = "pointer"; };
export const hide = (e: Element | null | undefined, on = true) => { if (e) (e as HTMLElement).style.display = on ? "none" : ""; };
export const cur = (c?: string | null) => (!c || c === "AZN" ? "₼" : c);
export const fmt = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(2).replace(/\.?0+$/, "").replace(".", ","));
export const km = (n: number) => `${n.toFixed(1).replace(".", ",")} km`;

const HEADS = ["Sponsorlu", "Yaxınlıqda, indi açıq", "Yaxınlıqdakı kampaniyalar", "Bu gün endirimli", "Həftənin görünüşü", "Tövsiyə olunanlar", "Ən yüksək reytinq", "booqi-də yeni", "İlk 100", "Populyar kateqoriyalar", "Müştərilər nə deyir"];
export type Sec = { head: HTMLElement; nodes: HTMLElement[] };
/** A home section: its heading row plus the siblings up to the next known heading. */
export function section(root: ParentNode, title: string): Sec | null {
  const b = Array.from(root.querySelectorAll("b")).find((x) => own(x) === title);
  const head = b?.closest<HTMLElement>(".row.sp");
  if (!head) return null;
  const nodes: HTMLElement[] = [];
  for (let n = head.nextElementSibling as HTMLElement | null; n; n = n.nextElementSibling as HTMLElement | null) {
    const t = txt(n);
    if (HEADS.some((h) => t.startsWith(h)) && !n.querySelector(".sc, .look, .card, .story, .cat, img")) break;
    nodes.push(n);
  }
  return { head, nodes };
}
export const hideSec = (s: Sec | null, on = true) => { if (!s) return; hide(s.head, on); s.nodes.forEach((n) => hide(n, on)); };

/** Turns `old` into `nu` IN PLACE: same element (so the block never leaves the page), attributes and children taken from `nu`. */
export function morph(old: HTMLElement, nu: HTMLElement): HTMLElement {
  if (old.tagName !== nu.tagName) { old.replaceWith(nu); return nu; }
  for (const a of Array.from(old.attributes)) if (a.name !== "data-pending" && !nu.hasAttribute(a.name)) old.removeAttribute(a.name);
  for (const a of Array.from(nu.attributes)) if (old.getAttribute(a.name) !== a.value) old.setAttribute(a.name, a.value);
  old.replaceChildren(...Array.from(nu.childNodes));
  return old;
}

/** Replace the cards matched by `sel` inside the nodes with `html[i]`; surplus cards (and their width wrappers) are removed. */
export function fillCards(nodes: HTMLElement[], sel: string, html: string[]): HTMLElement[] {
  const cards = nodes.flatMap((n) => (n.matches(sel) ? [n] : Array.from(n.querySelectorAll<HTMLElement>(sel))));
  const out: HTMLElement[] = [];
  cards.forEach((c, i) => {
    if (i < html.length) { const t = document.createElement("template"); t.innerHTML = html[i].trim(); const el = t.content.firstElementChild as HTMLElement; out.push(morph(c, el)); return; }
    if (USE_MOCKS) return; // frame's own sample card stays so the section keeps its shape
    const w = c.parentElement;
    if (w && !nodes.includes(w) && w.querySelectorAll(sel).length === 1 && w.children.length === 1) w.remove(); else c.remove();
  });
  return out;
}
/** Wipes the box and writes cards (used where the number of cards is not the spec's). */
export function fillBox(box: HTMLElement, html: string): HTMLElement[] { box.innerHTML = html; return Array.from(box.children) as HTMLElement[]; }
export const emptyCard = (title: string, body: string, btn = "", span = true) =>
  `<div class="card" style="${span ? "grid-column:1/-1;column-span:all;" : ""}padding:40px 24px;text-align:center;break-inside:avoid"><div class="h2">${title}</div><div class="t-m" style="margin:6px 0 ${btn ? 18 : 0}px">${body}</div>${btn}</div>`;

/** W19-style empty state: fanned photo trio, headline, text, CTAs (same markup language as the W19 frame). */
export const fanEmpty = (title: string, body: string, btn = "", w = 330, span = true) => {
  const h = w * 0.7, pw = w * 0.36, ph = pw * 1.517, cw = w * 0.4, ch = cw * 1.575;
  const im = (src: string, st: string) => `<img src="${src}" alt="" style="position:absolute;object-fit:cover;border:4px solid #fff;box-shadow:0 14px 28px -14px rgba(29,23,48,.55);border-radius:16px;${st}" loading="lazy">`;
  return `<div style="${span ? "grid-column:1/-1;column-span:all;" : ""}text-align:center;padding:36px 0 10px;break-inside:avoid"><div style="position:relative;width:${w}px;height:${h}px;margin:0 auto">${im("/art/hero-hair.webp", `left:0;top:${h * 0.12}px;width:${pw}px;height:${ph}px;transform:rotate(-8deg)`)}${im("/art/hero-makeup.webp", `right:0;top:${h * 0.12}px;width:${pw}px;height:${ph}px;transform:rotate(7deg)`)}${im("/art/hero-nails.webp", `left:${w * 0.3}px;top:0;width:${cw}px;height:${ch}px;z-index:1`)}</div><div class="h2" style="margin-top:20px">${title}</div><div class="t-m" style="margin:6px auto ${btn ? 18 : 0}px;max-width:420px">${body}</div>${btn ? `<div class="row gap12" style="justify-content:center">${btn}</div>` : ""}</div>`;
};

const AZM = ["yanvar", "fevral", "mart", "aprel", "may", "iyun", "iyul", "avqust", "sentyabr", "oktyabr", "noyabr", "dekabr"];
const AZW = ["B.", "B.e.", "Ç.a.", "Ç.", "C.a.", "C.", "Ş."];
/** Azerbaijani date without depending on the browser's ICU data: "25 noyabr" or "Ç., 25 noyabr". */
export const azDate = (d: Date, weekday = false) => `${weekday ? `${AZW[d.getDay()]}, ` : ""}${d.getDate()} ${AZM[d.getMonth()]}`;

const SAMPLE_RE = /Leyla|Mirvari|Günel|Lale Nail|Barber 28|Brow Studio Nur|Lash Art/;
/** Live mode safety net: a card that still carries the frame's sample person/salon or a stock photo is hidden; a section left empty goes with it. */
export function purgeSamples(root: HTMLElement, titles = HEADS) {
  if (USE_MOCKS) return;
  const cardSel = ".sc, .look, .card, .story, .cat-sample";
  root.querySelectorAll<HTMLElement>(cardSel).forEach((c) => {
    if (c.closest(".hd, .mhd, header")) return;
    const stock = Array.from(c.querySelectorAll("img")).some((i) => /^\/img\/[pf]\d/.test(i.getAttribute("src") ?? ""));
    if (SAMPLE_RE.test(c.textContent ?? "") || (stock && !c.querySelector(".card"))) { if (c.parentElement?.closest(".card") === null || !c.querySelector(".card")) hide(c); }
  });
  for (const t of titles) {
    const sec = section(root, t); if (!sec || !sec.nodes.length) continue;
    const live = sec.nodes.some((n) => n.style.display !== "none" && Array.from(n.querySelectorAll<HTMLElement>(".sc, .look, .card, .story, .cat, .ring")).concat(n.matches(".sc, .look, .card") ? [n] : []).some((x) => x.style.display !== "none" && !x.closest("[style*='display: none']")));
    if (!live) hideSec(sec);
  }
}

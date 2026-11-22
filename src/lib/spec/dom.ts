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
    if (HEADS.some((h) => t.startsWith(h))) break;
    nodes.push(n);
  }
  return { head, nodes };
}
export const hideSec = (s: Sec | null, on = true) => { if (!s) return; hide(s.head, on); s.nodes.forEach((n) => hide(n, on)); };

/** Replace the cards matched by `sel` inside the nodes with `html[i]`; surplus cards (and their width wrappers) are removed. */
export function fillCards(nodes: HTMLElement[], sel: string, html: string[]): HTMLElement[] {
  const cards = nodes.flatMap((n) => (n.matches(sel) ? [n] : Array.from(n.querySelectorAll<HTMLElement>(sel))));
  const out: HTMLElement[] = [];
  cards.forEach((c, i) => {
    if (i < html.length) { const t = document.createElement("template"); t.innerHTML = html[i].trim(); const el = t.content.firstElementChild as HTMLElement; c.replaceWith(el); out.push(el); return; }
    const w = c.parentElement;
    if (w && !nodes.includes(w) && w.querySelectorAll(sel).length === 1 && w.children.length === 1) w.remove(); else c.remove();
  });
  return out;
}
/** Wipes the box and writes cards (used where the number of cards is not the spec's). */
export function fillBox(box: HTMLElement, html: string): HTMLElement[] { box.innerHTML = html; return Array.from(box.children) as HTMLElement[]; }
export const emptyCard = (title: string, body: string, btn = "", span = true) =>
  `<div class="card" style="${span ? "grid-column:1/-1;column-span:all;" : ""}padding:40px 24px;text-align:center;break-inside:avoid"><div class="h2">${title}</div><div class="t-m" style="margin:6px 0 ${btn ? 18 : 0}px">${body}</div>${btn}</div>`;

/** URL state of /search (and what the home search box carries into it). Old `f=` flags from the spec frames are still understood. */
export type SearchState = { q: string; date: string; cat: string; pmin: number; pmax: number; rmin: number; open: boolean; near: boolean; sort: string; area: string };

export const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
export const addDays = (d: Date, n: number) => { const x = new Date(d.getFullYear(), d.getMonth(), d.getDate() + n); return x; };
export const parseIso = (s: string) => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s); return m ? new Date(+m[1], +m[2] - 1, +m[3]) : null; };
export const AZ_MONTHS = ["Yanvar", "Fevral", "Mart", "Aprel", "May", "İyun", "İyul", "Avqust", "Sentyabr", "Oktyabr", "Noyabr", "Dekabr"];
export const AZ_MON = ["yan", "fev", "mar", "apr", "may", "iyn", "iyl", "avq", "sen", "okt", "noy", "dek"];
export const AZ_WD = ["B.e.", "Ç.a.", "Çər.", "C.a.", "Cümə", "Şən.", "Baz."];
/** "Bu gün", "Sabah" or "3 dek". */
export function dateLabel(s: string): string {
  const d = parseIso(s); if (!d) return "";
  const t = new Date(); const k = iso(d);
  if (k === iso(t)) return "Bu gün"; if (k === iso(addDays(t, 1))) return "Sabah";
  return `${d.getDate()} ${AZ_MON[d.getMonth()]}`;
}
export const DISTRICTS = ["Səbail", "Nəsimi", "Yasamal", "Nərimanov", "Xətai", "Binəqədi", "Nizami", "Xəzər", "Suraxanı", "Sabunçu", "Qaradağ", "Pirallahı"];
export const SORTS: [string, string][] = [["", "Əlaqəli"], ["near", "Ən yaxın"], ["rating", "Ən yüksək reytinq"], ["price", "Ən ucuz"]];
export const PRICE_PRESETS: [string, string, number, number][] = [["", "Hamısı", 0, 0], ["p1", "20 ₼-dək", 0, 20], ["p2", "20 – 50 ₼", 20, 50], ["p3", "50 – 100 ₼", 50, 100], ["p4", "100 ₼-dən çox", 100, 0]];

export function parseSearch(query: string): SearchState {
  const sp = new URLSearchParams(query.replace(/^\?/, ""));
  const f = new Set((sp.get("f") ?? "").split(",").filter(Boolean));
  const d = sp.get("date") ?? ""; const date = parseIso(d) ? d : f.has("today") ? iso(new Date()) : "";
  const num = (k: string) => { const v = Number(sp.get(k)); return Number.isFinite(v) && v > 0 ? v : 0; };
  return {
    q: (sp.get("q") ?? "").trim(), date, cat: sp.get("cat") ?? sp.get("category") ?? "",
    pmin: num("pmin"), pmax: num("pmax") || (f.has("price") && !sp.get("pmin") ? 50 : 0), rmin: num("rmin") || (f.has("rating") ? 4.5 : 0),
    open: sp.get("open") === "1" || f.has("open"), near: sp.get("near") === "1" || f.has("near") || sp.get("sort") === "near",
    sort: sp.get("sort") === "near" ? "" : sp.get("sort") ?? "", area: sp.get("area") ?? "",
  };
}
export function buildSearch(s: Partial<SearchState>): string {
  const n = new URLSearchParams();
  if (s.q) n.set("q", s.q); if (s.date) n.set("date", s.date); if (s.cat) n.set("cat", s.cat);
  if (s.pmin) n.set("pmin", String(s.pmin)); if (s.pmax) n.set("pmax", String(s.pmax)); if (s.rmin) n.set("rmin", String(s.rmin));
  if (s.open) n.set("open", "1"); if (s.near) n.set("near", "1"); if (s.sort) n.set("sort", s.sort); if (s.area) n.set("area", s.area);
  const t = n.toString(); return t ? `/search?${t}` : "/search";
}
/** Writes the new filter state into the URL without a Next navigation and asks the results to re-render. */
export function writeSearch(patch: Partial<SearchState>) {
  const next = { ...parseSearch(location.search), ...patch };
  history.pushState(null, "", buildSearch(next));
  window.dispatchEvent(new PopStateEvent("popstate"));
}

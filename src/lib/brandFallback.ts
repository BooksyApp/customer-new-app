/**
 * The picture a salon without photos gets (web twin of customer-app BrandFallback.tsx): night-violet gradient,
 * soft guava glow, the v4.1 booqi mark and the salon's name. Pure SVG in a data URI: deterministic, no network.
 * `compact` drops the name (thumbnails, rings); `initials` is for people (staff without an avatar).
 */
const MARK = `<path d="M12 12L12 100M12 100A42 42 0 1 0 96 100A42 42 0 1 0 12 100ZM328 100A42 42 0 1 0 412 100A42 42 0 1 0 328 100ZM412 100L412 188M452 58L452 142" fill="none" stroke="#fbf7f2" stroke-width="24" stroke-linecap="round"/><path d="M181.32 140.45A42 42 0 0 1 128 100A42 42 0 0 1 212 100A42 42 0 0 0 296 100A42 42 0 0 0 242.68 59.55" fill="none" stroke="#ffc2cf" stroke-width="24" stroke-linecap="round" stroke-linejoin="round"/><circle cx="452" cy="21.81" r="15.19" fill="#fbf7f2"/>`;
const x = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
const uri = (svg: string) => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
const BG = `<defs><linearGradient id="a" x1="0" y1="1" x2="1" y2="0"><stop offset="0" stop-color="#2a1b63"/><stop offset="1" stop-color="#5b3fd6"/></linearGradient><linearGradient id="g" x1="1" y1="0" x2=".4" y2=".7"><stop offset="0" stop-color="#e83e63" stop-opacity=".45"/><stop offset="1" stop-color="#e83e63" stop-opacity="0"/></linearGradient></defs><rect width="400" height="300" fill="url(#a)"/><rect width="400" height="300" fill="url(#g)"/>`;
const cache = new Map<string, string>();

export function brandFallback(name?: string | null, compact = false): string {
  const n = (name ?? "").trim().slice(0, 32);
  const key = `${compact ? "c" : "f"}|${n}`;
  const hit = cache.get(key); if (hit) return hit;
  const s = compact || !n ? 0.34 : 0.4, w = 480 * s, h = 220 * s, y = compact || !n ? 150 - h / 2 : 128 - h / 2;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300" preserveAspectRatio="xMidYMid slice">${BG}<g transform="translate(${200 - w / 2} ${y}) scale(${s}) translate(0 10)">${MARK}</g>${!compact && n ? `<text x="200" y="${y + h + 34}" text-anchor="middle" font-family="'Plus Jakarta Sans',system-ui,-apple-system,Segoe UI,sans-serif" font-weight="600" font-size="19" fill="#fbf7f2" fill-opacity=".85">${x(n)}</text>` : ""}</svg>`;
  const v = uri(svg); cache.set(key, v); return v;
}

/** Staff without an avatar: same palette, initials. */
export function initialsFallback(name?: string | null): string {
  const t = (name ?? "").trim().split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p.charAt(0).toLocaleUpperCase("az")).join("") || "b";
  return uri(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">${BG.replace(/300/g, "100").replace(/400/g, "100")}<text x="50" y="50" dy=".35em" text-anchor="middle" font-family="'Plus Jakarta Sans',system-ui,sans-serif" font-weight="700" font-size="38" fill="#fbf7f2">${x(t)}</text></svg>`);
}

/** True for the design-spec stock photos that live pages must never show as real data. */
export const isStock = (src: string | null | undefined) => !!src && /^(https?:\/\/[^/]+)?\/(img|mock)\/[^/]+\.jpe?g(\?|$)/i.test(src);

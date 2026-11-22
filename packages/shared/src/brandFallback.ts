/**
 * The picture a salon without photos gets: port of the old web's PhotoFallback (booqi-web SalonPhoto.tsx).
 * A name-seeded mesh "mood", a big translucent initial and a glass chip with the category icon; `compact`
 * is just the colour and the initial. Pure SVG in a data URI: deterministic, no network.
 */
import { GLYPHS, ICONS } from "./categoryGlyphs";

const RGB = { base: "244 241 255", 1: "216 204 255", 2: "255 194 207", 3: "255 217 161", 4: "157 196 255" } as const; // --mesh-*-rgb
const c = (k: keyof typeof RGB) => `rgb(${RGB[k].replace(/ /g, ",")})`;
const MOODS: [keyof typeof RGB, keyof typeof RGB, keyof typeof RGB][] = [[1, 2, 3], [2, 3, 1], [4, 1, 2], [3, 2, 4], [1, 4, 3]];
export const hash = (t: string) => { let h = 0; for (const ch of t) h = (h * 31 + ch.codePointAt(0)!) >>> 0; return h; };
const x = (s: string) => s.replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[ch]!);
const iconFor = (label: string) => GLYPHS[ICONS.find(([re]) => re.test(label))?.[1] ?? "sparkles-outline"] ?? GLYPHS["sparkles-outline"];
const cache = new Map<string, string>();
const FONT = "'Plus Jakarta Sans',system-ui,-apple-system,Segoe UI,sans-serif";

export function brandFallback(name?: string | null, compact = false, category?: string | null): string {
  const n = (name ?? "").trim();
  const key = `${compact ? "c" : "f"}|${n}|${compact ? "" : category ?? ""}`;
  const hit = cache.get(key); if (hit) return hit;
  const initial = Array.from(n)[0]?.toUpperCase() ?? "b";
  const h = hash(n), [a, b, cc] = MOODS[h % MOODS.length];
  const px = 15 + (h % 50), py = 10 + ((h >> 3) % 40);
  const W = 400, H = 300;
  const g = (id: string, k: keyof typeof RGB) => `<radialGradient id="${id}"><stop offset="0" stop-color="${c(k)}"/><stop offset=".65" stop-color="${c(k)}" stop-opacity="0"/><stop offset="1" stop-color="${c(k)}" stop-opacity="0"/></radialGradient>`;
  const el = (id: string, cx: number, cy: number, rx: number, ry: number) => `<ellipse cx="${cx}" cy="${cy}" rx="${rx / .65}" ry="${ry / .65}" fill="url(#${id})"/>`;
  const bg = `<defs>${g("a", a)}${g("b", b)}${g("c", cc)}</defs><rect width="${W}" height="${H}" fill="${c("base")}"/>${el("a", (px * W) / 100, (py * H) / 100, 0.6 * W, 0.7 * H)}${el("b", ((100 - px) * W) / 100, 0.9 * H, 0.55 * W, 0.65 * H)}${el("c", 0.95 * W, 0.1 * H, 0.4 * W, 0.5 * H)}`;
  const fg = compact
    ? `<text x="200" y="150" dy=".35em" text-anchor="middle" font-family="${FONT}" font-weight="700" font-size="120" fill="#1d1730" fill-opacity=".7">${x(initial)}</text>`
    : `<text x="380" y="292" text-anchor="end" font-family="${FONT}" font-weight="800" font-size="234" letter-spacing="-12" fill="#fff" fill-opacity=".6">${x(initial)}</text><rect x="16" y="240" width="44" height="44" rx="16" fill="#fff" fill-opacity=".7"/><g transform="translate(26 250) scale(.0469)" opacity=".8">${iconFor(category ?? "")}</g>`;
  const v = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid slice">${bg}${fg}</svg>`)}`;
  cache.set(key, v); return v;
}

/** Staff without an avatar: the same mood, compact (colour + initial). */
export const initialsFallback = (name?: string | null) => brandFallback(name, true);

/** True for the design-spec stock photos that live pages must never show as real data. */
export const isStock = (src: string | null | undefined) => !!src && /^(https?:\/\/[^/]+)?\/(img|mock)\/[^/]+\.jpe?g(\?|$)/i.test(src);

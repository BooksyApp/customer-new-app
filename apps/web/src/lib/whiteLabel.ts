/**
 * White-label: a salon's own domain (book.mysalon.az) serves that salon's booking page and nothing of the
 * marketplace. The edge (Caddy) only issues a certificate for a verified domain; this module is what the
 * middleware uses to turn a Host header into a salon, and what the layout uses to brand the page.
 */
import { apiFetch } from "./apiFetch";
export const WL_SLUG_HEADER = "x-wl-slug";
export const WL_NAME_HEADER = "x-wl-name";
export const WL_LOGO_HEADER = "x-wl-logo";
export const WL_COLOR_HEADER = "x-wl-color";

export type WhiteLabel = { slug: string; name: string; logoUrl: string | null; brandColor: string | null };

/** booqi's own hosts (and local development): everything else that reaches this app is a salon's domain. */
export function isMarketplaceHost(rawHost: string | null | undefined): boolean {
  const host = (rawHost ?? "").split(":")[0].trim().toLowerCase();
  if (!host || !host.includes(".")) return true; // localhost, docker service names
  if (/^[0-9.]+$/.test(host) || host.includes(":")) return true; // an IP address
  const extra = (process.env.NEXT_PUBLIC_MAIN_HOSTS ?? process.env.MAIN_HOSTS ?? "")
    .split(",")
    .map((h) => h.trim().toLowerCase())
    .filter(Boolean);
  const mains = ["getbooqi.tech", "booqi.az", "booqi.app", "hstgr.cloud", ...extra];
  return mains.some((m) => host === m || host.endsWith(`.${m}`));
}

type Hit = { at: number; value: WhiteLabel | null };
const cache = new Map<string, Hit>();
const TTL_HIT_MS = 60_000;
const TTL_MISS_MS = 20_000;

/** The salon behind a custom domain, or null. Cached for a minute so a page view is not an extra API call. */
export async function resolveWhiteLabel(host: string): Promise<WhiteLabel | null> {
  const key = host.split(":")[0].toLowerCase();
  const now = Date.now();
  const hit = cache.get(key);
  if (hit && now - hit.at < (hit.value ? TTL_HIT_MS : TTL_MISS_MS)) return hit.value;
  const base = process.env.API_INTERNAL_BASE || process.env.NEXT_PUBLIC_API_BASE;
  if (!base) return null;
  let value: WhiteLabel | null = null;
  try {
    const res = await apiFetch(`${base.replace(/\/+$/, "")}/api/public/white-label/resolve?host=${encodeURIComponent(key)}`, {
      cache: "no-store",
      signal: AbortSignal.timeout(1500),
    });
    if (res.ok) {
      const j = (await res.json()) as Partial<WhiteLabel>;
      if (typeof j.slug === "string" && j.slug) {
        value = {
          slug: j.slug,
          name: String(j.name ?? ""),
          logoUrl: typeof j.logoUrl === "string" && /^https:\/\/\S+$|^\/\S+$/.test(j.logoUrl) ? j.logoUrl : null,
          brandColor: typeof j.brandColor === "string" && /^#[0-9A-Fa-f]{6}$/.test(j.brandColor) ? j.brandColor : null,
        };
      }
    } else if (res.status !== 404) {
      return hit?.value ?? null; // an API hiccup is not "this domain is gone": keep serving what we knew
    }
  } catch {
    return hit?.value ?? null;
  }
  if (cache.size > 500) cache.clear();
  cache.set(key, { at: now, value });
  return value;
}

/** Pages a customer of a white-label salon may open: the salon itself and the account/legal pages around its booking. */
const ALLOWED = /^\/(signin|forgot-password|reset-password|activity|profile|legal|pay|forms|unsubscribe|embed|messages|support)(\/|$)/;

/** Where this path should go on a white-label host: null to serve it, else the salon page. */
export function whiteLabelRedirect(pathname: string, slug: string): string | null {
  const own = `/salon/${encodeURIComponent(slug)}`;
  if (pathname === own || pathname.startsWith(`${own}/`)) return null;
  if (ALLOWED.test(pathname)) return null;
  return own;
}

function hexToRgb(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

const mix = (c: [number, number, number], to: number, t: number) => c.map((v) => Math.round(v + (to - v) * t)).join(" ");

/** CSS overriding the brand tokens with the salon's colour; "" for no colour. The value is validated hex: safe in a style tag. */
export function brandCss(color: string | null): string {
  if (!color || !/^#[0-9A-Fa-f]{6}$/.test(color)) return "";
  const c = hexToRgb(color);
  return `:root{--primary-rgb:${c.join(" ")};--brand-rgb:${c.join(" ")};--brand-strong-rgb:${mix(c, 0, 0.18)};--brand-soft-rgb:${mix(c, 255, 0.92)};}`;
}

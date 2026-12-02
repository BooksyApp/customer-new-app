import { api, type PlatformSettings } from "./api";

/**
 * Runtime admin switches. ONE read of /api/public/platform shared by every caller: cached <= 60 s, re-read on tab focus /
 * visibility, after a backend FEATURE_DISABLED, last good value persisted in localStorage. A feature is ON only when
 * flags[key] === true; an absent key or a never-loaded value is OFF (hidden). `applyFlags` mirrors the state on <html data-off="...">
 * so CSS can hide every flagged control (see glue.css), including the static spec frames.
 */
export type Features = {
  onlinePayments: boolean; walletEnabled: boolean; flags: Record<string, boolean>; flag: (key: string) => boolean;
  customerSignupsOpen: boolean; announcement: string; webMaintenance: boolean; webMaintenanceMessage: string;
  supportEmail: string; supportWhatsapp: string; oauth: { google: boolean; apple: boolean };
};
/** Every admin key a customer surface reacts to; the CSS in glue.css hides by `html[data-off~=key]`. */
export const FLAG_KEYS = ["memberships", "packages", "recurring", "group_booking", "loyalty_cards", "gift_cards", "platform_referral", "waitlist", "dark_mode", "ilk100_home", "booqi_wallet"] as const;
const FEAT_TTL = 60_000;
const KEY = "booqi.platform.v1";
let raw: Partial<PlatformSettings> | null = null; let at = 0; let cache: Promise<Features> | null = null; let hydrated = false;
export const featureSubs = new Set<(f: Features) => void>();

export function makeFeatures(r: Partial<PlatformSettings> | null): Features {
  const flags: Record<string, boolean> = r?.flags && typeof r.flags === "object" ? r.flags : {};
  const s = (v: unknown) => (typeof v === "string" ? v.trim() : "");
  return {
    onlinePayments: r?.onlinePayments === true, walletEnabled: r?.walletEnabled === true || flags.booqi_wallet === true, flags, flag: (k) => flags[k] === true,
    customerSignupsOpen: r?.customerSignupsOpen === true, announcement: s(r?.announcement), webMaintenance: r?.webMaintenance === true, webMaintenanceMessage: s(r?.webMaintenanceMessage),
    supportEmail: s(r?.supportEmail), supportWhatsapp: s(r?.supportWhatsapp), oauth: { google: !!r?.oauth?.google, apple: !!r?.oauth?.apple },
  };
}
/** Off-list written on <html>: flag keys plus nopay / nosignup / nowallet / nomaint. */
export function offList(f: Features): string {
  const off: string[] = FLAG_KEYS.filter((k) => !f.flag(k));
  if (!f.onlinePayments) off.push("nopay");
  if (!f.customerSignupsOpen) off.push("nosignup");
  if (!f.walletEnabled) off.push("nowallet");
  return off.join(" ");
}
function apply(f: Features) {
  if (typeof document === "undefined") return;
  document.documentElement.setAttribute("data-off", offList(f));
  if (!f.flag("dark_mode")) document.body?.classList.remove("dk");
  else if (raw) { try { const t = localStorage.getItem("booqi.theme"); if (t === "dark" || (!t && matchMedia("(prefers-color-scheme: dark)").matches)) document.body.classList.add("dk"); } catch { /* none */ } }
}
function publish() { const f = makeFeatures(raw); apply(f); featureSubs.forEach((fn) => fn(f)); return f; }

export function platformFeatures(force = false): Promise<Features> {
  if (!force && cache && Date.now() - at < FEAT_TTL) return cache;
  at = Date.now();
  const p = (async () => {
    if (!hydrated && typeof localStorage !== "undefined") { hydrated = true; try { const v = localStorage.getItem(KEY); if (v && !raw) raw = JSON.parse(v); } catch { /* none */ } }
    try {
      const r = await api.platformStrict();
      if (r && typeof r === "object") { raw = r; try { localStorage.setItem(KEY, JSON.stringify(r)); } catch { /* private mode */ } }
    } catch { at = Date.now() - FEAT_TTL + 5_000; /* retry soon, keep the last good value */ }
    return publish();
  })();
  cache = p;
  return p;
}
export const onFeatureDisabled = () => { void platformFeatures(true); };
if (typeof document !== "undefined") {
  const again = () => { if (document.visibilityState === "visible") void platformFeatures(false); };
  document.addEventListener("visibilitychange", again);
  window.addEventListener("focus", again);
}
export const flagOn = (key: string) => platformFeatures().then((f) => f.flag(key));

type L = "az" | "en" | "ru";
export const SOON_TEXT: Record<"badge" | "feat" | "pay" | "promo", Record<L, string>> = {
  badge: { az: "Tezliklə", en: "Coming soon", ru: "Скоро" },
  feat: { az: "Bu funksiya tezliklə aktiv olacaq.", en: "This feature is coming soon.", ru: "Эта функция скоро будет доступна." },
  pay: { az: "Onlayn ödəniş tezliklə aktiv olacaq.", en: "Online payment is coming soon.", ru: "Онлайн-оплата скоро будет доступна." },
  promo: { az: "Reklam (önə çıxarma) tezliklə aktiv olacaq.", en: "Paid promotion is coming soon.", ru: "Платное продвижение скоро будет доступно." },
};
export function soonLocale(): L {
  try {
    const m = typeof document !== "undefined" ? document.cookie.match(/(?:^|; )NEXT_LOCALE=([^;]*)/)?.[1] : undefined;
    return m === "en" || m === "ru" ? m : "az";
  } catch { return "az"; }
}
export const soonText = (k: keyof typeof SOON_TEXT) => SOON_TEXT[k][soonLocale()];

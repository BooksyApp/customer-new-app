import { api } from "./api";

/**
 * Runtime admin switches ("Tezliklə" contract). One short-lived read of /api/public/platform, shared by every caller,
 * re-read after FEAT_TTL and when the tab becomes visible again — an admin flip applies without a rebuild.
 * Payments and wallet fail closed; a missing flag keeps the caller's default; `flags[k] === false` is off.
 */
export type Features = { onlinePayments: boolean; walletEnabled: boolean; flags: Record<string, boolean>; flag: (key: string, dflt?: boolean) => boolean };
const FEAT_TTL = 45_000;
let cache: { at: number; p: Promise<Features> } | null = null;

export function platformFeatures(force = false): Promise<Features> {
  if (!force && cache && Date.now() - cache.at < FEAT_TTL) return cache.p;
  const p = api.platform().then((s): Features => {
    const flags = s.flags && typeof s.flags === "object" ? s.flags : {};
    return { onlinePayments: s.onlinePayments === true, walletEnabled: s.walletEnabled === true, flags, flag: (k, d = true) => (flags[k] === false ? false : flags[k] === true ? true : d) };
  });
  cache = { at: Date.now(), p };
  return p;
}
if (typeof document !== "undefined") document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") cache = null; });

export const flagOn = (key: string, dflt = true) => platformFeatures().then((f) => f.flag(key, dflt));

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

/** The "Tezliklə" card for a whole page whose feature is switched off. */
export const soonCardHtml = (title: string) => `<div class="card" data-soon role="status" aria-disabled="true" style="padding:22px;opacity:.85"><span style="display:inline-block;margin-bottom:8px;padding:2px 10px;border-radius:999px;background:var(--vsoft);color:var(--vtext);font-size:12px;font-weight:800">${soonText("badge")}</span><div><b style="font-size:17px">${title}</b></div><div class="sm t-m" style="margin-top:6px">${soonText("feat")}</div></div>`;

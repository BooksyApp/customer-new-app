import { api } from "./api";

/**
 * Online payments (Stripe: gift cards, card setup, wallet top-up, pay online, deposits) are not live yet.
 * Same signal as the mobile app: /api/public/platform `onlinePayments`. Missing or failing = off.
 */
export const PAY_OFF = "Hələ aktiv deyil — onlayn ödəniş tezliklə";
export const PAY_OFF_NOTE = "Onlayn ödəniş hələ aktiv deyil. Hədiyyə kartını salonun özündən ala bilərsiniz.";

let cached: Promise<boolean> | null = null;
export function onlinePaymentsOn(): Promise<boolean> {
  cached ??= api.platform().then((p) => p.onlinePayments === true).catch(() => false);
  return cached;
}

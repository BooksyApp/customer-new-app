import { platformFeatures } from "./features";

/**
 * Online payments (Stripe: gift cards, card setup, wallet top-up, pay online, deposits) follow the admin switch.
 * Same signal as the mobile app: /api/public/platform `onlinePayments`. Missing or failing = off. Re-read at most every
 * 45s (see features.ts), so an admin flip applies without a reload or rebuild.
 */
export const PAY_OFF = "Hələ aktiv deyil — onlayn ödəniş tezliklə";
export const PAY_OFF_NOTE = "Onlayn ödəniş hələ aktiv deyil. Hədiyyə kartını salonun özündən ala bilərsiniz.";

export function onlinePaymentsOn(): Promise<boolean> {
  return platformFeatures().then((f) => f.onlinePayments).catch(() => false);
}
/** Buying a gift card online needs the payment switch AND flags.gift_cards (admin: off = Tezliklə). */
export function giftBuyOn(): Promise<boolean> {
  return platformFeatures().then((f) => f.onlinePayments && f.flag("gift_cards", true)).catch(() => false);
}

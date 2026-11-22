"use client";

import { isLocale, LOCALE_COOKIE } from "@/i18n/config";

import { accountApi } from "./api-account";
import { TOKEN_KEY } from "./sessionStore";

/**
 * Account emails (password reset and the like) are written in the account's language, and the
 * server only knows it if we tell it — without this every customer got them in English.
 * Called on sign-in and when the language is switched; best effort, never blocks the UI.
 */
export function syncPreferredLocale(locale?: string, token?: string | null) {
  try {
    const t = token ?? localStorage.getItem(TOKEN_KEY);
    const l = locale ?? document.cookie.match(new RegExp(`(?:^|; )${LOCALE_COOKIE}=([^;]*)`))?.[1];
    if (!t || !isLocale(l)) return;
    accountApi.updateProfile(t, { preferredLocale: l }).catch(() => {});
  } catch {
    /* storage blocked: nothing to sync */
  }
}

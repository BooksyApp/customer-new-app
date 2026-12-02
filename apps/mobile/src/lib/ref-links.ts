import { useEffect } from 'react';
import * as Linking from 'expo-linking';
import { getSession } from './session';
import { platformFeatures, referral } from './api-account';
import { refFromUrl, saveRef } from './referral';

let mine: { tk: string; code: string } | null = null;
/** The signed-in user's own referral code (cached per session), or null when signed out / unreachable. */
export async function myRefCode(): Promise<string | null> {
  const s = getSession(); if (!s) return null;
  if (!(await platformFeatures()).flag('platform_referral')) return null; // admin switch off: share links carry no referral code
  if (mine?.tk === s.token) return mine.code;
  try { const r = await referral(s.token); if (r.code) { mine = { tk: s.token, code: r.code }; return r.code; } } catch {}
  return null;
}

/** booqi://invite?ref=, booqi://salon/<id>?ref=, https://getbooqi.tech/{invite,salon,r}: remember the code until sign-up. A signed-in user ignores it. */
export function useRefLinks() {
  useEffect(() => {
    const take = (url: string | null) => { const c = refFromUrl(url); if (c && !getSession()) saveRef(c); };
    Linking.getInitialURL().then(take).catch(() => {});
    const sub = Linking.addEventListener('url', (e) => take(e.url));
    return () => sub.remove();
  }, []);
}

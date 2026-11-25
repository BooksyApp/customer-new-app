import AsyncStorage from '@react-native-async-storage/async-storage';

const K = 'booqi.ref';
const CODE = /^[A-Za-z0-9_-]{3,40}$/;
export const SITE = 'https://getbooqi.tech';

/** The ref code in any booqi link: ?ref=CODE, or the /r/CODE share path. */
export function refFromUrl(url: string | null | undefined): string | null {
  if (!url) return null;
  const q = /[?&]ref=([^&#]+)/.exec(url)?.[1];
  const path = /\/r\/([^/?#]+)/.exec(url)?.[1];
  const c = decodeURIComponent(q ?? path ?? '').trim();
  return CODE.test(c) ? c.toUpperCase() : null;
}
export const saveRef = (c: string) => AsyncStorage.setItem(K, c).catch(() => {});
export const getRef = async () => { try { return await AsyncStorage.getItem(K); } catch { return null; } };
export const clearRef = () => AsyncStorage.removeItem(K).catch(() => {});

export const inviteUrl = (code: string) => `${SITE}/invite?ref=${encodeURIComponent(code)}`;
export const salonUrl = (idOrSlug: string, code?: string | null) => `${SITE}/salon/${encodeURIComponent(idOrSlug)}${code ? `?ref=${encodeURIComponent(code)}` : ''}`;

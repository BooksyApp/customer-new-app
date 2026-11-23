import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';
import { API_BASE } from './config';
import { apiFetch } from './platform';

const K = { token: 'booqi.token', refresh: 'booqi.refresh', name: 'booqi.name', email: 'booqi.email' };
const mem: Record<string, string | null> = {};
async function get(k: string) { try { return Platform.OS === 'web' ? localStorage.getItem(k) : await SecureStore.getItemAsync(k); } catch { return null; } }
async function set(k: string, v: string | null) {
  mem[k] = v;
  try {
    if (Platform.OS === 'web') { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v); return; }
    v == null ? await SecureStore.deleteItemAsync(k) : await SecureStore.setItemAsync(k, v);
  } catch {}
}
export type Session = { token: string; refresh?: string; name: string; email: string };
const listeners = new Set<(s: Session | null) => void>();
let current: Session | null = null;
let ready = false;
/** False until the stored token has been read once; screens show a skeleton, never the signed-out state, until then. */
export const isSessionReady = () => ready;
export const onSession = (f: (s: Session | null) => void) => { listeners.add(f); return () => { listeners.delete(f); }; };
export const getSession = () => current;
export async function loadSession() {
  const token = await get(K.token);
  current = token ? { token, refresh: (await get(K.refresh)) ?? undefined, name: (await get(K.name)) ?? '', email: (await get(K.email)) ?? '' } : null;
  ready = true;
  listeners.forEach((f) => f(current));
  return current;
}
export async function saveSession(s: Session) {
  current = s;
  await Promise.all([set(K.token, s.token), set(K.refresh, s.refresh ?? null), set(K.name, s.name), set(K.email, s.email)]);
  listeners.forEach((f) => f(current));
}
export async function clearSession() {
  current = null;
  await Promise.all(Object.values(K).map((k) => set(k, null)));
  listeners.forEach((f) => f(null));
}
let renewing: Promise<string | null> | null = null;
/** One renewal at a time (the server rotates the refresh token). */
export function renewSession(): Promise<string | null> {
  if (renewing) return renewing;
  const rt = current?.refresh;
  if (!rt) { clearSession(); return Promise.resolve(null); }
  renewing = apiFetch(`${API_BASE}/api/auth/refresh`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ refreshToken: rt }) })
    .then(async (r) => {
      if (!r.ok) { await clearSession(); return null; }
      const d = await r.json();
      if (!d?.accessToken) { await clearSession(); return null; }
      await saveSession({ ...current!, token: d.accessToken, refresh: d.refreshToken ?? rt });
      return d.accessToken as string;
    })
    .catch(() => null)
    .finally(() => { renewing = null; });
  return renewing;
}

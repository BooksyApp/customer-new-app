import Constants from 'expo-constants';
import { useCallback, useEffect, useState } from 'react';
import { AppState, Linking, Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { askWithIntro } from '@/components/PermissionIntro';
import { loadNotifications } from '@/lib/permissions';
import { ApiError, request } from '@/lib/api';
import { clearSession, getSession } from '@/lib/session';

export { loadNotifications };
type N = NonNullable<ReturnType<typeof loadNotifications>>;

/** Native push exists only in a real build on a phone: not on web, not in Expo Go. */
const supported = () => Platform.OS !== 'web' && Constants.appOwnership !== 'expo';

/** Android channels: bookings (also reminders), messages, general. */
async function setupChannels(Notifications: N) {
  if (Platform.OS !== 'android') return;
  const mk = (id: string, name: string, importance: number) => Notifications.setNotificationChannelAsync(id, { name, importance, sound: 'default', vibrationPattern: [0, 250, 250, 250] });
  await mk('bookings', 'Rezervlər', Notifications.AndroidImportance.HIGH);
  await mk('messages', 'Mesajlar', Notifications.AndroidImportance.HIGH);
  await mk('general', 'Ümumi', Notifications.AndroidImportance.DEFAULT);
}

const TOKEN_KEY = 'booqi.pushToken';
const REG_KEY = 'booqi.pushReg';
const ASKED = 'booqi.pushAsked';
const BACKOFF_MS = [5_000, 30_000, 300_000]; // at most 3 attempts, then give up until the next app start
const store = {
  get: (k: string) => AsyncStorage.getItem(k).catch(() => null),
  set: (k: string, v: string) => AsyncStorage.setItem(k, v).catch(() => {}),
  del: (k: string) => AsyncStorage.removeItem(k).catch(() => {}),
};

/** Module-level state: one registration at a time, never a retry storm. */
let activeUser: string | null = null;
let inFlight = false;
let halted = false; // 400/401/403/429 or retries exhausted: no more attempts this app run
let retryTimer: ReturnType<typeof setTimeout> | null = null;
let tokenSub: { remove: () => void } | null = null;

function stopRetries() { if (retryTimer) { clearTimeout(retryTimer); retryTimer = null; } }

/** One registration pass for the active user: skips an unchanged (user, token) pair; retries only on network/5xx. */
async function registerOnce(attempt: number): Promise<void> {
  const userId = activeUser;
  if (!userId || inFlight || halted) return;
  const Notifications = loadNotifications();
  const session = getSession();
  if (!Notifications || !session) return;
  inFlight = true;
  try {
    await setupChannels(Notifications);
    const token = await Notifications.getDevicePushTokenAsync();
    const value = typeof token.data === 'string' ? token.data : JSON.stringify(token.data);
    const key = `${userId}|${value}`;
    if ((await store.get(REG_KEY)) === key) return; // already registered for this person and token
    await request('/api/notifications/device-tokens', 'POST', { token: value, platform: Platform.OS === 'ios' ? 'IOS' : 'ANDROID', app: 'CUSTOMER' }, session.token);
    await store.set(TOKEN_KEY, value);
    await store.set(REG_KEY, key);
  } catch (e) {
    const status = e instanceof ApiError ? e.status : 0;
    // Auth / rate-limit / validation answers are never retried; the session renewal owns 401.
    if (status === 401 || status === 403 || status === 429 || status === 400) { halted = true; return; }
    if (attempt + 1 >= BACKOFF_MS.length) { halted = true; return; }
    stopRetries();
    retryTimer = setTimeout(() => { retryTimer = null; if (activeUser === userId) void registerOnce(attempt + 1); }, BACKOFF_MS[attempt]);
  } finally {
    inFlight = false;
  }
}

function attachListener(Notifications: N) {
  if (tokenSub) return;
  // A rotated token re-registers through the same guarded path (unchanged token = no request).
  tokenSub = Notifications.addPushTokenListener(() => { void registerOnce(0); });
}

/** Explicit opt-in (settings row / intro sheet): the OS prompt follows a choice the user just made. */
export async function enablePush(userKey?: string | null): Promise<boolean> {
  if (!supported()) return false;
  try {
    const Notifications = loadNotifications();
    if (!Notifications) return false;
    const existing = await Notifications.getPermissionsAsync();
    let granted = existing.granted;
    if (!granted && existing.canAskAgain) granted = (await Notifications.requestPermissionsAsync()).granted;
    if (!granted) return false;
    if (userKey) { activeUser = userKey; halted = false; await registerOnce(0); attachListener(Notifications); }
    return true;
  } catch {
    return false;
  }
}

/** Sign-out: this phone stops receiving the signed-out person's alerts. Call BEFORE the session is cleared (needs the bearer token). */
export async function unregisterPush(): Promise<void> {
  stopRetries();
  try { tokenSub?.remove(); } catch { /* ignore */ }
  tokenSub = null;
  activeUser = null; halted = false; inFlight = false;
  try {
    const tok = await store.get(TOKEN_KEY);
    await store.del(REG_KEY);
    const s = getSession();
    if (tok && s) { await store.del(TOKEN_KEY); await request<void>(`/api/notifications/device-tokens?token=${encodeURIComponent(tok)}`, 'DELETE', undefined, s.token); }
  } catch { /* offline: the server drops dead tokens on its own */ }
}

/** User-initiated sign-out: drop this phone's token while the bearer token still works (3 s cap), then clear the session. */
export async function signOut(): Promise<void> {
  await Promise.race([unregisterPush(), new Promise<void>((r) => setTimeout(r, 3000))]);
  await clearSession();
}

/** Signed-in app start: registers silently when permission is already granted. Never prompts. */
export async function registerIfGranted(userKey: string): Promise<void> {
  if (!supported()) return;
  if (activeUser !== userKey) { activeUser = userKey; halted = false; stopRetries(); }
  try {
    const Notifications = loadNotifications();
    if (!Notifications) return;
    const p = await Notifications.getPermissionsAsync();
    if (p.granted) { attachListener(Notifications); await registerOnce(0); }
  } catch { /* push is best effort */ }
}

/** Right after a fresh sign-in / sign-up: our Azerbaijani sheet first, then the OS prompt, once ever. */
export async function askPushOnce(userKey: string): Promise<void> {
  if (!supported()) return;
  try {
    const Notifications = loadNotifications();
    if (!Notifications) return;
    const p = await Notifications.getPermissionsAsync();
    if (p.granted) { await registerIfGranted(userKey); return; }
    if (!p.canAskAgain || (await store.get(ASKED))) return;
    await store.set(ASKED, '1');
    if ((await askWithIntro('push')).result === 'granted') await enablePush(userKey);
  } catch { /* push is best effort */ }
}

/** Where a tapped notification goes. */
export function routeOf(data: unknown): string {
  const d = data && typeof data === 'object' ? (data as Record<string, unknown>) : {};
  const id = (v: unknown) => (typeof v === 'string' || typeof v === 'number' ? String(v) : null);
  if (typeof d.route === 'string' && d.route.startsWith('/') && !d.route.startsWith('//')) return d.route;
  const booking = id(d.bookingId); if (booking) return `/booking/${encodeURIComponent(booking)}`;
  const conv = id(d.conversationId); if (conv) return `/account/chat?c=${encodeURIComponent(conv)}`;
  return '/account/notifications';
}

/** Live notification permission for settings rows: granted shows on; undetermined asks; denied for good opens Settings. */
export type PushPerm = 'checking' | 'granted' | 'ask' | 'settings' | 'unavailable';
export function usePushPerm(userKey?: string | null): { perm: PushPerm; enable: () => Promise<boolean> } {
  const [perm, setPerm] = useState<PushPerm>('checking');
  const refresh = useCallback(async () => {
    if (!supported()) { setPerm('unavailable'); return; }
    try {
      const Notifications = loadNotifications();
      if (!Notifications) { setPerm('unavailable'); return; }
      const p = await Notifications.getPermissionsAsync();
      setPerm(p.granted ? 'granted' : p.canAskAgain ? 'ask' : 'settings');
    } catch { setPerm('unavailable'); }
  }, []);
  useEffect(() => {
    void refresh();
    const sub = AppState.addEventListener('change', (st) => { if (st === 'active') void refresh(); });
    return () => sub.remove();
  }, [refresh]);
  const enable = useCallback(async () => {
    if (perm === 'settings') { Linking.openSettings().catch(() => {}); return false; }
    const ok = await enablePush(userKey);
    await refresh();
    return ok;
  }, [perm, userKey, refresh]);
  return { perm, enable };
}

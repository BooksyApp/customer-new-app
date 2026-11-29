import { useCallback, useEffect, useRef } from 'react';
import { AppState } from 'react-native';
import { useFocusEffect } from 'expo-router';

/**
 * One place that says "this data changed on the server, show it again".
 * Mutations (book, cancel, reschedule, block...) and push notifications call invalidate(); every screen that shows that data
 * reloads through useLive(): at once when it is on screen, else the next time it is focused. The app coming back to the
 * foreground invalidates everything, so a booking the salon confirmed while the phone was locked shows without a pull.
 * There is no customer realtime socket for bookings (the server only pushes to the salon panel), so screens that show booking
 * status may also ask for a light poll that runs only while they are focused and the app is active.
 */
/** 'blocks' fires only after a block/unblock reached the server (not on app foreground), for screens that must not reload otherwise. */
export type Topic = 'bookings' | 'notifications' | 'chat' | 'feed' | 'blocks';
const ALL: Topic[] = ['bookings', 'notifications', 'chat', 'feed'];
const subs = new Set<(t: Set<Topic>) => void>();

export function invalidate(...topics: Topic[]) {
  const set = new Set<Topic>(topics.length ? topics : ALL);
  subs.forEach((f) => { try { f(set); } catch { /* one screen must not stop the rest */ } });
}

/** Non-screen listeners (stores) that refresh themselves on invalidation. */
export function onInvalidate(f: (t: Set<Topic>) => void) { subs.add(f); return () => { subs.delete(f); }; }

let appActive = AppState.currentState === 'active';
AppState.addEventListener('change', (st) => {
  const was = appActive; appActive = st === 'active';
  if (appActive && !was) invalidate();
});

/** Topics a push notification's data touches (booking status, a salon message, an inbox item). */
export function topicsOfPush(data: unknown): Topic[] {
  const d = data && typeof data === 'object' ? (data as Record<string, unknown>) : {};
  const out: Topic[] = ['notifications'];
  const route = typeof d.route === 'string' ? d.route : '';
  const type = typeof d.type === 'string' ? d.type.toUpperCase() : '';
  if (d.bookingId != null || route.startsWith('/booking') || route.startsWith('/(tabs)/bookings') || /BOOK|APPOINT|VISIT|RESCHED|CANCEL|CONFIRM/.test(type)) out.push('bookings');
  if (d.conversationId != null || route.startsWith('/account/chat') || /MESSAGE|CHAT/.test(type)) out.push('chat');
  return out;
}

type Opts = { /** Reload every N ms while this screen is focused and the app is active (status screens only; keep it >= 30 s). */ poll?: number };

/**
 * Keeps a screen's data fresh: reloads on invalidation of its topics, on focus after it was left, and on app foreground.
 * `reload` should refetch quietly (keep showing the old data while the new one loads).
 */
export function useLive(topics: Topic[], reload: () => unknown, opts: Opts = {}) {
  const fn = useRef(reload); fn.current = reload;
  const focused = useRef(false);
  const dirty = useRef(false);
  const last = useRef(Date.now());
  const key = topics.join(',');
  const run = useCallback(() => { dirty.current = false; last.current = Date.now(); try { void fn.current(); } catch { /* ignore */ } }, []);

  useEffect(() => {
    const mine = key.split(',') as Topic[];
    const f = (t: Set<Topic>) => {
      if (!mine.some((x) => t.has(x))) return;
      if (focused.current && appActive) run(); else dirty.current = true;
    };
    subs.add(f);
    return () => { subs.delete(f); };
  }, [key, run]);

  useFocusEffect(useCallback(() => {
    // Back on this screen: reload when something changed meanwhile, or when the data is older than 30 s.
    if (focused.current === false && (dirty.current || Date.now() - last.current > 30_000)) run();
    focused.current = true;
    let timer: ReturnType<typeof setInterval> | undefined;
    if (opts.poll) timer = setInterval(() => { if (appActive) run(); }, Math.max(30_000, opts.poll));
    return () => { focused.current = false; if (timer) clearInterval(timer); };
  }, [run, opts.poll]));
}

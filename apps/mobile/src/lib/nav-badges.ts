import { useSyncExternalStore } from 'react';

/** Tiny external store for tab-bar badges (no context re-renders of the whole tree). */
type S = { bookings: number; me: number; notif: number; looksNew: boolean };
let state: S = { bookings: 0, me: 0, notif: 0, looksNew: false };
const subs = new Set<() => void>();
export function setNavBadges(p: Partial<S>) {
  const next = { ...state, ...p };
  if (next.bookings === state.bookings && next.me === state.me && next.notif === state.notif && next.looksNew === state.looksNew) return;
  state = next; subs.forEach((f) => f());
}
export const useNavBadges = () => useSyncExternalStore((f) => { subs.add(f); return () => { subs.delete(f); }; }, () => state, () => state);

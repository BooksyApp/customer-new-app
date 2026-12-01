import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as StoreReview from 'expo-store-review';

/**
 * Native "rate this app" prompt (SKStoreReviewController / Google in-app review), Apple-guideline safe:
 * - only after real value: the first time a visit is seen COMPLETED, or after the 2nd successful booking;
 * - only on success paths (callers hook into resolved requests / the success screen), never after an error;
 * - at most once per 120 days per install (the OS also caps it at 3/year and may show nothing);
 * - no custom "do you like us?" pre-prompt (review gating is forbidden) — the system sheet is the only UI;
 * - no-op on web and with mock data.
 */
const KEY = 'booqi.rate.v1';
const GAP = 120 * 86_400_000;
const CREATED_AT = 2;
const DELAY = 1500;

type State = { created: number; sawCompleted: boolean; lastAsked: number };
const EMPTY: State = { created: 0, sawCompleted: false, lastAsked: 0 };

const off = () => Platform.OS === 'web' || process.env.EXPO_PUBLIC_USE_MOCKS === '1';

async function load(): Promise<State> {
  try { const raw = await AsyncStorage.getItem(KEY); if (raw) return { ...EMPTY, ...(JSON.parse(raw) as Partial<State>) }; } catch { /* default */ }
  return { ...EMPTY };
}
const save = (s: State) => AsyncStorage.setItem(KEY, JSON.stringify(s)).catch(() => {});

let chain: Promise<void> = Promise.resolve();
const queue = (f: () => Promise<void>): Promise<void> => {
  if (off()) return Promise.resolve();
  chain = chain.then(f).catch(() => {});
  return chain;
};

async function ask(s: State): Promise<void> {
  if (Date.now() - s.lastAsked < GAP) return;
  if (!(await StoreReview.isAvailableAsync()) || !(await StoreReview.hasAction())) return;
  s.lastAsked = Date.now();
  await save(s);
  setTimeout(() => { StoreReview.requestReview().catch(() => {}); }, DELAY);
}

/** A booking was created successfully (confirm screen, after the API resolved). Counts only. */
export const noteBookingCreated = () => queue(async () => { const s = await load(); s.created += 1; await save(s); });

/** Success screen → "Rezervlərimə bax": after the 2nd successful booking, ask ~1.5 s after navigation. */
export const afterBookingSuccess = () => queue(async () => { const s = await load(); if (s.created >= CREATED_AT) await ask(s); });

/** Bookings list loaded successfully: the first time a visit is COMPLETED, ask. */
export const noteVisits = (rows: { status?: string | null }[] | null | undefined) => {
  if (!rows?.some((r) => String(r.status ?? '').toUpperCase() === 'COMPLETED')) return Promise.resolve();
  return queue(async () => {
    const s = await load();
    if (s.sawCompleted) return;
    s.sawCompleted = true;
    await save(s);
    await ask(s);
  });
};

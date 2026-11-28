"use client";

import { useEffect, useState } from "react";

import { api, assetUrl } from "./api";
import { accountApi } from "./api-account";
import { messagingApi } from "./api-messaging";

export type AccountSummary = {
  /** false until the first answer; the shell shows placeholders, never sample numbers. */
  loaded: boolean;
  fullName: string;
  photoUrl: string | null;
  /** null = could not be read (the stat is hidden rather than guessed). */
  bookings: number | null;
  salons: number | null;
  saved: number | null;
  gifts: number | null;
  unread: number | null;
};

const EMPTY: AccountSummary = { loaded: false, fullName: "", photoUrl: null, bookings: null, salons: null, saved: null, gifts: null, unread: null };
const cache = new Map<string, AccountSummary>();
const waiting = new Map<string, Promise<AccountSummary>>();
const listeners = new Set<() => void>();

const ok = <T,>(p: Promise<T>) => p.then((v) => v as T | null, () => null);

function load(token: string): Promise<AccountSummary> {
  let p = waiting.get(token);
  if (!p) {
    p = Promise.all([ok(accountApi.profile(token)), ok(api.myBookings(token)), ok(api.savedSalons(token)), ok(api.myWallet(token)), ok(messagingApi.unread(token))]).then(([prof, books, ids, wal, unread]) => {
      const s: AccountSummary = {
        loaded: true,
        fullName: prof?.fullName ?? "",
        photoUrl: assetUrl(prof?.photoUrl ?? null),
        bookings: books ? books.length : null,
        salons: books ? new Set(books.map((b) => String(b.companyId))).size : null,
        saved: ids ? ids.length : null,
        gifts: wal ? (wal.giftCards ?? []).filter((g) => (g.balance ?? 0) > 0).length : null,
        unread: unread ? unread.unread : null,
      };
      cache.set(token, s); waiting.delete(token); listeners.forEach((l) => l());
      return s;
    });
    waiting.set(token, p);
  }
  return p;
}

/** Refresh after a change that moves a number (e.g. a salon was unsaved). */
export function refreshAccountSummary(token: string) { cache.delete(token); void load(token); }

/** The numbers and profile every /me page shows in the same sidebar. One shared fetch per token; later pages reuse it and refresh quietly. */
export function useAccountSummary(token: string | null): AccountSummary {
  const [s, setS] = useState<AccountSummary>(() => (token && cache.get(token)) || EMPTY);
  useEffect(() => {
    if (!token) { setS(EMPTY); return; }
    const sync = () => setS(cache.get(token) ?? EMPTY);
    sync();
    listeners.add(sync);
    void load(token);
    return () => { listeners.delete(sync); };
  }, [token]);
  return s;
}

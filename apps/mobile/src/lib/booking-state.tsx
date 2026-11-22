import React, { createContext, useCallback, useContext, useMemo, useState } from 'react';
import type { BookService, SalonBook } from './api-booking';

export type BookSelection = { salonId: string | null; salon: SalonBook | null; services: BookService[]; staffId: string | null; staffName: string | null; date: string | null; time: string | null };
const EMPTY: BookSelection = { salonId: null, salon: null, services: [], staffId: null, staffName: null, date: null, time: null };
type Ctx = BookSelection & { start: (salonId: string) => void; patch: (p: Partial<BookSelection>) => void; reset: () => void };
const Noop = () => {};
const BookingCtx = createContext<Ctx>({ ...EMPTY, start: Noop, patch: Noop, reset: Noop });

/** Selection for one booking attempt. Lives in app/book/_layout.tsx, so it survives every /book step. */
export function BookingProvider({ children }: { children: React.ReactNode }) {
  const [s, setS] = useState<BookSelection>(EMPTY);
  const start = useCallback((salonId: string) => setS((cur) => (cur.salonId === salonId ? cur : { ...EMPTY, salonId })), []);
  const patch = useCallback((p: Partial<BookSelection>) => setS((cur) => ({ ...cur, ...p })), []);
  const reset = useCallback(() => setS(EMPTY), []);
  const value = useMemo(() => ({ ...s, start, patch, reset }), [s, start, patch, reset]);
  return <BookingCtx.Provider value={value}>{children}</BookingCtx.Provider>;
}
export const useBooking = () => useContext(BookingCtx);

import React, { createContext, useCallback, useContext, useMemo, useState } from 'react';
import type { BasketSlot, BookService, SalonBook } from './api-booking';

/** Master the customer picked for one service; a missing key (or null) means "any master". */
export type StaffPick = { id: string; name: string } | null;
/** staffByService: per-service master. slot: the chosen chain from basket/slots (per-service master, start and end), null until a time is picked. */
export type BookSelection = { salonId: string | null; salon: SalonBook | null; services: BookService[]; staffByService: Record<string, StaffPick>; date: string | null; time: string | null; slot: BasketSlot | null;
  /** Answers to the services' booking questions: serviceId -> question text -> answer. Kept here so a sign-in round trip does not lose them. */
  answers: Record<string, Record<string, string>> };
const EMPTY: BookSelection = { salonId: null, salon: null, services: [], staffByService: {}, date: null, time: null, slot: null, answers: {} };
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

import { ApiError, assetUrl, num, request, str } from './api';
import { mockBookings, mockCreate, mockEta, mockSalon, mockSlots } from './mocks-booking';

export { ApiError };
const MOCK = process.env.EXPO_PUBLIC_USE_MOCKS === '1';

export type BookService = { id: string; name: string; price: number | null; durationMinutes: number; category: string | null; photoUrl: string | null };
export type BookStaff = { id: string; name: string; avatarUrl: string | null; rating: number | null; reviewCount: number; serviceIds: string[] };
export type SalonBook = {
  id: string; name: string; address: string | null; coverUrl: string | null; logoUrl: string | null; rating: number | null; reviewCount: number;
  currency: string | null; services: BookService[]; staff: BookStaff[];
};
/** One bookable chain. Every item carries its own master and its own start / end (parallel chains start together). */
export type BasketSlotItem = { serviceId: string; staffId: string | null; staffName: string | null; startTime?: string; endTime?: string };
export type BasketSlot = { startTime: string; endTime: string; items: BasketSlotItem[] };
export type Booking = {
  id: string; salonId: string; salonName: string; serviceName: string; staffName: string | null; date: string; time: string; endTime: string;
  status: string; price: number | null; currency: string | null; coverUrl: string | null; address: string | null; lateMinutes: number | null; cancelledBy: string | null;
  serviceId?: string | null; staffId?: string | null;
  /** Rows of one multi-service visit share this id (the cart makes one booking per service). */
  visitId?: string | null;
};

const hm = (v: unknown) => String(v ?? '').slice(0, 5);

export async function salonProfile(id: string): Promise<SalonBook | null> {
  if (MOCK) return mockSalon;
  const r = await request<any>(`/api/public/studios/${encodeURIComponent(id)}`).catch(() => null);
  if (!r) return null;
  const services: BookService[] = (Array.isArray(r.services) ? r.services : []).map((s: any) => ({
    id: String(s.id), name: String(s.name ?? ''), price: num(s.price), durationMinutes: num(s.durationMinutes) ?? 0, category: str(s.category), photoUrl: assetUrl(str(s.photoUrl)) ?? null,
  }));
  const staff: BookStaff[] = (Array.isArray(r.staff) ? r.staff : []).map((p: any) => ({
    id: String(p.id), name: String(p.fullName ?? p.name ?? ''), avatarUrl: assetUrl(str(p.avatarUrl)) ?? null, rating: num(p.rating),
    reviewCount: typeof p.reviewCount === 'number' ? p.reviewCount : 0, serviceIds: Array.isArray(p.serviceIds) ? p.serviceIds.map(String) : [],
  }));
  return {
    id: String(r.id ?? id), name: String(r.name ?? ''), address: str(r.businessAddress) ?? str(r.address), coverUrl: assetUrl(str(r.coverImageUrl)) ?? null,
    logoUrl: assetUrl(str(r.logoUrl)) ?? null, rating: num(r.ratingAverage), reviewCount: typeof r.reviewCount === 'number' ? r.reviewCount : 0,
    currency: str(r.currency), services, staff,
  };
}

type SlotItems = { serviceId: string; staffId: string | null }[];
const itemsKeyOf = (items: SlotItems) => items.map((i) => `${i.serviceId}:${i.staffId ?? ''}`).join(',');
const parseSlots = (raw: any): BasketSlot[] => (Array.isArray(raw) ? raw : []).map((sl: any) => ({
  startTime: hm(sl.startTime), endTime: hm(sl.endTime),
  items: (Array.isArray(sl.items) ? sl.items : []).map((i: any) => ({ serviceId: String(i.serviceId), staffId: i.staffId != null ? String(i.staffId) : null, staffName: str(i.staffName), startTime: i.startTime ? hm(i.startTime) : undefined, endTime: i.endTime ? hm(i.endTime) : undefined })),
}));

/** One in-memory cache for every day of a basket: key salon|items|date, ~60 s. Changing the date never refetches a cached day. */
const SLOT_TTL = 60_000;
const dayCache = new Map<string, { at: number; slots: BasketSlot[] }>();
const inflight = new Map<string, Promise<unknown>>();
const dayKey = (salonId: string, items: SlotItems, date: string) => `${salonId}|${itemsKeyOf(items)}|${date}`;
export const cachedDay = (salonId: string, items: SlotItems, date: string): BasketSlot[] | undefined => {
  const hit = dayCache.get(dayKey(salonId, items, date));
  return hit && Date.now() - hit.at < SLOT_TTL ? hit.slots : undefined;
};
const putDay = (salonId: string, items: SlotItems, date: string, slots: BasketSlot[]) => { dayCache.set(dayKey(salonId, items, date), { at: Date.now(), slots }); };
/** After a booking is created or a 409: whatever was cached is stale. */
export const clearSlotCache = () => { dayCache.clear(); inflight.clear(); };
const once = <T,>(key: string, run: () => Promise<T>): Promise<T> => {
  const cur = inflight.get(key) as Promise<T> | undefined;
  if (cur) return cur;
  const p = run().finally(() => { if (inflight.get(key) === p) inflight.delete(key); });
  inflight.set(key, p);
  return p;
};

/** Bookable start times on one date for the chosen services (uncached). Empty on failure. */
export async function basketSlots(salonId: string, date: string, items: SlotItems): Promise<BasketSlot[]> {
  if (MOCK) return mockSlots(date);
  const r = await request<any>(`/api/public/studios/${encodeURIComponent(salonId)}/basket/slots`, 'POST', { date, items }).catch(() => null);
  return parseSlots(r?.slots);
}
/** One day through the cache; concurrent callers share one request. Failures are not cached. */
export function basketDay(salonId: string, date: string, items: SlotItems): Promise<BasketSlot[]> {
  const hit = cachedDay(salonId, items, date);
  if (hit) return Promise.resolve(hit);
  return once(`d|${dayKey(salonId, items, date)}`, async () => {
    if (MOCK) return mockSlots(date);
    const r = await request<any>(`/api/public/studios/${encodeURIComponent(salonId)}/basket/slots`, 'POST', { date, items });
    const slots = parseSlots(r?.slots); putDay(salonId, items, date, slots); return slots;
  }).catch(() => [] as BasketSlot[]);
}

let rangeSupported = true;
const addDays = (iso: string, n: number) => { const d = new Date(`${iso}T12:00:00`); d.setDate(d.getDate() + n); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
/**
 * Slots for `days` days from `from` in one request (POST .../basket/slots/range). An old server (404 / 405) falls back to per-day requests,
 * three at a time, `first` date first. `onDay` fires as each day lands, so the selected day shows without waiting for the strip.
 */
export function basketSlotsRange(salonId: string, from: string, days: number, items: SlotItems, onDay?: (date: string, slots: BasketSlot[]) => void, first?: string): Promise<void> {
  const dates = Array.from({ length: days }, (_, i) => addDays(from, i));
  const todo = dates.filter((d) => { const hit = cachedDay(salonId, items, d); if (hit) { onDay?.(d, hit); return false; } return true; });
  if (!todo.length) return Promise.resolve();
  const perDay = async () => {
    const order = first && todo.includes(first) ? [first, ...todo.filter((d) => d !== first)] : todo;
    let next = 0;
    await Promise.all(Array.from({ length: Math.min(3, order.length) }, async () => {
      while (next < order.length) { const d = order[next++]; onDay?.(d, await basketDay(salonId, d, items)); }
    }));
  };
  if (MOCK || !rangeSupported) return perDay();
  return once(`r|${dayKey(salonId, items, from)}|${days}`, async () => {
    try {
      const r = await request<any>(`/api/public/studios/${encodeURIComponent(salonId)}/basket/slots/range`, 'POST', { from, days, items });
      const rows: any[] = Array.isArray(r?.days) ? r.days : [];
      if (!rows.length) throw new ApiError('empty range', 404);
      for (const row of rows) { const d = String(row.date ?? '').slice(0, 10); if (!d) continue; const slots = parseSlots(row.slots); putDay(salonId, items, d, slots); onDay?.(d, slots); }
    } catch (e) {
      if (e instanceof ApiError && (e.status === 404 || e.status === 405)) { rangeSupported = false; await perDay(); }
      else await perDay();
    }
  });
}

/** Warm the cache for the next six days; the salon page calls it as "Vaxt seç" is pressed, before the time step even mounts. */
export function prefetchSlots(salonId: string, serviceIds: string[]) {
  const t = new Date(); const from = `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}`;
  void basketSlotsRange(salonId, from, 6, serviceIds.map((serviceId) => ({ serviceId, staffId: null }))).catch(() => {});
}

/**
 * Books the visit. Guests never reach this: the confirm step needs a session. Pays at the salon.
 * Each item carries the master of the slot that was shown; `auto` marks one the customer left as "any" (the server
 * books it as auto-assigned and may give another master if that one was taken meanwhile). The server re-plans the
 * whole chain at `time` with the same planner as basket/slots, so the booking is the slot that was tapped.
 */
export async function createBooking(token: string, p: { salonId: string; date: string; time: string; items: { serviceId: string; staffId: string | null; auto?: boolean }[]; notes?: string }) {
  if (MOCK) { mockCreate(p.time); return { visitId: 'mock' }; }
  return request<{ visitId: string; startTime?: string; endTime?: string }>('/api/customer/bookings/cart', 'POST', {
    businessId: p.salonId, appointmentDate: p.date, startTime: p.time, paymentPreference: 'SALON',
    items: p.items.map((i) => (i.staffId ? { serviceId: i.serviceId, staffId: i.staffId, ...(i.auto ? { staffAutoAssigned: true } : {}) } : { serviceId: i.serviceId })),
    ...(p.notes ? { notes: p.notes } : {}),
  }, token);
}

const norm = (r: any): Booking => {
  const day = str(r.appointmentDate);
  const at = String(r.startAt ?? (day && r.startTime ? `${day}T${r.startTime}` : ''));
  const end = String(r.endAt ?? (day && r.endTime ? `${day}T${r.endTime}` : ''));
  return {
    id: String(r.id), salonId: String(r.companyId ?? r.businessId ?? ''), salonName: String(r.companyName ?? r.businessName ?? ''), serviceName: String(r.serviceName ?? ''),
    staffName: str(r.staffName), date: at.slice(0, 10), time: at.slice(11, 16), endTime: end.slice(11, 16), status: String(r.status ?? ''),
    price: num(r.priceAfterDiscount) ?? num(r.price), currency: str(r.currency), coverUrl: assetUrl(str(r.coverImageUrl)) ?? null, address: str(r.addressFull),
    lateMinutes: typeof r.lateMinutes === 'number' ? r.lateMinutes : null, cancelledBy: str(r.cancelledBy),
    serviceId: str(r.serviceId), staffId: str(r.staffId), visitId: str(r.visitId),
  };
};
/** Last list fetched: the detail screen opens from it at once instead of refetching the whole list on every tap. */
let bookingCache: Booking[] = [];
export const cachedBookings = () => bookingCache;
export async function listBookings(token: string): Promise<Booking[]> {
  if (MOCK) return (bookingCache = mockBookings());
  const rows = await request<any[]>('/api/customer/bookings', 'GET', undefined, token);
  return (bookingCache = (Array.isArray(rows) ? rows : []).map(norm));
}

/** Contract section 6: own booking, same day only. */
export const lateBooking = (token: string, id: string, minutes: number) =>
  MOCK ? Promise.resolve({ id, lateMinutes: minutes }) : request<{ id: string; lateMinutes: number }>(`/api/customer/bookings/${encodeURIComponent(id)}/late`, 'POST', { minutes }, token);

/** Moves one booking to another offered time (same service, same person). 409 when the time is gone. */
export const rescheduleBooking = (token: string, id: string, date: string, time: string) =>
  MOCK ? Promise.resolve({}) : request<unknown>(`/api/customer/bookings/${encodeURIComponent(id)}`, 'PUT', { appointmentDate: date, startTime: time }, token);

export const cancelBooking = (token: string, id: string) =>
  MOCK ? Promise.resolve() : request<void>(`/api/customer/bookings/${encodeURIComponent(id)}/cancel`, 'POST', undefined, token);

/** Leave time hint. Null when the server has none or on failure; lat/lng optional. */
export type BookingEta = { minutesUntilStart: number; leaveBy: string | null; travelMinutes: number | null; distanceKm: number | null };
export const bookingEta = (token: string, id: string, pos?: { lat: number; lng: number } | null) =>
  MOCK ? Promise.resolve(mockEta()) : request<BookingEta>(`/api/customer/bookings/${encodeURIComponent(id)}/eta${pos ? `?lat=${pos.lat}&lng=${pos.lng}` : ''}`, 'GET', undefined, token).catch(() => null);

/** Review of a finished visit: businessId is the salon, appointmentId the booking. */
export const submitReview = (token: string, p: { salonId: string; appointmentId: string; rating: number; comment?: string }) =>
  MOCK ? Promise.resolve({}) : request<unknown>('/api/reviews', 'POST', { businessId: p.salonId, appointmentId: p.appointmentId, rating: p.rating, ...(p.comment ? { comment: p.comment } : {}) }, token);

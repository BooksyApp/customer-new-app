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

/** Bookable start times on a date for the chosen services (a multi-service basket). Empty on failure. */
export async function basketSlots(salonId: string, date: string, items: { serviceId: string; staffId: string | null }[]): Promise<BasketSlot[]> {
  if (MOCK) return mockSlots(date);
  const r = await request<any>(`/api/public/studios/${encodeURIComponent(salonId)}/basket/slots`, 'POST', { date, items }).catch(() => null);
  return (Array.isArray(r?.slots) ? r.slots : []).map((sl: any) => ({
    startTime: hm(sl.startTime), endTime: hm(sl.endTime),
    items: (Array.isArray(sl.items) ? sl.items : []).map((i: any) => ({ serviceId: String(i.serviceId), staffId: i.staffId != null ? String(i.staffId) : null, staffName: str(i.staffName), startTime: i.startTime ? hm(i.startTime) : undefined, endTime: i.endTime ? hm(i.endTime) : undefined })),
  }));
}

/** Books the visit. Guests never reach this: the confirm step needs a session. Pays at the salon. */
export async function createBooking(token: string, p: { salonId: string; date: string; time: string; items: { serviceId: string; staffId: string | null }[]; notes?: string }) {
  if (MOCK) { mockCreate(p.time); return { visitId: 'mock' }; }
  return request<{ visitId: string }>('/api/customer/bookings/cart', 'POST', {
    businessId: p.salonId, appointmentDate: p.date, startTime: p.time, paymentPreference: 'SALON',
    items: p.items.map((i) => (i.staffId ? { serviceId: i.serviceId, staffId: i.staffId } : { serviceId: i.serviceId })),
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
    serviceId: str(r.serviceId), staffId: str(r.staffId),
  };
};
export async function listBookings(token: string): Promise<Booking[]> {
  if (MOCK) return mockBookings();
  const rows = await request<any[]>('/api/customer/bookings', 'GET', undefined, token);
  return (Array.isArray(rows) ? rows : []).map(norm);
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

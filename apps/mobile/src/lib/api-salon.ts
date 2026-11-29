import { request, assetUrl, num, str } from './api';
import { getSession } from './session';

export type SalonService = { id: string; name: string; durationMinutes: number; price: number; category: string | null; photoUrl: string | null; bookingCount30d: number; priceType: string | null; priceMax: number | null; combo: boolean; steps: { serviceId: string; name: string; durationMinutes: number }[] };
export type SalonStaff = { id: string; fullName: string; role: string | null; avatarUrl: string | null; serviceIds: string[]; nextFree: string | null; rating: number | null; reviewCount: number };
export type SalonReview = {
  id: string; rating: number; comment: string | null; authorName: string | null; createdAt: string; staffName: string | null; staffAvatarUrl: string | null;
  photos: string[]; reply: string | null; repliedAt: string | null; serviceName: string | null;
};
export type SalonDetail = {
  id: string; name: string; address: string | null; latitude: number | null; longitude: number | null; about: string | null; phone: string | null;
  category: string | null; city: string | null; currency: string | null; coverUrl: string | null; logoUrl: string | null; ratingAverage: number | null;
  reviewCount: number; weekBookings: number; verified: boolean; onlineBookingEnabled: boolean; services: SalonService[]; staff: SalonStaff[];
  reviews: SalonReview[]; photos: string[];
};
export type HoursDay = { day: string; enabled: boolean; start: string | null; end: string | null };
export type Highlight = { id: string; title: string; coverUrl: string | null; count: number };
export type GalleryItem = { id: string; url: string; kind: string; title: string | null; serviceName: string | null };

const arr = (v: unknown): any[] => (Array.isArray(v) ? v : []);
const photo = (v: unknown) => assetUrl(str(v));
const count = (v: unknown) => (typeof v === 'number' ? v : 0);

const toService = (r: any): SalonService => ({
  id: String(r.id), name: String(r.name ?? ''), durationMinutes: count(r.durationMinutes), price: num(r.price) ?? 0, category: str(r.category),
  photoUrl: photo(r.photoUrl), bookingCount30d: count(r.bookingCount30d), priceType: str(r.priceType), priceMax: num(r.priceMax), combo: r.combo === true,
  steps: arr(r.steps).map((x) => ({ serviceId: String(x.serviceId), name: String(x.name ?? ''), durationMinutes: count(x.durationMinutes) })),
});
const toStaff = (r: any): SalonStaff => ({
  id: String(r.id), fullName: String(r.fullName ?? ''), role: str(r.role), avatarUrl: photo(r.avatarUrl),
  serviceIds: arr(r.serviceIds).map(String), nextFree: str(r.nextFree), rating: num(r.rating), reviewCount: count(r.reviewCount),
});
const toReview = (r: any, i: number): SalonReview => ({
  id: String(r.id ?? i), rating: count(r.rating), comment: str(r.comment), authorName: str(r.authorName), createdAt: String(r.createdAt ?? ''),
  staffName: str(r.staffName), staffAvatarUrl: photo(r.staffAvatarUrl), photos: arr(r.photos).map(photo).filter((x): x is string => !!x),
  reply: str(r.reply), repliedAt: str(r.repliedAt), serviceName: str(r.serviceName),
});

/** GET /api/public/studios/{id}. Throws on error so the page can show its error state. */
export async function getSalon(id: string): Promise<SalonDetail> {
  // With the customer's token the server leaves out reviews by authors they hid (Guideline 1.2).
  const r = await request<any>(`/api/public/studios/${encodeURIComponent(id)}`, 'GET', undefined, getSession()?.token ?? undefined);
  const photos = arr(r.photos).map(photo).filter((x): x is string => !!x);
  // The profile may not carry the summary: fall back to the reviews it lists.
  const reviews = arr(r.reviews).map(toReview);
  const ratingAverage = num(r.ratingAverage) ?? (reviews.length ? reviews.reduce((a, x) => a + x.rating, 0) / reviews.length : null);
  const reviewCount = count(r.reviewCount) > 0 ? count(r.reviewCount) : reviews.length;
  return {
    id: String(r.id ?? id), name: String(r.name ?? ''), address: str(r.businessAddress), latitude: num(r.latitude), longitude: num(r.longitude),
    about: str(r.about), phone: str(r.phone), category: str(r.category), city: str(r.city), currency: str(r.currency),
    coverUrl: photo(r.coverImageUrl) ?? photos[0] ?? null, logoUrl: photo(r.logoUrl), ratingAverage,
    reviewCount, weekBookings: count(r.weekBookings), verified: r.verified === true,
    onlineBookingEnabled: r.onlineBookingEnabled !== false, services: arr(r.services).map(toService), staff: arr(r.staff).map(toStaff),
    reviews, photos,
  };
}

/** Weekly hours. Errors give an empty list: hours are optional on the profile. */
export const getHours = (id: string): Promise<HoursDay[]> =>
  request<any[]>(`/api/public/studios/${encodeURIComponent(id)}/business-hours`)
    .then((rows) => arr(rows).map((h) => ({ day: String(h.dayOfWeek), enabled: h.enabled === true, start: str(h.startTime)?.slice(0, 5) ?? null, end: str(h.endTime)?.slice(0, 5) ?? null })))
    .catch(() => []);

export const getHighlights = (id: string): Promise<Highlight[]> =>
  request<any[]>(`/api/public/studios/${encodeURIComponent(id)}/highlights`)
    .then((rows) => arr(rows).map((h) => ({ id: String(h.id), title: String(h.title ?? ''), coverUrl: photo(h.coverUrl), count: count(h.count) })))
    .catch(() => []);

export const getGallery = (id: string): Promise<GalleryItem[]> =>
  request<any[]>(`/api/public/salons/${encodeURIComponent(id)}/gallery`)
    .then((rows) => arr(rows).map((g, i) => ({ id: String(g.id ?? i), url: photo(g.url) ?? '', kind: String(g.kind ?? 'photo'), title: str(g.title), serviceName: str(g.serviceName) })).filter((g) => g.url))
    .catch(() => []);

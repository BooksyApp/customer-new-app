/**
 * Every piece of data the new web shows that the backend cannot serve yet.
 *
 * One module, one switch: nothing here is returned unless NEXT_PUBLIC_USE_MOCKS === "true".
 * Each block is marked `// MOCK: needs backend ...` and listed in
 * booqi/business/design/new-web-backend-needs.md. Mocks reuse REAL salons (real UUID ids,
 * real photos) so a "book this look" link always lands on a salon that exists.
 */
import type { PublicSalon } from "@/lib/api";

export const USE_MOCKS = process.env.NEXT_PUBLIC_USE_MOCKS === "true";

// MOCK: needs backend GET /api/public/looks (+ /{id}, paginated, filter by category) — looks feed
export type Look = {
  id: string;
  /** Real salon id (UUID). */
  salonId: string | number;
  salonName: string;
  salonSlug: string | null;
  photoUrl: string;
  title: string;
  category: string | null;
  staffName: string | null;
  /** Lowest price of the service behind the look, salon currency. */
  priceFrom: number | null;
  currency: string | null;
  /** Booked this look in the last 7 days. */
  weekBookings: number;
  rating: number | null;
  /** Next free times for the look's service; looks may show times (salon cards may not). */
  times: string[];
};

const TITLES = ["Soft curls", "Glossy nails", "Natural brows", "Clean fade", "Glow makeup", "Balayage", "Lash lift", "Spa ritual"];
const TIMES = [["11:00", "13:30", "18:00"], ["12:30", "15:00", "19:15"], ["13:15", "16:30", "18:45"], ["10:30", "14:00", "17:15"]];

/** Real photos copied from the design spec (public/mock/), used wherever a mock needs a picture. */
const MOCK_PHOTOS = ["p7755209", "p3997381", "f03", "p7781852", "p7755531", "p7755235", "p7755183", "p7755211", "p7447142", "p8558246", "f01", "p7755458", "p7510147", "p7755520", "p4625628", "f05"];
export const mockPhoto = (i: number) => `/mock/${MOCK_PHOTOS[i % MOCK_PHOTOS.length]}.jpg`;

export function mockLooks(salons: PublicSalon[]): Look[] {
  if (!USE_MOCKS) return [];
  return salons.slice(0, 24).map((s, i) => ({
    id: `mock-${s.id}-${i}`,
    salonId: s.id,
    salonName: s.name,
    salonSlug: s.slug,
    photoUrl: mockPhoto(i),
    title: TITLES[i % TITLES.length],
    category: s.category,
    staffName: null,
    priceFrom: s.minPrice,
    currency: s.currency,
    weekBookings: 120 - i * 4,
    rating: s.ratingAverage,
    times: TIMES[i % TIMES.length],
  }));
}

// MOCK: needs backend GET /api/public/looks/weekly-top — look of the week with real weekly booking count
export function mockLookOfWeek(salons: PublicSalon[]): Look | null {
  return mockLooks(salons)[0] ?? null;
}

// MOCK: needs backend GET /api/me/recommendations — "because you saved / viewed" with a reason string
export function mockRecommended(salons: PublicSalon[]): { salon: PublicSalon; reason: string; photoUrl: string }[] {
  if (!USE_MOCKS) return [];
  const reasons = ["For curly hair", "Similar to looks you saved", "Viewed last month"];
  return salons.slice(0, 3).map((salon, i) => ({ salon, reason: reasons[i], photoUrl: mockPhoto(i + 5) }));
}

// MOCK: needs backend GET /api/public/salons/trending?window=week — weekly booking counts per salon
export function mockTrending(salons: PublicSalon[]): { salon: PublicSalon; weekBookings: number }[] {
  if (!USE_MOCKS) return [];
  return [...salons].sort((a, b) => b.recentBookings - a.recentBookings).slice(0, 4).map((salon) => ({ salon, weekBookings: salon.recentBookings }));
}

// MOCK: needs backend GET /api/public/salons?openNow=true&near=lat,lng — salons open right now (hours + timezone), by distance
export function mockOpenNow(salons: PublicSalon[]): PublicSalon[] {
  if (!USE_MOCKS) return [];
  return salons.slice(0, 8);
}

// MOCK: needs backend GET /api/public/stories (active salon stories, seen state per user) — stories rail
export type Story = { id: string; salonId: string | number; name: string; photoUrl: string | null; seen: boolean };
export function mockStories(salons: PublicSalon[]): Story[] {
  if (!USE_MOCKS) return [];
  return salons.slice(0, 12).map((s, i) => ({ id: `story-${s.id}`, salonId: s.id, name: s.name, photoUrl: s.logoUrl ?? s.coverImageUrl ?? mockPhoto(i + 2), seen: i % 4 === 3 }));
}

// MOCK: needs backend GET /api/public/salons/{id}/stories + weekly booking count — salon highlights and social proof
export function mockSalonStories(salonId: string | number, labels: string[]): Story[] {
  if (!USE_MOCKS) return [];
  return labels.map((name, i) => ({ id: `ss-${salonId}-${i}`, salonId, name, photoUrl: mockPhoto(i * 3 + 1), seen: false }));
}
export function mockWeekBookings(salonId: string | number): number | null {
  if (!USE_MOCKS) return null;
  const n = String(salonId).split("").reduce((a, c) => a + c.charCodeAt(0), 0);
  return 40 + (n % 90);
}

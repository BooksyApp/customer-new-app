import { API_BASE } from './config';
import { getSession, renewSession } from './session';

/** Public ids are UUID strings. Never Number()/isFinite on an id. */
export type Id = string;
export class ApiError extends Error { constructor(m: string, public status: number) { super(m); } }

export const str = (v: unknown): string | null => (typeof v === 'string' && v.trim() ? v : null);
export const num = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null);

export function assetUrl(url: string | null | undefined): string | null {
  if (!url) return null;
  return url.startsWith('/api/') ? `${API_BASE}${url}` : url;
}
/** Sized thumbnail for upload URLs. */
export function thumb(url: string | null | undefined, w: number): string | null {
  if (!url) return null;
  if (!url.includes('/api/uploads') && !url.includes('/uploads/')) return url;
  return `${url}${url.includes('?') ? '&' : '?'}w=${Math.round(w * 2)}`;
}

export async function request<T>(path: string, method = 'GET', body?: unknown, token?: string | null, retried = false): Promise<T> {
  const t = token === undefined ? null : token;
  const res = await fetch(`${API_BASE}${path}`, {
    method,
    headers: { 'Content-Type': 'application/json', Accept: 'application/json', ...(t ? { Authorization: `Bearer ${t}` } : {}) },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  if (res.status === 401 && t && !retried && getSession()?.refresh) {
    const nt = await renewSession();
    if (nt) return request<T>(path, method, body, nt, true);
  }
  const text = await res.text();
  let data: unknown = null;
  try { data = text ? JSON.parse(text) : null; } catch { data = text; }
  if (!res.ok) {
    const msg = (data && typeof data === 'object' && (str((data as any).message) || str((data as any).error))) || `HTTP ${res.status}`;
    throw new ApiError(msg as string, res.status);
  }
  return data as T;
}

export type Salon = {
  id: Id; slug: string | null; name: string; city: string | null; category: string | null; coverImageUrl: string | null; logoUrl: string | null;
  ratingAverage: number | null; reviewCount: number; minPrice: number | null; currency: string | null; photos: string[]; discountPercent: number | null;
  latitude: number | null; longitude: number | null; weeklyBookings: number; address: string | null;
};
export function normalizeSalon(r: any): Salon | null {
  const rawId = r?.id ?? r?.businessId ?? r?.studioId;
  if (rawId == null || rawId === '') return null;
  return {
    id: String(rawId), slug: str(r.slug), name: String(r.name ?? r.studioName ?? r.businessName ?? 'Salon'), city: str(r.city), category: str(r.category),
    coverImageUrl: assetUrl(str(r.coverImageUrl)), logoUrl: assetUrl(str(r.logoUrl)), ratingAverage: num(r.ratingAverage),
    reviewCount: typeof r.reviewCount === 'number' ? r.reviewCount : 0, minPrice: num(r.minPrice), currency: str(r.currency),
    photos: Array.isArray(r.photos) ? r.photos.map((x: unknown) => assetUrl(String(x))).filter(Boolean).slice(0, 3) as string[] : [],
    discountPercent: typeof r.discountPercent === 'number' && r.discountPercent > 0 ? r.discountPercent : null,
    latitude: num(r.latitude), longitude: num(r.longitude), weeklyBookings: typeof r.weeklyBookings === 'number' ? r.weeklyBookings : 0,
    address: str(r.businessAddress) ?? str(r.address),
  };
}
const salons = (rows: unknown) => (Array.isArray(rows) ? rows : []).map(normalizeSalon).filter((x): x is Salon => !!x);

export type Look = {
  id: string; salonId: string; salonName: string; salonSlug: string | null; photoUrl: string; title: string | null; serviceName: string | null;
  priceFrom: number | null; currency: string | null; weeklyBookings: number; savedByMe: boolean; staffName: string | null;
};
const normLook = (r: any): Look => ({
  id: String(r.id), salonId: String(r.salonId ?? ''), salonName: String(r.salonName ?? ''), salonSlug: str(r.salonSlug), photoUrl: assetUrl(str(r.photoUrl)) ?? '',
  title: str(r.title), serviceName: str(r.serviceName), priceFrom: num(r.priceFrom), currency: str(r.currency), weeklyBookings: num(r.weeklyBookings) ?? 0,
  savedByMe: r.savedByMe === true, staffName: str(r.staffName),
});
export type StoryRing = { salonId: string; name: string; coverUrl: string | null; seenByMe: boolean; items: { id: string; url: string; kind: 'PHOTO' | 'VIDEO'; caption: string | null }[] };

export type AuthResult = { token: string; fullName: string; email: string; refreshToken?: string };
function auth(raw: any, email: string): AuthResult {
  const token = str(raw?.accessToken) ?? str(raw?.token);
  if (!token) throw new ApiError('No session returned', 500);
  const full = str(raw?.fullName) ?? `${str(raw?.firstName) ?? ''} ${str(raw?.lastName) ?? ''}`.trim();
  return { token, fullName: full, email: str(raw?.email) ?? email, refreshToken: str(raw?.refreshToken) ?? undefined };
}

export const api = {
  login: (email: string, password: string) => request('/api/public/auth/login', 'POST', { emailOrPhone: email, password, app: 'app' }).then((r) => auth(r, email)),
  register: (email: string, password: string, fullName?: string) =>
    request('/api/public/auth/register/customer', 'POST', { email, password, role: 'CUSTOMER', ...(fullName ? { fullName } : {}), consent: { acceptTerms: true, termsVersion: 'app', source: 'app_signup' } }).then((r) => auth(r, email)),
  forgot: (email: string) => request('/api/public/auth/password/forgot', 'POST', { email }),
  showcase: (limit = 8) => request<unknown[]>(`/api/public/salons/showcase?limit=${limit}`).then(salons).catch(() => [] as Salon[]),
  campaigns: (kind: string, limit = 8) => request<unknown[]>(`/api/public/salons/campaigns?kind=${kind}&limit=${limit}`).then(salons).catch(() => [] as Salon[]),
  trending: (limit = 8) => request<unknown[]>(`/api/public/salons/trending?limit=${limit}`).then(salons).catch(() => [] as Salon[]),
  weeklyTopLook: () => request<any>('/api/public/looks/weekly-top').then(normLook).catch(() => null),
  looks: (mode = 'forYou', limit = 24) => request<any>(`/api/public/looks?mode=${mode}&limit=${limit}`).then((p) => (Array.isArray(p?.items) ? p.items.filter((x: any) => x?.photoUrl).map(normLook) : []) as Look[]).catch(() => [] as Look[]),
  stories: (token?: string | null) =>
    request<any[]>(token ? '/api/customer/stories/v2?limit=20' : '/api/public/salons/stories?limit=20', 'GET', undefined, token ?? undefined)
      .then((rows) => (Array.isArray(rows) ? rows : []).map((r): StoryRing => ({
        salonId: String(r.salonId), name: String(r.name ?? ''), coverUrl: assetUrl(str(r.coverUrl) ?? str(r.logoUrl)), seenByMe: r.seenByMe === true,
        items: (Array.isArray(r.items) ? r.items : []).map((i: any) => ({ id: String(i.id), url: assetUrl(str(i.url)) ?? '', kind: i.kind === 'VIDEO' ? 'VIDEO' as const : 'PHOTO' as const, caption: str(i.caption) })).filter((i: any) => i.url),
      })).filter((r) => r.items.length)).catch(() => [] as StoryRing[]),
  categories: (locale?: string) => request<{ name: string; label?: string }[]>(`/api/public/business-categories${locale ? `?locale=${locale}` : ''}`).then((r) => (Array.isArray(r) ? r : []).map((x) => ({ ...x, label: x.label || x.name }))).catch(() => []),
  recommendations: (token: string, limit = 6) => request<unknown[]>(`/api/me/recommendations?limit=${limit}`, 'GET', undefined, token).then(salons).catch(() => [] as Salon[]),
  profile: (token: string) => request<any>('/api/auth/me', 'GET', undefined, token),
};

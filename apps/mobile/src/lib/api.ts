import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { ApiError, assetUrl, createApi, num, str, thumb, type Id } from '@booqi/shared/api/core';
import { API_BASE } from './config';
import { getSession, renewSession } from './session';
import { APP_AUDIENCE } from '@booqi/shared/api/audience';
import { CLIENT_PLATFORM } from './platform';

const CLIENT_AUDIENCE = Platform.OS === 'android' ? APP_AUDIENCE.ANDROID_CUSTOMER : Platform.OS === 'ios' ? APP_AUDIENCE.IOS_CUSTOMER : APP_AUDIENCE.WEB_CUSTOMER;

export type { Id };
export { ApiError, assetUrl, num, str, thumb };

const client = createApi({ baseUrl: API_BASE, getSession, renewSession, platform: CLIENT_PLATFORM });
/** Backend "Tezliklə" refusals (403 ONLINE_PAYMENT_DISABLED / FEATURE_DISABLED): the message is the localized coming-soon line, never a generic error. */
const SOON: Record<string, Record<string, string>> = {
  pay: { az: 'Onlayn ödəniş tezliklə aktiv olacaq.', en: 'Online payment is coming soon.', ru: 'Онлайн-оплата скоро будет доступна.' },
  feat: { az: 'Bu funksiya tezliklə aktiv olacaq.', en: 'This feature is coming soon.', ru: 'Эта функция скоро будет доступна.' },
  promo: { az: 'Reklam (önə çıxarma) tezliklə aktiv olacaq.', en: 'Paid promotion is coming soon.', ru: 'Платное продвижение скоро будет доступно.' },
};
export const isComingSoon = (e: unknown) => e instanceof ApiError && e.status === 403 && (e.code === 'ONLINE_PAYMENT_DISABLED' || e.code === 'FEATURE_DISABLED');
let onFeatureDisabled: () => void = () => {};
/** Registered by api-account: a backend FEATURE_DISABLED / ONLINE_PAYMENT_DISABLED re-reads the platform flags at once so the UI hides the feature. */
export const setFeatureDisabledHandler = (fn: () => void) => { onFeatureDisabled = fn; };
export const request: typeof client.request = async (...a) => {
  try { return await client.request(...a); } catch (e) {
    if (isComingSoon(e)) {
      try { onFeatureDisabled(); } catch { /* best effort */ }
      const err = e as ApiError; const flag = (err.data as any)?.flag;
      let lang = 'az'; try { lang = (await AsyncStorage.getItem('booqi.lang')) || 'az'; } catch { /* default az */ }
      const k = err.code === 'ONLINE_PAYMENT_DISABLED' ? 'pay' : flag === 'promotions' ? 'promo' : 'feat';
      throw new ApiError(SOON[k][lang] ?? SOON[k].az, err.status, err.data);
    }
    throw e;
  }
};
/** Public reads that also take the customer's token when signed in, so the server can drop authors they blocked (Guideline 1.2). */
const viewer = () => getSession()?.token ?? undefined;

export type Salon = {
  id: Id; slug: string | null; name: string; city: string | null; category: string | null; coverImageUrl: string | null; logoUrl: string | null;
  ratingAverage: number | null; reviewCount: number; minPrice: number | null; currency: string | null; photos: string[]; discountPercent: number | null;
  latitude: number | null; longitude: number | null; weeklyBookings: number; address: string | null;
  openNow: boolean | null; createdAt: string | null; ratingScore: number | null; featured: boolean;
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
    openNow: typeof r.openNow === 'boolean' ? r.openNow : null, createdAt: str(r.createdAt), ratingScore: num(r.ratingScore), featured: r.featured === true,
  };
}
const salons = (rows: unknown) => (Array.isArray(rows) ? rows : []).map(normalizeSalon).filter((x): x is Salon => !!x);

export type Look = {
  id: string; salonId: string; salonName: string; salonSlug: string | null; photoUrl: string; title: string | null; serviceName: string | null;
  priceFrom: number | null; currency: string | null; weeklyBookings: number; savedByMe: boolean; staffName: string | null; likeCount: number;
};
const normLook = (r: any): Look => ({
  id: String(r.id), salonId: String(r.salonId ?? ''), salonName: String(r.salonName ?? ''), salonSlug: str(r.salonSlug), photoUrl: assetUrl(str(r.photoUrl)) ?? '',
  title: str(r.title), serviceName: str(r.serviceName), priceFrom: num(r.priceFrom), currency: str(r.currency), weeklyBookings: num(r.weeklyBookings) ?? 0,
  savedByMe: r.savedByMe === true, staffName: str(r.staffName), likeCount: num(r.likeCount) ?? 0,
});
/** Overlay pill on a story photo. x, y are 0..1 of the photo rectangle (same convention as the business app). */
export type StoryTag = { k: string; t: string; x: number; y: number };
export type StoryItem = { id: string; url: string; kind: 'PHOTO' | 'VIDEO'; caption: string | null; tags: StoryTag[] };
export type StoryRing = { salonId: string; name: string; coverUrl: string | null; seenByMe: boolean; items: StoryItem[] };
/** Photo tags arrive as a JSON string; bad JSON or bad entries are dropped. */
export function parseStoryTags(raw: unknown): StoryTag[] {
  let a: unknown = raw;
  if (typeof raw === 'string') { try { a = JSON.parse(raw); } catch { return []; } }
  if (!Array.isArray(a)) return [];
  return a.filter((g: any) => g && typeof g.t === 'string' && g.t.trim() && Number.isFinite(Number(g.x)) && Number.isFinite(Number(g.y)))
    .slice(0, 4).map((g: any) => ({ k: String(g.k ?? ''), t: String(g.t), x: Number(g.x), y: Number(g.y) }));
}
/** Last stories list fetched (home / looks / viewer): the viewer opens instantly and walks the rings in the same order as the rail. */
let storyCache: StoryRing[] = [];
export const cachedStories = () => storyCache;

export type FeaturedReview = { id: string; rating: number; comment: string; author: string; salonName: string };
export type AuthResult = { token: string; fullName: string; email: string; refreshToken?: string };
function auth(raw: any, email: string): AuthResult {
  const token = str(raw?.accessToken) ?? str(raw?.token);
  if (!token) throw new ApiError('No session returned', 500);
  const full = str(raw?.fullName) ?? `${str(raw?.firstName) ?? ''} ${str(raw?.lastName) ?? ''}`.trim();
  return { token, fullName: full, email: str(raw?.email) ?? email, refreshToken: str(raw?.refreshToken) ?? undefined };
}

/** Sign-up answered "prove the address first": no tokens yet, a six-digit code is in the inbox. */
export type VerifyNeeded = { verify: true; email: string; resendAfterSeconds: number };
const signupResult = (raw: any, email: string): AuthResult | VerifyNeeded =>
  raw?.verificationRequired === true ? { verify: true, email: str(raw.email) ?? email, resendAfterSeconds: num(raw.resendAfterSeconds) ?? 60 } : auth(raw, email);
export const isVerifyNeeded = (r: AuthResult | VerifyNeeded): r is VerifyNeeded => (r as VerifyNeeded).verify === true;

export const api = {
  login: (email: string, password: string) => request('/api/public/auth/login', 'POST', { emailOrPhone: email, password, app: CLIENT_AUDIENCE }).then((r) => auth(r, email)),
  /** /register/customer takes firstName/lastName/phone (all optional for a customer), consent and role is forced to CUSTOMER server-side. Password 8-128. */
  register: (b: { email: string; password: string; firstName?: string; lastName?: string; phone?: string; marketingOptIn?: boolean; referralCode?: string }) =>
    request('/api/public/auth/register/customer', 'POST', { email: b.email, password: b.password, role: 'CUSTOMER', ...(b.firstName ? { firstName: b.firstName } : {}), ...(b.lastName ? { lastName: b.lastName } : {}), ...(b.phone ? { phone: b.phone } : {}), ...(b.referralCode ? { referralCode: b.referralCode } : {}),
      consent: { acceptTerms: true, termsVersion: 'app', marketingOptIn: b.marketingOptIn === true, source: 'app_signup' } }).then((r) => signupResult(r, b.email)),
  /** Email OTP: the sign-up code → tokens. Errors: 400 OTP_INVALID (attemptsLeft) / OTP_EXPIRED, 429 OTP_TOO_MANY_ATTEMPTS. */
  verifyEmail: (email: string, code: string) => request('/api/public/auth/email/verify', 'POST', { email, code, app: CLIENT_AUDIENCE }).then((r) => auth(r, email)),
  /** Another sign-up code. 429 OTP_RESEND_COOLDOWN carries retryAfterSeconds. */
  resendCode: (email: string) => request<any>('/api/public/auth/email/resend', 'POST', { email }).then((r) => num(r?.resendAfterSeconds) ?? 60),
  /** Password reset by code (the link still works from the website). */
  forgotCode: (email: string) => request<any>('/api/public/auth/password/forgot', 'POST', { email, method: 'code' }).then((r) => num(r?.resendAfterSeconds) ?? 60),
  resetWithCode: (email: string, code: string, newPassword: string) => request('/api/public/auth/password/reset-code', 'POST', { email, code, newPassword }),
  forgot: (email: string) => request('/api/public/auth/password/forgot', 'POST', { email }),
  showcase: (limit = 8) => request<unknown[]>(`/api/public/salons/showcase?limit=${limit}`).then(salons).catch(() => [] as Salon[]),
  campaigns: (kind: string, limit = 8) => request<unknown[]>(`/api/public/salons/campaigns?kind=${kind}&limit=${limit}`).then(salons).catch(() => [] as Salon[]),
  /** Curated real customer reviews for the home (web: featured-reviews). [] when none. */
  featuredReviews: (limit = 3) => request<any[]>(`/api/public/salons/featured-reviews?limit=${limit}`, 'GET', undefined, viewer()).then((rows) => (Array.isArray(rows) ? rows : []).map((r) => ({ id: String(r.id ?? ''), rating: Number(r.rating ?? 5), comment: str(r.comment) ?? '', author: str(r.authorName) ?? '', salonName: str(r.salonName) ?? '' })).filter((r) => r.comment)).catch(() => [] as FeaturedReview[]),
  trending: (limit = 8) => request<unknown[]>(`/api/public/salons/trending?limit=${limit}`).then(salons).catch(() => [] as Salon[]),
  weeklyTopLook: () => request<any>('/api/public/looks/weekly-top', 'GET', undefined, viewer()).then((r) => (r && typeof r === 'object' && r.id != null ? normLook(r) : null)).catch(() => null),
  looks: (mode = 'forYou', limit = 24, strict = false) => request<any>(`/api/public/looks?mode=${mode}&limit=${limit}`, 'GET', undefined, viewer()).then((p) => (Array.isArray(p?.items) ? p.items.filter((x: any) => x?.photoUrl).map(normLook) : []) as Look[]).catch((e) => { if (strict) throw e; return [] as Look[]; }),
  stories: (token?: string | null) =>
    request<any[]>(token ? '/api/customer/stories/v2?limit=20' : '/api/public/salons/stories?limit=20', 'GET', undefined, token ?? undefined)
      .then((rows) => (Array.isArray(rows) ? rows : []).map((r): StoryRing => ({
        salonId: String(r.salonId), name: String(r.name ?? ''), coverUrl: assetUrl(str(r.coverUrl) ?? str(r.logoUrl)), seenByMe: r.seenByMe === true,
        items: (Array.isArray(r.items) ? r.items : []).map((i: any) => ({ id: String(i.id), url: assetUrl(str(i.url)) ?? '', kind: i.kind === 'VIDEO' ? 'VIDEO' as const : 'PHOTO' as const, caption: str(i.caption), tags: parseStoryTags(i.photoTags) })).filter((i: any) => i.url),
      })).filter((r) => r.items.length)).then((rs) => { storyCache = rs; return rs; }).catch(() => [] as StoryRing[]),
  storySeen: (token: string, storyId: string) => request(`/api/customer/stories/v2/${storyId}/seen`, 'POST', undefined, token).catch(() => {}),
  lookReact: (token: string, id: string, kind: 'like' | 'save', on: boolean) => request(`/api/customer/looks/${id}/${kind}`, on ? 'POST' : 'DELETE', undefined, token),
  categories: (locale?: string) => request<{ name: string; label?: string }[]>(`/api/public/business-categories${locale ? `?locale=${locale}` : ''}`).then((r) => (Array.isArray(r) ? r : []).map((x) => ({ ...x, label: x.label || x.name }))).catch(() => []),
  recommendations: (token: string, limit = 6) => request<unknown[]>(`/api/me/recommendations?limit=${limit}`, 'GET', undefined, token).then(salons).catch(() => [] as Salon[]),
  profile: (token: string) => request<any>('/api/auth/me', 'GET', undefined, token),
};

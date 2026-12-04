import { useEffect, useState } from 'react';
import { AppState } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { ApiError, assetUrl, num, request, setFeatureDisabledHandler, str, type Id } from './api';
import { API_BASE } from './config';
import { getSession, renewSession } from './session';
import { apiFetch } from './platform';

/** Account-side calls, copied from apps/web/src/lib (api-account, api-messaging, api-support, api.ts). Ids are strings. */
const get = <T,>(p: string, tk: string) => request<T>(p, 'GET', undefined, tk);

export type Profile = { email: string; firstName: string | null; lastName: string | null; fullName: string; phone: string | null; photoUrl: string | null; createdAt: string | null };
const normProfile = (r: any): Profile => ({
  email: String(r?.email ?? ''), firstName: str(r?.firstName), lastName: str(r?.lastName), fullName: str(r?.fullName) ?? `${str(r?.firstName) ?? ''} ${str(r?.lastName) ?? ''}`.trim(),
  phone: str(r?.phone), photoUrl: assetUrl(str(r?.photoUrl)), createdAt: str(r?.createdAt),
});
export const profile = (tk: string) => get<any>('/api/auth/me', tk).then(normProfile);
export const updateProfile = (tk: string, b: { firstName?: string; lastName?: string; phone?: string; preferredLocale?: string }) => request<any>('/api/auth/me', 'PUT', b, tk).then(normProfile);
export const deleteAccount = (tk: string, password: string) => request<{ deleted: boolean }>('/api/auth/me', 'DELETE', { password }, tk);
/** Which sides of booqi this account is on (multi-role). Read-only; failures are ignored by callers. */
export type Contexts = { salons: { businessId: string; name: string }[]; pendingInvites: { inviteId: string; salonName: string }[]; canOpenSalon: boolean };
export const contexts = (tk: string): Promise<Contexts> => get<any>('/api/auth/contexts', tk).then((r) => ({
  salons: (Array.isArray(r?.salons) ? r.salons : []).map((x: any) => ({ businessId: String(x?.businessId ?? ''), name: str(x?.name) ?? '' })),
  pendingInvites: (Array.isArray(r?.pendingInvites) ? r.pendingInvites : []).map((x: any) => ({ inviteId: String(x?.inviteId ?? ''), salonName: str(x?.salonName) ?? '' })),
  canOpenSalon: r?.canOpenSalon === true,
}));
export const removePhoto = (tk: string) => request<void>('/api/auth/me/photo', 'DELETE', undefined, tk);
/** JPEG or PNG up to 5 MB. `file` is a Blob on web or `{ uri, name, type }` on native (FormData part). */
export async function setPhoto(tk: string, file: any): Promise<string | null> {
  // No Content-Type header on purpose: fetch must add the multipart boundary itself. Raw fetch skips request()'s 401 refresh, so redo it here.
  const send = (token: string) => { const fd = new FormData(); fd.append('file', file); return apiFetch(`${API_BASE}/api/auth/me/photo`, { method: 'POST', headers: { Authorization: `Bearer ${token}`, Accept: 'application/json' }, body: fd }); };
  let res = await send(tk);
  if (res.status === 401 && getSession()?.refresh) { const nt = await renewSession(); if (nt) res = await send(nt); }
  if (!res.ok) {
    const body: any = await res.json().catch(() => null);
    throw new ApiError(String(body?.message ?? body?.error ?? `HTTP ${res.status}`), res.status);
  }
  return assetUrl(str((await res.json().catch(() => ({})))?.photoUrl));
}

export type NotifChannels = { email: boolean; sms: boolean; push: boolean };
export type NotifKey = 'BOOKING_REMINDER' | 'BOOKING_CHANGE' | 'SALON_NEWS' | 'LOOKS_STORIES' | 'MESSAGES' | 'SUPPORT_REPLY';
export type NotifPrefs = Record<NotifKey, NotifChannels>;
export const notifPrefs = (tk: string) => get<NotifPrefs>('/api/customer/notification-preferences', tk);
export const setNotifPrefs = (tk: string, b: Partial<Record<NotifKey, Partial<NotifChannels>>>) => request<NotifPrefs>('/api/customer/notification-preferences', 'PUT', b, tk);
export type Consent = { allowMarketingEmails: boolean; allowSmsNotifications: boolean; salonCount: number };
export const consent = (tk: string) => get<Consent>('/api/customer/privacy/consent', tk);
export const setConsent = (tk: string, b: Partial<Consent>) => request<Consent>('/api/customer/privacy/consent', 'PUT', b, tk);
export const changePassword = (tk: string, currentPassword: string, newPassword: string) => request<{ changed: boolean }>('/api/auth/change-password', 'POST', { currentPassword, newPassword }, tk);
export const eraseMyData = (tk: string) => request<{ erasedSalonRecords: number }>('/api/customer/privacy/erase', 'POST', { confirm: 'ERASE' }, tk);
export async function exportMyData(tk: string): Promise<string> {
  const res = await apiFetch(`${API_BASE}/api/customer/privacy/export`, { headers: { Authorization: `Bearer ${tk}` } });
  if (!res.ok) throw new ApiError(`export ${res.status}`, res.status);
  return res.text();
}

export type Payment = { id: string; bookingId: string | null; salonName: string; serviceName: string | null; amount: number; currency: string | null; method: string; paidAt: string; receiptUrl: string };
export const payments = (tk: string, page = 0) => get<{ items: Payment[]; hasMore: boolean }>(`/api/customer/payments?page=${page}`, tk).then((r) => ({ items: Array.isArray(r?.items) ? r.items : [], hasMore: !!r?.hasMore }));
export async function receiptHtml(tk: string, url: string): Promise<string> {
  const res = await apiFetch(`${API_BASE}${url}`, { headers: { Authorization: `Bearer ${tk}` } });
  if (!res.ok) throw new ApiError(`receipt ${res.status}`, res.status);
  return res.text();
}
export type SavedCard = { id: string; brand: string | null; last4: string | null; exp_month: number | null; exp_year: number | null; is_default: boolean };
export const cards = (tk: string) => get<SavedCard[]>('/api/customer/payment-methods', tk).then((r) => (Array.isArray(r) ? r : []));
export const removeCard = (tk: string, id: string) => request<void>(`/api/customer/payment-methods/${encodeURIComponent(id)}`, 'DELETE', undefined, tk);
export const makeCardDefault = (tk: string, id: string) => request<void>(`/api/customer/payment-methods/${encodeURIComponent(id)}/default`, 'PUT', undefined, tk);
export type OnlineSales = { enabled: boolean; currency: string; giftCards: { enabled: boolean; min?: number; max?: number; presets?: number[] }; wallet: { enabled: boolean } };
export type Features = {
  onlinePayments: boolean; walletEnabled: boolean; flags: Record<string, boolean>;
  customerSignupsOpen: boolean; announcement: string; supportWhatsapp: string; supportEmail: string; appMaintenance: boolean; appMaintenanceMessage: string; minAppVersion: string; latestAppVersion: string; appStoreUrls: { ios: string; android: string; androidOptin: string; customerIos: string; customerAndroid: string; customerAndroidOptin: string };
  oauth: { google: boolean; apple: boolean };
  /** Strict: only an explicit `true` is on. A missing key or a failed first read is OFF (the last good value is used before that). */
  flag: (key: string) => boolean;
};
const FEAT_TTL = 60_000;
const FEAT_KEY = 'booqi.platform.v1';
const OFF_RAW: any = { flags: {} };
export const makeFeatures = (r: any): Features => {
  const flags: Record<string, boolean> = r?.flags && typeof r.flags === 'object' ? r.flags : {};
  const s = (v: any) => (typeof v === 'string' ? v.trim() : '');
  return {
    onlinePayments: r?.onlinePayments === true, walletEnabled: r?.walletEnabled === true || flags.booqi_wallet === true, flags,
    customerSignupsOpen: r?.customerSignupsOpen === true, announcement: s(r?.announcement), supportWhatsapp: s(r?.supportWhatsapp), supportEmail: s(r?.supportEmail),
    appMaintenance: r?.appMaintenance === true, appMaintenanceMessage: s(r?.appMaintenanceMessage),
    minAppVersion: s(r?.minAppVersion), latestAppVersion: s(r?.latestAppVersion), appStoreUrls: { ios: s(r?.appStoreUrls?.ios), android: s(r?.appStoreUrls?.android), androidOptin: s(r?.appStoreUrls?.androidOptin), customerIos: s(r?.appStoreUrls?.customerIos), customerAndroid: s(r?.appStoreUrls?.customerAndroid), customerAndroidOptin: s(r?.appStoreUrls?.customerAndroidOptin) },
    oauth: { google: !!r?.oauth?.google, apple: !!r?.oauth?.apple },
    flag: (k: string) => flags[k] === true,
  };
};
let featRaw: any = null; let featAt = 0; let featP: Promise<Features> | null = null; let featHydrated = false;
const featSubs = new Set<(f: Features) => void>();
const emit = () => { const f = makeFeatures(featRaw ?? OFF_RAW); featSubs.forEach((fn) => fn(f)); };
/** Runtime platform switches from the admin: <= 60 s cache, last good value persisted, re-read on foreground and after a backend FEATURE_DISABLED. */
export function platformFeatures(force = false): Promise<Features> {
  if (!force && featP && Date.now() - featAt < FEAT_TTL) return featP;
  featAt = Date.now();
  const p = (async () => {
    if (!featHydrated) { featHydrated = true; try { const v = await AsyncStorage.getItem(FEAT_KEY); if (v && !featRaw) featRaw = JSON.parse(v); } catch { /* none */ } }
    try {
      const r = await request<any>('/api/public/platform');
      if (r && typeof r === 'object') { featRaw = r; AsyncStorage.setItem(FEAT_KEY, JSON.stringify(r)).catch(() => {}); }
    } catch { featAt = Date.now() - FEAT_TTL + 5_000; /* retry soon, keep the last good value */ }
    const f = makeFeatures(featRaw ?? OFF_RAW); featSubs.forEach((fn) => fn(f)); return f;
  })();
  featP = p;
  return p;
}
setFeatureDisabledHandler(() => { platformFeatures(true); });
/** Non-hook consumers (the theme): called with every fresh read, and once now. */
export const featuresSubscribe = (fn: (f: Features) => void) => { featSubs.add(fn); platformFeatures(false).then(fn); };
export const featuresUnsubscribe = (fn: (f: Features) => void) => { featSubs.delete(fn); };
AppState.addEventListener('change', (st) => { if (st === 'active') platformFeatures(false); });
/** Platform-wide online payment switch (/api/public/platform onlinePayments). Missing or failing = off. */
export const onlinePaymentsOn = () => platformFeatures().then((f) => f.onlinePayments);
/** Live features for a screen: null until loaded, re-read when the app returns to the foreground. */
export function useFeatures(): Features | null {
  const [f, setF] = useState<Features | null>(null);
  useEffect(() => {
    let live = true;
    const fn = (x: Features) => live && setF(x);
    featSubs.add(fn);
    platformFeatures(false).then(fn);
    return () => { live = false; featSubs.delete(fn); };
  }, []);
  return f;
}
export const onlineSales = (salonId: Id) => request<OnlineSales>(`/api/public/salons/${encodeURIComponent(salonId)}/online-sales`);

export type WalletGift = { code: string; balance: number; initialAmount: number; status: string | null; expiresAt: string | null; businessName: string | null; businessId: string | null; currency: string | null };
export type Points = { businessId: string | null; businessName: string | null; points: number; worth: number | null; tier: { name: string | null; nextName: string | null; nextAtPoints: number | null; lifetimePoints: number } | null };
export type Wallet = { totalPoints: number; giftCards: WalletGift[]; points: Points[]; packages: any[] };
export const wallet = (tk: string): Promise<Wallet> => get<any>('/api/customer/wallet', tk).then((r) => ({
  totalPoints: num(r?.totalPoints) ?? 0,
  giftCards: (Array.isArray(r?.giftCards) ? r.giftCards : []).map((g: any): WalletGift => ({ code: String(g.code), balance: num(g.balance) ?? 0, initialAmount: num(g.initialAmount) ?? 0, status: str(g.status), expiresAt: str(g.expiresAt), businessName: str(g.businessName), businessId: g.businessId == null ? null : String(g.businessId), currency: str(g.currency) })),
  points: (Array.isArray(r?.loyalty) ? r.loyalty : Array.isArray(r?.points) ? r.points : Array.isArray(r?.balances) ? r.balances : []).map((p: any): Points => ({
    businessId: p.businessId == null ? null : String(p.businessId), businessName: str(p.businessName), points: num(p.points) ?? num(p.balance) ?? 0, worth: num(p.worth),
    tier: p.tier ? { name: str(p.tier.name), nextName: str(p.tier.nextName), nextAtPoints: num(p.tier.nextAtPoints), lifetimePoints: num(p.tier.lifetimePoints) ?? 0 } : null,
  })),
  packages: Array.isArray(r?.packages) ? r.packages : [],
}));
export const giftCheckout = (tk: string, salonId: Id, b: { amount: number; recipientName: string; recipientEmail: string; message?: string; locale: string; successUrl: string; cancelUrl: string }) =>
  request<{ checkoutUrl: string }>(`/api/customer/salons/${encodeURIComponent(salonId)}/gift-cards/checkout`, 'POST', b, tk);
export const claimGift = (tk: string, code: string) => request<{ code: string; balance: number; businessName: string | null }>('/api/customer/wallet/gift-card/claim', 'POST', { code }, tk);

export type LoyaltyCard = { id: string; name: string; visitsRequired: number; stamps: number; rewards: number; validUntil: string | null; reward: string | null; salon: string | null };
export const loyaltyCards = (tk: string) => get<any[]>('/api/customer/loyalty-cards', tk).then((r) => (Array.isArray(r) ? r : []).map((c): LoyaltyCard => ({
  id: String(c.card_id), name: String(c.name ?? ''), visitsRequired: num(c.visits_required) ?? 0, stamps: num(c.stamps) ?? 0, rewards: num(c.rewards_available) ?? 0, validUntil: str(c.valid_until), reward: str(c.reward_service_name), salon: str(c.business_name),
})));
export type Referral = { code: string; link: string; referrerPoints: number; newUserPoints: number; pending: number; qualified: number; pointsEarned: number; invites: { name: string; type: string; status: string; reward_points: number }[] };
export const referral = (tk: string) => get<any>('/api/referral/me', tk).then((r): Referral => ({
  code: String(r?.code ?? ''), link: String(r?.link ?? ''), referrerPoints: num(r?.referrerPoints) ?? 0, newUserPoints: num(r?.newUserPoints) ?? 0, pending: num(r?.pending) ?? 0, qualified: num(r?.qualified) ?? 0,
  pointsEarned: num(r?.pointsEarned) ?? 0, invites: Array.isArray(r?.invites) ? r.invites : [],
}));

export type SavedSalon = { id: string; name: string; address: string | null; category: string | null; coverUrl: string | null; rating: number | null; reviews: number };
export const favorites = (tk: string) => get<any[]>('/api/customer/favorites', tk).then((r) => (Array.isArray(r) ? r : []).map((x): SavedSalon => ({
  id: String(x.businessId ?? x.business_id ?? ''), name: str(x.name) ?? 'Salon', address: str(x.address) ?? str(x.businessAddress), category: str(x.category),
  coverUrl: assetUrl(str(x.coverImageUrl) ?? str(x.cover_image_url)), rating: num(x.ratingAverage) ?? num(x.rating_average), reviews: Number(x.reviewCount ?? x.review_count ?? 0),
})).filter((s) => s.id));
export const unfavorite = (tk: string, id: Id) => request<void>(`/api/customer/favorites/${encodeURIComponent(id)}`, 'DELETE', undefined, tk);
export const setFavorite = (tk: string, id: string, on: boolean) => request<void>(`/api/customer/favorites/${encodeURIComponent(id)}`, on ? 'PUT' : 'DELETE', undefined, tk);
export const favoriteIds = (tk: string): Promise<Set<string>> => favorites(tk).then((l) => new Set(l.map((x) => x.id)));
export const savedLooks = (tk: string) => get<any>('/api/customer/saved-looks?limit=50', tk).then((p) => (Array.isArray(p?.items) ? p.items : []).filter((x: any) => x?.photoUrl).map((r: any) => ({
  id: String(r.id), salonId: String(r.salonId ?? ''), salonName: String(r.salonName ?? ''), photoUrl: assetUrl(str(r.photoUrl)) ?? '', title: str(r.title), priceFrom: num(r.priceFrom), currency: str(r.currency),
})) as { id: string; salonId: string; salonName: string; photoUrl: string; title: string | null; priceFrom: number | null; currency: string | null }[]);
export const unsaveLook = (tk: string, id: string) => request<void>(`/api/customer/looks/${encodeURIComponent(id)}/save`, 'DELETE', undefined, tk);

export type Conversation = { conversationId: string; salonName: string; unread: number; lastMessageAt: string | null; /** ISO-8601 with Z; preferred when present (lastMessageAt is UTC wall time without a zone). */ lastMessageAtInstant?: string | null };
export type Message = { messageId: string; fromSalon: boolean; body: string; sentAt: string; sentAtInstant?: string | null; status?: 'sending' | 'failed' };
/** salonId / blockedByMe: the customer can report the chat and block the salon from it (Guideline 1.2). */
export type Thread = { conversationId: string; salonName: string; canSend: boolean; messages: Message[]; salonId?: string | null; blockedByMe?: boolean };
export const MESSAGE_MAX = 1000;
export const msg = {
  list: (tk: string) => get<Conversation[]>('/api/messaging/conversations', tk).then((r) => (Array.isArray(r) ? r : [])),
  get: (tk: string, id: string) => get<Thread>(`/api/messaging/conversations/${encodeURIComponent(id)}`, tk),
  open: (tk: string, salonId: Id) => request<Thread>(`/api/messaging/salons/${encodeURIComponent(salonId)}/conversation`, 'POST', {}, tk),
  send: (tk: string, id: string, body: string) => request<Message>(`/api/messaging/conversations/${encodeURIComponent(id)}/messages`, 'POST', { body }, tk),
  unread: (tk: string) => get<{ unread: number }>('/api/messaging/unread-count', tk).then((r) => r?.unread ?? 0).catch(() => 0),
  read: (tk: string, id: string) => request<void>(`/api/messaging/conversations/${encodeURIComponent(id)}/read`, 'POST', undefined, tk),
};

export type TicketCategory = 'BOOKING' | 'PAYMENT' | 'ACCOUNT' | 'BUG' | 'FEEDBACK' | 'OTHER';
export type TicketStatus = 'NEW' | 'OPEN' | 'WAITING_ON_USER' | 'RESOLVED' | 'CLOSED';
export type Ticket = { ref: string; category: TicketCategory; subject: string; status: TicketStatus; createdAt: string; lastMessageAt: string };
export type TicketMsg = { id: string; authorType: 'USER' | 'ADMIN' | 'SYSTEM'; authorName: string | null; body: string; createdAt: string };
export const support = {
  create: (tk: string, b: { category: TicketCategory; subject: string; message: string; locale?: string }) => request<Ticket>('/api/support/tickets', 'POST', b, tk),
  list: (tk: string) => get<Ticket[]>('/api/support/tickets', tk).then((r) => (Array.isArray(r) ? r : [])),
  get: (tk: string, ref: string) => get<{ ticket: Ticket; messages: TicketMsg[] }>(`/api/support/tickets/${encodeURIComponent(ref)}`, tk),
  reply: (tk: string, ref: string, body: string) => request<{ ticket: Ticket; messages: TicketMsg[] }>(`/api/support/tickets/${encodeURIComponent(ref)}/replies`, 'POST', { body }, tk),
  faq: (locale: string) => request<{ title: string; body: string }[]>(`/api/public/content?kind=faq&locale=${locale}`).then((r) => (Array.isArray(r) ? r : [])).catch(() => [] as { title: string; body: string }[]),
};

/** Stats on the Mən hub come from the bookings list (visits, distinct salons) and the saved lists. */
export const token = () => getSession()?.token ?? null;

export type InboxItem = { id: string; type: string; title: string; body: string; businessName: string | null; route: string | null; bookingId: string | null; conversationId: string | null; at: string | null; read: boolean };
const inboxData = (v: unknown): Record<string, any> => {
  if (v && typeof v === 'object') return v as Record<string, any>;
  if (typeof v === 'string' && v.trim().startsWith('{')) { try { const o = JSON.parse(v); return o && typeof o === 'object' ? o : {}; } catch { return {}; } }
  return {};
};
const normInbox = (r: any): InboxItem => {
  const d = inboxData(r?.data);
  return {
    id: String(r?.id ?? ''), type: String(r?.type ?? ''), title: String(r?.title ?? ''), body: String(r?.body ?? ''), businessName: str(r?.businessName),
    route: str(d.route), bookingId: str(d.bookingId), conversationId: str(d.conversationId),
    at: str(r?.createdAtInstant) ?? str(r?.createdAt), read: !!(r?.readAtInstant ?? r?.readAt),
  };
};
export const inbox = (tk: string) => get<any>('/api/notifications/inbox?limit=50', tk).then((r): { unread: number; items: InboxItem[] } => ({
  unread: Number(r?.unread) || 0,
  items: (Array.isArray(r?.items) ? r.items : []).map(normInbox).filter((x: InboxItem) => x.id).sort((a: InboxItem, b: InboxItem) => (Date.parse(b.at ?? '') || 0) - (Date.parse(a.at ?? '') || 0)),
}));
export const inboxUnread = (tk: string) => get<any>('/api/notifications/inbox/unread-count', tk).then((r) => Number(r?.count ?? r?.unread) || 0).catch(() => 0);
export const inboxReadAll = (tk: string) => request<void>('/api/notifications/inbox/read', 'POST', undefined, tk).catch(() => {});
export const inboxRead = (tk: string, id: string) => request<void>(`/api/notifications/inbox/${encodeURIComponent(id)}/read`, 'POST', undefined, tk).catch(() => {});

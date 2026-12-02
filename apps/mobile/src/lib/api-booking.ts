import { formatTotal } from '@booqi/shared/price';
import { ApiError, assetUrl, num, request, str } from './api';
import { invalidate } from './live';
import { mockBookings, mockCreate, mockEta, mockSalon, mockSlots } from './mocks-booking';

export { ApiError };
const MOCK = process.env.EXPO_PUBLIC_USE_MOCKS === '1';

/** After a booking mutation succeeds: every screen showing bookings, the home 'upcoming' card and the inbox reload (src/lib/live.ts); free slots changed too. */
function changed<T>(p: Promise<T>, slots = true): Promise<T> {
  return p.then((r) => { if (slots) clearSlotCache(); invalidate('bookings', 'notifications'); return r; });
}

export type BookQuestion = { text: string; required: boolean };
export type BookService = { id: string; name: string; price: number | null; durationMinutes: number; category: string | null; photoUrl: string | null; priceType?: string | null; priceMax?: number | null; questions?: BookQuestion[];
  /** A combo is one basket item; the server expands it into its steps (each with its own master and time). */ combo?: boolean; steps?: { serviceId: string; name: string; durationMinutes: number }[] };
export type BookStaff = { id: string; name: string; avatarUrl: string | null; rating: number | null; reviewCount: number; serviceIds: string[]; /** Per-service price override of this master (serviceId -> price). */ terms?: Record<string, number> };
export type SalonBook = {
  id: string; name: string; address: string | null; coverUrl: string | null; logoUrl: string | null; rating: number | null; reviewCount: number;
  currency: string | null; services: BookService[]; staff: BookStaff[]; cancellationWindowHours?: number | null;
};
/** One bookable chain. Every item carries its own master and its own start / end (parallel chains start together). */
export type BasketSlotItem = { serviceId: string; staffId: string | null; staffName: string | null; startTime?: string; endTime?: string; /** This master's price for the service, when the server sends it. */ price?: number | null; priceType?: string | null; /** Steps of one combo share these. */ packageId?: string | null; packageName?: string | null };
export type BasketSlot = { startTime: string; endTime: string; items: BasketSlotItem[]; /** The items come back in the order they will run, which is not the order the customer ticked. */ reordered?: boolean };
export type Booking = {
  id: string; salonId: string; salonName: string; serviceName: string; staffName: string | null; date: string; time: string; endTime: string;
  status: string; price: number | null; /** FIXED once the visit is paid (the price is final); FROM / RANGE until then. Missing = FIXED. */ priceType?: string | null; priceMax?: number | null; currency: string | null; coverUrl: string | null; address: string | null; lateMinutes: number | null; cancelledBy: string | null;
  serviceId?: string | null; staffId?: string | null;
  /** Rows of one combo share this id (null for an ordinary booking). */
  packageId?: string | null;
  /** Why the salon cancelled / declined, when the API says. */
  cancellationReason?: string | null;
  /** Rows of one multi-service visit share this id (the cart makes one booking per service). */
  visitId?: string | null;
  /** 0-based order of this part inside its visit. */
  visitIndex?: number | null;
  /** Set on the card of a multi-part visit (list / detail): the parts, in running order. */
  parts?: Booking[];
  /** The customer already reviewed this visit, when the API says so. */
  reviewed?: boolean;
};

const hm = (v: unknown) => String(v ?? '').slice(0, 5);
const parseQuestions = (raw: unknown): BookQuestion[] => (Array.isArray(raw) ? raw : [])
  .map((q: any) => ({ text: typeof q?.text === 'string' ? q.text.trim() : '', required: q?.required === true }))
  .filter((q) => q.text);
const parseTerms = (raw: unknown): Record<string, number> => {
  const out: Record<string, number> = {};
  (Array.isArray(raw) ? raw : []).forEach((x: any) => { const p = num(x?.price); if (x?.serviceId != null && p != null) out[String(x.serviceId)] = p; });
  return out;
};
/**
 * What this service costs with this master: the slot item's own price when the server sends it, else the master's override from the
 * profile, else the list price. Before a master is known the list price.
 */
export const linePrice = (salon: SalonBook | null, s: BookService, staffId: string | null, item?: BasketSlotItem | null): number | null => {
  if (item?.price != null) return item.price;
  const own = staffId ? salon?.staff.find((p) => p.id === staffId)?.terms?.[s.id] : undefined;
  return own ?? s.price;
};

export async function salonProfile(id: string): Promise<SalonBook | null> {
  if (MOCK) return mockSalon;
  const r = await request<any>(`/api/public/studios/${encodeURIComponent(id)}`).catch(() => null);
  if (!r) return null;
  const services: BookService[] = (Array.isArray(r.services) ? r.services : []).map((s: any) => ({
    id: String(s.id), name: String(s.name ?? ''), price: num(s.price), durationMinutes: num(s.durationMinutes) ?? 0, category: str(s.category), photoUrl: assetUrl(str(s.photoUrl)) ?? null,
    priceType: str(s.priceType), priceMax: num(s.priceMax), questions: parseQuestions(s.questions), combo: s.combo === true,
    steps: (Array.isArray(s.steps) ? s.steps : []).map((x: any) => ({ serviceId: String(x.serviceId), name: String(x.name ?? ''), durationMinutes: num(x.durationMinutes) ?? 0 })),
  }));
  const staff: BookStaff[] = (Array.isArray(r.staff) ? r.staff : []).map((p: any) => ({
    id: String(p.id), name: String(p.fullName ?? p.name ?? ''), avatarUrl: assetUrl(str(p.avatarUrl)) ?? null, rating: num(p.rating),
    reviewCount: typeof p.reviewCount === 'number' ? p.reviewCount : 0, serviceIds: Array.isArray(p.serviceIds) ? p.serviceIds.map(String) : [],
    terms: parseTerms(p.serviceTerms),
  }));
  return {
    id: String(r.id ?? id), name: String(r.name ?? ''), address: str(r.businessAddress) ?? str(r.address), coverUrl: assetUrl(str(r.coverImageUrl)) ?? null,
    logoUrl: assetUrl(str(r.logoUrl)) ?? null, rating: num(r.ratingAverage), reviewCount: typeof r.reviewCount === 'number' ? r.reviewCount : 0,
    currency: str(r.currency), services, staff, cancellationWindowHours: num(r.cancellationWindowHours),
  };
}

type SlotItems = { serviceId: string; staffId: string | null }[];
/** Rescheduling: the booking whose own time counts as free (needs the customer's token). Part of every cache key, so a reschedule never reuses a normal booking's days. */
export type SlotOpts = { excludeBookingId?: string; token?: string };
const ck = (salonId: string, o?: SlotOpts) => (o?.excludeBookingId ? `${salonId}#x${o.excludeBookingId}` : salonId);
const slotBody = (o: SlotOpts | undefined, b: Record<string, unknown>) => (o?.excludeBookingId ? { ...b, excludeBookingId: o.excludeBookingId } : b);
const itemsKeyOf = (items: SlotItems) => items.map((i) => `${i.serviceId}:${i.staffId ?? ''}`).join(',');
const parseSlots = (raw: any): BasketSlot[] => (Array.isArray(raw) ? raw : []).map((sl: any) => ({
  startTime: hm(sl.startTime), endTime: hm(sl.endTime), reordered: sl.reordered === true,
  items: (Array.isArray(sl.items) ? sl.items : []).map((i: any) => ({ serviceId: String(i.serviceId), staffId: i.staffId != null ? String(i.staffId) : null, staffName: str(i.staffName), startTime: i.startTime ? hm(i.startTime) : undefined, endTime: i.endTime ? hm(i.endTime) : undefined,
    price: num(i.price), priceType: str(i.priceType), packageId: i.packageId != null ? String(i.packageId) : null, packageName: str(i.packageName) })),
}));

/** Why a basket has no times (COMBO_NO_STEPS, TOO_MANY_STEPS, ONLINE_BOOKING_OFF, ...): the codes of the last response per salon + basket. */
const issueCodes = new Map<string, string[]>();
const rememberIssues = (salonId: string, items: SlotItems, raw: any) => {
  const codes = (Array.isArray(raw) ? raw : []).map((x: any) => String(x?.code ?? '')).filter(Boolean);
  if (codes.length) issueCodes.set(`${salonId}|${itemsKeyOf(items)}`, codes); else issueCodes.delete(`${salonId}|${itemsKeyOf(items)}`);
};
export const basketIssueCodes = (salonId: string, items: SlotItems): string[] => issueCodes.get(`${salonId}|${itemsKeyOf(items)}`) ?? [];

/** One in-memory cache for every day of a basket: key salon|items|date, ~60 s. Changing the date never refetches a cached day. */
const SLOT_TTL = 60_000;
const dayCache = new Map<string, { at: number; slots: BasketSlot[] }>();
const inflight = new Map<string, Promise<unknown>>();
const dayKey = (salonId: string, items: SlotItems, date: string) => `${salonId}|${itemsKeyOf(items)}|${date}`;
export const cachedDay = (salonId: string, items: SlotItems, date: string, o?: SlotOpts): BasketSlot[] | undefined => {
  const hit = dayCache.get(dayKey(ck(salonId, o), items, date));
  return hit && Date.now() - hit.at < SLOT_TTL ? hit.slots : undefined;
};
const putDay = (salonId: string, items: SlotItems, date: string, slots: BasketSlot[]) => { dayCache.set(dayKey(salonId, items, date), { at: Date.now(), slots }); };
/** After a booking is created or a 409: whatever was cached is stale. */
export const clearSlotCache = () => { dayCache.clear(); inflight.clear(); };
/** A slot request that never answers must not hold the time screen on a skeleton forever: it fails after 15 s and is retried by the caller. */
const timed = <T,>(p: Promise<T>, ms = 15_000): Promise<T> => new Promise<T>((resolve, reject) => {
  const t = setTimeout(() => reject(new ApiError('timeout', 0)), ms);
  p.then((v) => { clearTimeout(t); resolve(v); }, (e) => { clearTimeout(t); reject(e); });
});
const once = <T,>(key: string, run: () => Promise<T>): Promise<T> => {
  const cur = inflight.get(key) as Promise<T> | undefined;
  if (cur) return cur;
  const p = run().finally(() => { if (inflight.get(key) === p) inflight.delete(key); });
  inflight.set(key, p);
  return p;
};

/** Bookable start times on one date for the chosen services (uncached). Empty on failure. */
export async function basketSlots(salonId: string, date: string, items: SlotItems, o?: SlotOpts): Promise<BasketSlot[]> {
  if (MOCK) return mockSlots(date);
  const r = await request<any>(`/api/public/studios/${encodeURIComponent(salonId)}/basket/slots`, 'POST', slotBody(o, { date, items }), o?.excludeBookingId ? o.token : undefined).catch(() => null);
  return parseSlots(r?.slots);
}
/** One day through the cache; concurrent callers share one request. Failures are not cached. */
export function basketDay(salonId: string, date: string, items: SlotItems): Promise<BasketSlot[]> {
  const hit = cachedDay(salonId, items, date);
  if (hit) return Promise.resolve(hit);
  return once(`d|${dayKey(salonId, items, date)}`, async () => {
    if (MOCK) return mockSlots(date);
    const r = await timed(request<any>(`/api/public/studios/${encodeURIComponent(salonId)}/basket/slots`, 'POST', { date, items }));
    rememberIssues(salonId, items, r?.issues);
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
      const r = await timed(request<any>(`/api/public/studios/${encodeURIComponent(salonId)}/basket/slots/range`, 'POST', { from, days, items }));
      const rows: any[] = Array.isArray(r?.days) ? r.days : [];
      if (!rows.length) throw new ApiError('empty range', 404);
      rememberIssues(salonId, items, r?.issues ?? rows.find((x) => Array.isArray(x?.issues) && x.issues.length)?.issues);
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
export async function createBooking(token: string, p: { salonId: string; date: string; time: string; items: { serviceId: string; staffId: string | null; auto?: boolean; answers?: { question: string; answer: string }[] }[]; notes?: string }) {
  if (MOCK) { mockCreate(p.time); return { visitId: 'mock' } as { visitId: string; startTime?: string; endTime?: string; status?: string; items?: { status?: string }[] }; }
  return changed(request<{ visitId: string; startTime?: string; endTime?: string; status?: string; items?: { status?: string }[] }>('/api/customer/bookings/cart', 'POST', {
    businessId: p.salonId, appointmentDate: p.date, startTime: p.time, paymentPreference: 'SALON',
    items: p.items.map((i) => ({ serviceId: i.serviceId, ...(i.staffId ? { staffId: i.staffId, ...(i.auto ? { staffAutoAssigned: true } : {}) } : {}), ...(i.answers?.length ? { answers: i.answers } : {}) })),
    ...(p.notes ? { notes: p.notes } : {}),
  }, token));
}

/** One thing the customer books: an ordinary service, or a combo with its steps (slot items sharing a packageId). */
export type SlotUnit = {
  key: string; title: string; combo: boolean; price: number | null; from: boolean; priceType?: string | null; priceMax?: number | null;
  steps: { serviceId: string; name: string; staffId: string | null; staff: string | null; from: string | null; to: string | null }[];
};
/**
 * The basket as the chosen slot lays it out. Never matched by serviceId against the basket (a combo's slot items are its steps):
 * slot items are grouped by packageId, price = the items' own price, else the master's override / list price (a combo: its list price).
 */
export function slotUnits(salon: SalonBook | null, services: BookService[], slot: BasketSlot | null, picks: Record<string, { id: string; name: string } | null>, start = ''): SlotUnit[] {
  const names = new Map<string, string>();
  (salon?.services ?? []).forEach((s) => { names.set(s.id, s.name); (s.steps ?? []).forEach((x) => names.set(x.serviceId, x.name)); });
  services.forEach((s) => { names.set(s.id, s.name); (s.steps ?? []).forEach((x) => names.set(x.serviceId, x.name)); });
  const combos = services.filter((s) => s.combo);
  if (!slot) {
    return services.map((s) => ({ key: s.id, title: s.name, combo: !!s.combo, price: linePrice(salon, s, picks[s.id]?.id ?? null), from: s.priceType === 'FROM' || s.priceType === 'RANGE', priceType: s.priceType, priceMax: s.priceMax,
      steps: s.combo ? [] : [{ serviceId: s.id, name: s.name, staffId: picks[s.id]?.id ?? null, staff: picks[s.id]?.name ?? null, from: start || null, to: null }] }));
  }
  const units: SlotUnit[] = []; const paid = new Map<string, boolean>(); let nth = 0;
  slot.items.forEach((it, idx) => {
    const step = { serviceId: it.serviceId, name: names.get(it.serviceId) ?? '', staffId: it.staffId, staff: it.staffName ?? picks[it.serviceId]?.name ?? null, from: it.startTime ?? (start || null), to: it.endTime ?? null };
    if (it.packageId) {
      let u = units.find((x) => x.key === it.packageId);
      if (!u) { const c = combos[nth++]; u = { key: it.packageId, title: it.packageName ?? c?.name ?? '', combo: true, price: 0, from: c?.priceType === 'FROM' || c?.priceType === 'RANGE', steps: [] }; units.push(u); paid.set(it.packageId, true); }
      u.steps.push(step);
      if (it.price == null) paid.set(it.packageId, false); else u.price = (u.price ?? 0) + it.price;
    } else {
      const svc = services.find((x) => x.id === it.serviceId);
      const price = svc ? linePrice(salon, svc, it.staffId, it) : it.price ?? null;
      const kind = svc?.priceType ?? it.priceType ?? null; const exact = svc ? price === svc.price : false;
      units.push({ key: `${idx}`, title: step.name, combo: false, price, from: kind === 'FROM' || kind === 'RANGE', priceType: kind, priceMax: kind === 'RANGE' && exact ? svc?.priceMax ?? null : null, steps: [step] });
    }
  });
  // A combo whose steps carry no price falls back to the combo's own list price.
  let k = 0; units.forEach((u) => { if (u.combo) { if (paid.get(u.key) === false) u.price = combos[k]?.price ?? null; k++; } });
  return units;
}

const norm = (r: any): Booking => {
  const day = str(r.appointmentDate);
  const at = String(r.startAt ?? (day && r.startTime ? `${day}T${r.startTime}` : ''));
  const end = String(r.endAt ?? (day && r.endTime ? `${day}T${r.endTime}` : ''));
  return {
    id: String(r.id), salonId: String(r.companyId ?? r.businessId ?? ''), salonName: String(r.companyName ?? r.businessName ?? ''), serviceName: String(r.serviceName ?? ''),
    staffName: str(r.staffName), date: at.slice(0, 10), time: at.slice(11, 16), endTime: end.slice(11, 16), status: String(r.status ?? ''),
    price: num(r.priceAfterDiscount) ?? num(r.price), priceType: str(r.priceType), priceMax: num(r.priceMax), currency: str(r.currency), coverUrl: assetUrl(str(r.coverImageUrl)) ?? null, address: str(r.addressFull),
    lateMinutes: typeof r.lateMinutes === 'number' ? r.lateMinutes : null, cancelledBy: str(r.cancelledBy),
    cancellationReason: str(r.cancellationReason) ?? (r.cancelledBy && String(r.cancelledBy).toUpperCase() !== 'CUSTOMER' ? str(r.cancellationNote) : null),
    serviceId: str(r.serviceId), staffId: str(r.staffId), visitId: str(r.visitId), visitIndex: typeof r.visitIndex === 'number' ? r.visitIndex : null, reviewed: r.reviewed === true || r.hasReview === true || r.reviewId != null || r.reviewRating != null, packageId: r.packageId != null ? String(r.packageId) : null,
  };
};
/** priceType / priceMax of a visit made of several rows: FROM when any row is open, RANGE when all variable rows have a top. */
function visitKind(rows: Booking[]): { priceType: string; priceMax: number | null } {
  const t = formatTotal(rows.map((r) => ({ price: r.price, priceType: r.priceType, priceMax: r.priceMax })));
  return { priceType: t.kind, priceMax: t.kind === 'RANGE' ? t.max : null };
}
const STATUS_ORDER = ['PENDING', 'CONFIRMED', 'COMPLETED', 'NO_SHOW'];
/**
 * The rows of one visit as one booking: first start - last end, the services and masters of its parts, the visit total, and the
 * "worst" live status (pending before confirmed; all parts cancelled = cancelled). Parts are in running order (visitIndex, then time).
 */
export function mergeVisit(rows: Booking[]): Booking {
  const parts = [...rows].sort((a, b) => (a.visitIndex ?? 99) - (b.visitIndex ?? 99) || `${a.date}${a.time}`.localeCompare(`${b.date}${b.time}`));
  const first = parts[0];
  if (parts.length < 2) return first;
  const open = parts.filter((p) => !/CANCEL|DECLIN|REJECT/i.test(p.status));
  const shown = open.length ? open : parts;
  const status = STATUS_ORDER.find((s) => parts.some((p) => p.status.toUpperCase() === s)) ?? first.status;
  const samePkg = first.packageId && parts.every((p) => p.packageId === first.packageId) ? first.packageId : null;
  const staff = Array.from(new Set(shown.map((p) => p.staffName).filter(Boolean) as string[]));
  return {
    ...first, parts, status, packageId: samePkg, serviceName: shown.map((p) => p.serviceName).join(' + '), staffName: staff.length ? staff.join(', ') : null,
    time: shown[0].time, endTime: shown[shown.length - 1].endTime, price: shown.reduce<number | null>((a, p) => (a == null || p.price == null ? null : a + p.price), 0), ...visitKind(shown),
    reviewed: parts.some((p) => p.reviewed),
  };
}
/** The list with every multi-part visit folded into one card (rows without a visitId stay as they are). */
export function groupVisits(rows: Booking[]): Booking[] {
  const out: Booking[] = []; const seen = new Map<string, Booking[]>();
  rows.forEach((r) => { if (!r.visitId) { out.push(r); return; } const g = seen.get(r.visitId); if (g) g.push(r); else { const n = [r]; seen.set(r.visitId, n); out.push(r); } });
  return out.map((r) => (r.visitId && (seen.get(r.visitId)?.length ?? 0) > 1 ? mergeVisit(seen.get(r.visitId) as Booking[]) : r));
}

/** Last list fetched: the detail screen opens from it at once instead of refetching the whole list on every tap. */
let bookingCache: Booking[] = [];
export const cachedBookings = () => bookingCache;
export async function listBookings(token: string): Promise<Booking[]> {
  if (MOCK) return (bookingCache = mockBookings());
  const rows = await request<any[]>('/api/customer/bookings', 'GET', undefined, token);
  return (bookingCache = (Array.isArray(rows) ? rows : []).map(norm));
}

/** Name of the combo a booking row belongs to (rows carry only its id): looked up once per salon in the public profile. Null for an ordinary booking. */
const profiles = new Map<string, Promise<SalonBook | null>>();
export const packageTitle = (salonId: string, packageId?: string | null): Promise<string | null> => {
  if (!packageId) return Promise.resolve(null);
  if (!profiles.has(salonId)) profiles.set(salonId, salonProfile(salonId).catch(() => null));
  return (profiles.get(salonId) as Promise<SalonBook | null>).then((sp) => sp?.services.find((x) => x.id === packageId)?.name ?? null);
};

/** Every status named on purpose, so an unknown one is never shown as "confirmed". */
export type StatusTag = { label: string; tone: 'ok' | 'wait' | 'muted' };
export const bookingStatusTag = (b: Pick<Booking, 'status'>): StatusTag => {
  const s = b.status.toUpperCase();
  if (s === 'PENDING') return { label: 'Təsdiq gözləyir', tone: 'wait' };
  if (s === 'CONFIRMED') return { label: 'Təsdiqlənib', tone: 'ok' };
  if (s === 'COMPLETED') return { label: 'Tamamlanıb', tone: 'ok' };
  if (s === 'NO_SHOW') return { label: 'Gəlmədiniz', tone: 'muted' };
  if (/DECLIN|REJECT/.test(s)) return { label: 'Salon qəbul etmədi', tone: 'muted' };
  if (s.includes('CANCEL')) return { label: 'Ləğv edilib', tone: 'muted' };
  return { label: b.status ? b.status.charAt(0).toUpperCase() + b.status.slice(1).toLowerCase().replace(/_/g, ' ') : '', tone: 'muted' };
};
/** Declined, cancelled or never-showed: nothing left to do with the booking. */
export const isClosedStatus = (status: string) => /CANCEL|DECLIN|REJECT|NO_SHOW/i.test(status);

/** Contract section 6: own booking, same day only. */
export const lateBooking = (token: string, id: string, minutes: number) =>
  changed(MOCK ? Promise.resolve({ id, lateMinutes: minutes }) : request<{ id: string; lateMinutes: number }>(`/api/customer/bookings/${encodeURIComponent(id)}/late`, 'POST', { minutes }, token), false);

/** Moves one booking to another offered time (same service, same person). 409 when the time is gone. */
export const rescheduleBooking = (token: string, id: string, date: string, time: string) =>
  changed(MOCK ? Promise.resolve({}) : request<unknown>(`/api/customer/bookings/${encodeURIComponent(id)}`, 'PUT', { appointmentDate: date, startTime: time }, token));

/** Moves the whole multi-service visit (every part keeps its master where possible). 409 when the time no longer fits the chain. */
export const rescheduleVisit = (token: string, visitId: string, date: string, time: string) =>
  changed(MOCK ? Promise.resolve({}) : request<unknown>(`/api/customer/bookings/visit/${encodeURIComponent(visitId)}/reschedule`, 'POST', { appointmentDate: date, startTime: time }, token));

/**
 * A readable reason for a failed booking call: specific Azerbaijani text for the known server messages, the server's own sentence when it
 * is one, else `fallback`.
 */
export function bookingErrorText(e: unknown, fallback: string): string {
  if (!(e instanceof ApiError)) return fallback;
  const m = String(e.message ?? '').trim();
  const ask = /please answer:\s*(.+)$/i.exec(m);
  if (ask) return `«${ask[1].trim()}» sualına cavab verin.`;
  if (/already booked|no longer|not available|taken/i.test(m)) return 'Bu vaxt artıq tutulub. Başqa vaxt seçin.';
  if (/multi-service visit cannot be moved/i.test(m)) return 'Bu rezerv çox xidmətli ziyarətin hissəsidir. Bütün ziyarətin vaxtını dəyişin.';
  if (/cannot be moved/i.test(m)) return 'Bu rezervin vaxtını dəyişmək olmur. Ləğv edib yenisini yarada bilərsiniz.';
  if (/cannot book online|booked online|onlayn rezerv/i.test(m)) return 'Bu salonda onlayn rezerv hazırda mümkün deyil.';
  if (/in the past/i.test(m)) return 'Keçmiş vaxta rezerv etmək olmur.';
  if (e.status >= 400 && e.status < 500 && m.includes(' ') && m.length <= 160 && !/^HTTP \d+/.test(m) && !/^[{<]/.test(m)) return m;
  return fallback;
}

export const cancelBooking = (token: string, id: string, reason?: string) =>
  changed(MOCK ? Promise.resolve() : request<void>(`/api/customer/bookings/${encodeURIComponent(id)}/cancel`, 'POST', reason ? { reason } : undefined, token));
/** Cancels every part of a multi-service visit at once. */
export const cancelVisit = (token: string, visitId: string, reason?: string) =>
  changed(MOCK ? Promise.resolve({}) : request<unknown>(`/api/customer/bookings/visit/${encodeURIComponent(visitId)}/cancel`, 'POST', reason ? { reason } : undefined, token));

/** Leave time hint. Null when the server has none or on failure; lat/lng optional. */
export type BookingEta = { minutesUntilStart: number; leaveBy: string | null; travelMinutes: number | null; distanceKm: number | null };
export const bookingEta = (token: string, id: string, pos?: { lat: number; lng: number } | null) =>
  MOCK ? Promise.resolve(mockEta()) : request<BookingEta>(`/api/customer/bookings/${encodeURIComponent(id)}/eta${pos ? `?lat=${pos.lat}&lng=${pos.lng}` : ''}`, 'GET', undefined, token).catch(() => null);

/** Review of a finished visit: businessId is the salon, appointmentId the booking. */
export const submitReview = (token: string, p: { salonId: string; appointmentId: string; rating: number; comment?: string }) =>
  changed(MOCK ? Promise.resolve({}) : request<unknown>('/api/reviews', 'POST', { businessId: p.salonId, appointmentId: p.appointmentId, rating: p.rating, ...(p.comment ? { comment: p.comment } : {}) }, token), false);

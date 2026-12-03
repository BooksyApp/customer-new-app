import { isMarketplaceHost } from "@/lib/whiteLabel";
import { ilk100Member } from "@/lib/ilk100";
import { TERMS_VERSION } from "./legal";
import { clientMarket } from "./market";
import { renewSession } from "./sessionStore";
import { ApiError, num, str } from "@booqi/shared/api/core";
import { formatTotal } from "@booqi/shared/price";
import { APP_AUDIENCE } from "@booqi/shared/api/audience";
import { apiFetch } from "./apiFetch";
import { soonText, onFeatureDisabled } from "./features";

/** A string array from the wire; undefined when absent so the caller falls back to `category`. */
const strList = (v: unknown): string[] | undefined => {
  if (!Array.isArray(v)) return undefined;
  const out = v.map((x) => str(x)).filter((x): x is string => !!x);
  return out.length ? out : undefined;
};

/** UUID migration: a public id is the row's UUID string — never a number. */
export type Id = string;

/** FG-W4-02: what the public consent form link returns. */
export interface ConsentFormView {
  formName: string;
  expiresAt: string;
  status: "OPEN" | "SIGNED" | "EXPIRED";
  signedName?: string;
  signedAt?: string;
  fields?: ConsentFormViewField[];
}

export interface ConsentFormViewField {
  key: string;
  type: "TEXT" | "LONG_TEXT" | "YES_NO" | "CHOICE" | "DATE" | "CONSENT" | "SIGNATURE";
  labelAz: string;
  labelEn: string;
  labelRu: string;
  options: string[];
  required: boolean;
  sensitive: boolean;
}
/**
 * The API, mirroring customer-app/api.ts.
 *
 * Same endpoints, same shapes, same fallbacks — the web is the same product on a bigger
 * screen, and two clients that disagree about the contract is how half this system's bugs
 * happened. Anything added here should be added there, and the reverse.
 */

const PRODUCTION_API_BASE = "https://srv1946733.hstgr.cloud";

/**
 * Where the API is, from where the call is being made.
 *
 * Server-side rendering runs inside the container, on the same docker network as the API,
 * so it talks to `app:8080` directly: going out to the public hostname and back in means
 * DNS, TLS and a hairpin through the host's own NAT for every page render — which fails
 * outright on some setups and is slow on the rest. The browser has no such shortcut and
 * uses the public origin, which is also what the CSP names.
 */
export function apiBase(): string {
  if (typeof window === "undefined") {
    return process.env.API_INTERNAL_BASE || process.env.NEXT_PUBLIC_API_BASE || PRODUCTION_API_BASE;
  }
  // A salon's own domain (white-label) proxies /api itself: same origin, so no CORS and no third-party cookies.
  if (!isMarketplaceHost(window.location.hostname)) return "";
  return process.env.NEXT_PUBLIC_API_BASE || PRODUCTION_API_BASE;
}

const HOLDER_KEY = "booqi.holderKey";

/**
 * A random id for this browser tab, kept in sessionStorage: it is what makes a slot hold
 * "mine". Empty on the server and when storage is blocked, in which case holds simply do
 * not apply.
 */
export function holderKey(): string {
  if (typeof window === "undefined") return "";
  try {
    let key = window.sessionStorage.getItem(HOLDER_KEY);
    if (!key) {
      key = (window.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`).replace(/[^a-zA-Z0-9-]/g, "");
      window.sessionStorage.setItem(HOLDER_KEY, key);
    }
    return key;
  } catch {
    return "";
  }
}

export type PackageStep = {
  position: number;
  serviceId: Id;
  serviceName: string;
  staffId: Id | null;
  staffName: string | null;
  parallel: boolean;
  durationMinutes: number;
  price: number;
};

export type PublicPackage = {
  serviceId: Id;
  maxPartySize: number;
  steps: PackageStep[];
  totalDurationMinutes: number;
  totalPrice: number;
};

export type PackageSlots = {
  date: string;
  partySize: number;
  maxPartySize: number;
  durationMinutes: number;
  availableSlots: string[];
  price: number;
  slotPrices?: Record<string, number> | null;
};

export type PackageBookingResult = {
  visitId: string;
  partySize: number;
  price: number;
  startTime: string;
  endTime: string;
  items: { id: string; serviceId: Id; appointmentDate: string; startTime: string; endTime: string; status: string; price: number; serviceName?: string; staffName?: string }[];
  depositCheckoutUrl?: string | null;
};

export { ApiError };

/**
 * A photo uploaded to booqi comes back as "/api/public/uploads/<id>.jpg". Pages render it in
 * the customer's browser, so it is made absolute against the public API origin (the same
 * origin in production; another port in development). Anything else is returned unchanged.
 */
export function assetUrl(url: string | null | undefined): string | null {
  if (!url) return null;
  if (!url.startsWith("/api/")) return url;
  return `${(process.env.NEXT_PUBLIC_API_BASE || PRODUCTION_API_BASE).replace(/\/+$/, "")}${url}`;
}

/** The API's answer when a business or booqi-staff account tries to sign in here. */
export type WrongAccount = "business" | "staff";

export function wrongAccount(e: unknown): WrongAccount | null {
  if (!(e instanceof ApiError) || e.status !== 403) return null;
  if (e.message === "ACCOUNT_IS_BUSINESS") return "business";
  if (e.message === "ACCOUNT_IS_ADMIN") return "staff";
  return null;
}

/** FG-W6-04: the public view of a payment link. The amount is the server's. */
export type PayLinkView = {
  status: "OPEN" | "PAID" | "EXPIRED" | "CANCELLED";
  amount: number;
  currency: string;
  salonName: string;
  serviceName: string;
  date: string;
  time: string;
  payable: boolean;
};

/** UI2-WEBA-044: an extra a customer can add to a service. Price in the salon's currency. */
export type SalonAddon = { id: Id; name: string; description?: string | null; price: number; /** FIXED | FROM; add-ons have no top. */ priceType?: string | null; duration: number };
/** UI2-WEBA-045: what a salon sells at the counter (no online purchase). */
export type SalonMembershipPlan = {
  id: Id; name: string; description?: string | null; price: number; billingPeriodMonths: number;
  discountPercent: number; includedSessions: number; serviceId?: Id | null; serviceName?: string | null;
};
export type SalonPackageOffer = {
  id: Id; name: string; description?: string | null; price: number; sessionsTotal: number;
  validDays?: number | null; serviceId?: Id | null; serviceName?: string | null;
};
/** UI2-WEBB-042: a membership the customer holds. */
export type MyMembership = {
  id: Id; status: string; renews_at: string; sessions_remaining: number; name: string; price: number;
  discount_percent: number; included_sessions: number; business_id: Id; business_name: string | null;
};

export type OnlineSales = {
  enabled: boolean;
  currency: string;
  giftCards: { enabled: boolean; min?: number; max?: number; presets?: number[] };
  wallet: { enabled: boolean };
  shop: { enabled: boolean; products: { id: string; name: string; price: number; available: number }[] };
};
export type GiftCardPurchase = {
  amount: number;
  recipientName: string;
  recipientEmail: string;
  message?: string;
  locale: string;
  successUrl: string;
  cancelUrl: string;
};
export type SalonWallet = {
  enabled: boolean;
  currency: string;
  min: number;
  max: number;
  credit: number;
  balance: number;
};
export type ShopPurchase = {
  items: { productId: string; quantity: number }[];
  useWallet: boolean;
  locale: string;
  successUrl: string;
  cancelUrl: string;
};
export type ShopOrderView = {
  id: string;
  ref: string;
  salon_name: string;
  business_id: Id;
  status: "PENDING_PAYMENT" | "PAID" | "READY" | "PICKED_UP" | "CANCELLED" | "EXPIRED";
  total: number;
  currency: string;
  created_at: string;
  items: { name: string; unit_price: number; quantity: number }[];
};

function readAnonId(): string | null {
  try {
    return localStorage.getItem("booqi.vid");
  } catch {
    return null;
  }
}

export async function request<T>(
  path: string,
  method: "GET" | "POST" | "PUT" | "DELETE" = "GET",
  body?: unknown,
  token?: string | null,
  retried = false
): Promise<T> {
  // ADS-01: a booking is credited to the promotion this visitor last tapped, by the same anonymous id.
  const viewer =
    method === "POST" && path.startsWith("/api/customer/bookings") && typeof window !== "undefined"
      ? readAnonId()
      : null;
  const res = await apiFetch(`${apiBase()}${path}`, {
    method,
    headers: {
      ...(body ? { "Content-Type": "application/json" } : {}),
      ...(viewer ? { "X-Booqi-Viewer": viewer } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
    cache: "no-store",
  });

  // The customer's day-long access token ran out: renew once and repeat the request.
  if (res.status === 401 && token && !retried && typeof window !== "undefined") {
    const renewed = await renewSession(apiBase());
    if (renewed) return request<T>(path, method, body, renewed, true);
  }

  if (!res.ok) {
    let message = `Request failed (${res.status})`;
    let data: unknown = null;
    try {
      const payload = await res.json();
      data = payload;
      // The API answers RFC 7807 problem details; the human sentence is `detail`.
      message = payload?.detail || payload?.message || payload?.error || message;
    } catch {
      // A non-JSON error body is still an error; keep the status message.
    }
    // Backend "Tezliklə" refusals: the localized coming-soon line, never a generic error.
    const code = res.status === 403 && data && typeof data === "object" ? (data as { code?: unknown }).code : null;
    if (code === "ONLINE_PAYMENT_DISABLED" || code === "FEATURE_DISABLED") onFeatureDisabled(); // re-read the flags now: the UI hides the feature
    if (code === "ONLINE_PAYMENT_DISABLED") message = soonText("pay");
    else if (code === "FEATURE_DISABLED") message = soonText((data as { flag?: unknown }).flag === "promotions" ? "promo" : "feat");
    throw new ApiError(message, res.status, data);
  }
  // 204 has no body: calling .json() on it throws, which is how the app used to report a
  // successful delete as a failure.
  if (res.status === 204) return undefined as T;
  return (await res.json()) as T;
}

/**
 * null when the API said the thing does not exist (404); anything else — the API down
 * mid-deploy, a 5xx — is rethrown so the page shows its error screen. Treating every
 * failure as "not found" told customers a salon had closed during each deploy, and served
 * search engines a 404 for it.
 */
export function nullIfNotFound<T>(promise: Promise<T>): Promise<T | null> {
  return promise.catch((e) => {
    if (e instanceof ApiError && e.status === 404) return null;
    throw e;
  });
}

/** Tries each path in turn. Some routes exist under two names across deploys. */
async function requestWithFallback<T>(
  paths: string[],
  method: "GET" | "POST" | "PUT" | "DELETE" = "GET",
  body?: unknown,
  token?: string | null
): Promise<T> {
  let lastError: unknown;
  for (const path of paths) {
    try {
      return await request<T>(path, method, body, token);
    } catch (e) {
      lastError = e;
      if (e instanceof ApiError && e.status !== 404) throw e;
    }
  }
  throw lastError instanceof Error ? lastError : new Error("Request failed");
}

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export type PublicSalon = {
  id: Id;
  /** The salon's logo (absolute URL), null when it has none. */
  logoUrl: string | null;
  /** Public URL reference, "krakow-cuts_482913". Null from an older server. */
  slug: string | null;
  name: string;
  /** ISO 4217, the salon's own. Null from a server that does not send it yet. */
  currency: string | null;
  businessAddress: string | null;
  latitude: number | null;
  longitude: number | null;
  minPrice: number | null;
  hasTeam: boolean;
  coverImageUrl: string | null;
  /** Null when nobody has reviewed it — that is "new", not a low score. */
  ratingAverage: number | null;
  reviewCount: number;
  createdAt: string | null;
  recentBookings: number;
  category: string | null;
  /** All the salon's categories, primary first. Absent on an older server: use `category`. */
  categories?: string[];
  /** False when the salon is listed but takes bookings by phone only. */
  onlineBookingEnabled: boolean;
  /** The platform has checked this salon. Decided in the back office. */
  verified: boolean;
  /** Paid or promoted placement, while it lasts. Said out loud on the card. */
  featured: boolean;
  /** ADS-01: signed token of a served promoted slot; echoed back when the card is viewable or tapped. */
  promoToken?: string | null;
  /** LR-14: in the "İlk 100" cohort (raw membership; shown only while the flag is on). */
  ilk100Member?: boolean;
  /** LR-14: show the "İlk 100" badge — membership AND the `ilk100_home` flag. */
  ilk100?: boolean;
  /** The best percentage this salon has off right now, or null when nothing is on offer. */
  discountPercent: number | null;
  /** The day that offer stops, so a cached page can retire its own badge. */
  discountEndsOn: string | null;
  /** Bayesian "top rated" score from the server; null when unreviewed or an older server. */
  /** City resolved by the server from coordinates; null when not near a known city. */
  city?: string | null;
  timezone?: string | null;
  ratingScore?: number | null;
  /** The service matching the search text (`q`), with the price the customer pays. */
  matchedService?: { name: string; price: number; durationMinutes: number } | null;
  /** Open right now (Asia/Baku hours, closures applied); null from an older server. */
  openNow?: boolean | null;
  /** "HH:mm": next opening when closed / closing time when open. */
  opensAt?: string | null;
  closesAt?: string | null;
  /** Most booked services of the last 30 days (max 3). */
  topServices?: string[];
  /** Up to 3 photos: gallery, then approved looks (absolute URLs). */
  photos?: string[];
  /** Bookings of the last 7 days, not cancelled. */
  weeklyBookings?: number;
};

export type PublicService = {
  id: Id;
  name: string;
  description?: string | null;
  price?: number | null;
  durationMinutes?: number | null;
  category?: string | null;
  /** Service photo (else newest approved look of it); null when none. */
  photoUrl?: string | null;
  /** What the price was before the offer. Null when there is no offer. */
  originalPrice?: number | null;
  discountPercent?: number | null;
  discountLabel?: string | null;
  /** The day the offer stops. Null means it runs until the salon stops it. */
  discountEndsOn?: string | null;
  /** The salon comes to the customer / it happens online, rather than at the salon. */
  mobileService?: boolean;
  /** FG-W3-02: travel fee added to the price of a mobile service, and where it is offered. */
  travelFee?: number | null;
  serviceArea?: string | null;
  virtualAppointment?: boolean;
  /** What the salon asks when this is booked. */
  questions?: { text: string; required: boolean }[];
  /** The salon's note shown once this is booked. */
  messageToClient?: string | null;
  /** Set client-side: with "any specialist" and differing prices, `price` is the lowest ("from"). */
  priceFrom?: boolean;
  /** FIXED / FROM ("minimum") / RANGE: FROM prices must read "from X", RANGE "min–max". */
  priceType?: string | null;
  /** RANGE: the top of the price (`price` is the bottom). Null otherwise. */
  priceMax?: number | null;
  /** A combo is one bookable item; the server expands it into these steps (each with its own master and time). */
  combo?: boolean;
  steps?: { serviceId: Id; name: string; durationMinutes: number }[];
};

/** A public id as the API sends it (UUID string); a legacy number is kept as its string. */
function idOf(value: unknown): Id | null {
  if (typeof value === "string" && value.trim()) return value.trim();
  if (typeof value === "number" && Number.isFinite(value)) return String(value);
  return null;
}

/** FG-B-08: one photo from a specialist's "Works" gallery (public salon endpoint). */
export type StaffWorkPhoto = { id: Id; staffId: Id; url: string; caption?: string | null };

export type PublicStaff = {
  id: Id;
  name: string;
  role?: string | null;
  avatarUrl?: string | null;
  /** 1-decimal average of reviews; null when unrated. */
  rating?: number | null;
  reviewCount?: number | null;
  /** Services this person can be booked for; absent from an older server. */
  serviceIds?: Id[];
  /** Earliest free start in the next two weeks, salon-local ISO datetime; null when none. */
  nextFree?: string | null;
  /** Services where this person has their own price and/or duration (null = the service's own). */
  serviceTerms?: { serviceId: Id; price: number | null; durationMinutes: number | null }[];
};

/**
 * Staff come back as `fullName`, services as `name`, and older rows as neither.
 *
 * Normalised on the way in rather than guarded at every render: the salon page crashed
 * on `member.name.charAt(0)` for a whole salon because one row did not have the field
 * this type promised — a 500 on a public page, from a missing initial.
 */
function normalizeStaff(raw: unknown): PublicStaff[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .map((row) => {
      const r = row as Record<string, unknown>;
      const name =
        str(r.name) ??
        str(r.fullName) ??
        [str(r.firstName), str(r.lastName)].filter(Boolean).join(" ").trim();
      return {
        id: String(r.id ?? ""),
        name: name || "Team member",
        role: str(r.role) ?? str(r.position),
        avatarUrl: assetUrl(str(r.avatarUrl)),
        rating: num(r.rating),
        reviewCount: num(r.reviewCount),
        serviceIds: Array.isArray(r.serviceIds) ? r.serviceIds.map(idOf).filter((x): x is Id => x !== null) : undefined,
        nextFree: str(r.nextFree),
        serviceTerms: Array.isArray(r.serviceTerms)
          ? (r.serviceTerms as Record<string, unknown>[])
              .map((x) => ({ serviceId: idOf(x?.serviceId) ?? "", price: num(x?.price), durationMinutes: num(x?.durationMinutes) }))
              .filter((x) => x.serviceId !== "")
          : undefined,
      };
    })
    .filter((member) => member.id !== "");
}

function normalizeServices(raw: unknown): PublicService[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .map((row) => {
      const r = row as Record<string, unknown>;
      return {
        id: String(r.id ?? ""),
        name: str(r.name) ?? str(r.serviceName) ?? "Service",
        description: str(r.description),
        price: num(r.price),
        priceType: str(r.priceType),
        priceFrom: str(r.priceType)?.toUpperCase() === "FROM",
        priceMax: num(r.priceMax),
        combo: r.combo === true,
        steps: Array.isArray(r.steps)
          ? (r.steps as Record<string, unknown>[])
              .map((x) => ({ serviceId: idOf(x?.serviceId) ?? "", name: str(x?.name) ?? "", durationMinutes: num(x?.durationMinutes) ?? 0 }))
              .filter((x) => x.serviceId !== "")
          : [],
        durationMinutes: num(r.durationMinutes) ?? num(r.duration),
        category: str(r.category) ?? str(r.categoryName),
        photoUrl: assetUrl(str(r.photoUrl)),
        originalPrice: num(r.originalPrice),
        discountPercent: num(r.discountPercent),
        discountLabel: str(r.discountLabel),
        discountEndsOn: str(r.discountEndsOn),
        mobileService: r.mobileService === true,
        travelFee: num(r.travelFee),
        serviceArea: str(r.serviceArea),
        virtualAppointment: r.virtualAppointment === true,
        questions: Array.isArray(r.questions)
          ? (r.questions as Record<string, unknown>[])
              .map((q) => ({ text: str(q?.text) ?? "", required: q?.required === true }))
              .filter((q) => q.text)
          : [],
        messageToClient: str(r.messageToClient),
      };
    })
    .filter((service) => service.id !== "");
}

function normalizeReviews(raw: unknown): PublicReview[] {
  if (!Array.isArray(raw)) return [];
  return raw.map((row) => {
    const r = row as Record<string, unknown>;
    return {
      id: String(r.id ?? ""),
      rating: num(r.rating),
      comment: str(r.comment),
      createdAt: str(r.createdAt),
      staffId: idOf(r.staffId),
      authorName: str(r.authorName),
      serviceName: str(r.serviceName),
      services: Array.isArray(r.services)
        ? (r.services as Record<string, unknown>[]).map((s) => ({ name: str(s?.name) ?? "", staffName: str(s?.staffName) })).filter((s) => s.name)
        : undefined,
      staffName: str(r.staffName),
      reply: str(r.reply),
      photos: Array.isArray(r.photos) ? r.photos.map((p) => assetUrl(String(p))).filter((p): p is string => !!p) : [],
      staffAvatarUrl: assetUrl(str(r.staffAvatarUrl)),
    };
  });
}

export type PublicReview = {
  id: Id;
  /** The salon's public answer. The manager app says replies are public; the site dropped it. */
  reply?: string | null;
  rating: number | null;
  comment: string | null;
  createdAt: string | null;
  staffId: Id | null;
  authorName: string | null;
  serviceName?: string | null;
  /** Every service of the reviewed visit (one for an ordinary booking). */
  services?: { name: string; staffName?: string | null }[];
  staffName?: string | null;
  /** Photos the customer attached (absolute URLs), at most three. */
  photos: string[];
  /** The stylist's photo (absolute URL), or null for initials. */
  staffAvatarUrl: string | null;
};

export type BusinessHoursItem = {
  dayOfWeek: string;
  openTime: string | null;
  closeTime: string | null;
  isOpen: boolean;
};

/**
 * The server answers with `enabled` / `startTime` / `endTime`; this file had invented
 * `isOpen` / `openTime` / `closeTime`. Every field read came back undefined, so the
 * About tab printed "Closed" seven times for a salon that is open seven days — the app
 * reads the same endpoint and shows the real times.
 */
function normalizeHours(rows: unknown): BusinessHoursItem[] {
  if (!Array.isArray(rows)) return [];
  return rows
    .map((row) => {
      const r = row as Record<string, unknown>;
      const open = str(r.startTime) ?? str(r.openTime);
      const close = str(r.endTime) ?? str(r.closeTime);
      return {
        dayOfWeek: String(r.dayOfWeek ?? ""),
        openTime: open,
        closeTime: close,
        // `enabled === false` is a closed day; a missing flag with real times is open.
        isOpen: r.enabled === false || r.isOpen === false ? false : Boolean(open && close),
      };
    })
    .filter((row) => row.dayOfWeek);
}

export type PublicSalonProfile = {
  /** The salon's own accent colour (#RRGGBB) from Branding. Used as a small accent only. */
  brandColor?: string | null;
  /** FG-W3-08: ticked health and safety practices (HEALTH codes) and the salon's own note. */
  healthSafety?: string[];
  healthSafetyNote?: string | null;
  /** UI2-HUBA-038: upcoming closures / custom-hours days. */
  closures?: { startDate: string; endDate: string; closed: boolean; openTime: string | null; closeTime: string | null }[];
  id: Id;
  /** The salon's logo (absolute URL), null when it has none. */
  logoUrl: string | null;
  /** The salon's gallery (absolute URLs). */
  photos: string[];
  /** Public URL reference, "krakow-cuts_482913". Null from an older server. */
  slug: string | null;
  name: string;
  businessAddress: string | null;
  phone: string | null;
  /** The salon's own site, always http(s) — null when unset or not a web address. */
  website: string | null;
  about: string | null;
  latitude: number | null;
  longitude: number | null;
  coverImageUrl: string | null;
  category: string | null;
  /** All the salon's categories, primary first. Absent on an older server: use `category`. */
  categories?: string[];
  depositPercent: number | null;
  cancellationWindowHours: number | null;
  lateCancellationFee: number | null;
  minBookingNoticeMinutes: number | null;
  maxBookingDaysAhead: number | null;
  onlineBookingEnabled: boolean;
  /** ISO 4217, from the salon's country. Null when the server did not send one. */
  city?: string | null;
  timezone?: string | null;
  currency: string | null;
  /** The platform has checked this salon. Set in the back office. */
  verified: boolean;
  /** LR-14: in the "İlk 100" cohort; the page shows the badge only while the flag is on. */
  ilk100Member?: boolean;
  services: PublicService[];
  staff: PublicStaff[];
  reviews: PublicReview[];
  /** Bookings in the last 7 days (profile field `weekBookings`); null on an older server. */
  weekBookings?: number | null;
  /** Average of the visible reviews, 1 decimal; null when there are none. */
  ratingAverage?: number | null;
  reviewCount?: number;
};

/** A row of GET /api/customer/waitlist. Ids may be legacy numbers or public UUIDs. */
export type WaitlistEntry = {
  id: string | number;
  businessId: string | number | null;
  serviceId: string | number | null;
  staffId: string | number | null;
  preferredDate: string | null;
  /** WAITING, NOTIFIED (told a slot opened), BOOKED or CANCELLED. */
  status: string;
  businessName: string | null;
  serviceName: string | null;
  staffName?: string | null;
  /** Last day of a date range (null = just preferredDate). */
  preferredEndDate?: string | null;
  /** "MORNING,EVENING": the parts of the day they can come in; empty = any time. */
  timeOfDay?: string | null;
  preferredTime?: string | null;
  /** A freed time is held for them until this moment (ISO, salon server time). */
  holdUntil?: string | null;
  /** True while a held time can still be claimed with one tap. */
  claimable?: boolean;
  offerDate?: string;
  offerStartTime?: string;
  offerStaffName?: string | null;
};

/** What the claim page shows for one waitlist offer. */
export type WaitlistOffer = {
  status: string;
  claimable: boolean;
  businessId: string | number | null;
  serviceId: string | number | null;
  businessName: string | null;
  serviceName: string | null;
  staffName: string | null;
  date?: string;
  startTime?: string;
  holdUntil: string | null;
};

export type CustomerBooking = {
  /** UUID string — the numeric id is no longer sent. */
  id: string;
  /** ISO 4217 of the salon booked — bookings can span salons in different countries. */
  currency: string | null;
  /** Taken from a gift card when it was booked and not put back. */
  prepaidAmount: number;
  companyId: Id;
  companyName: string;
  /** FG-W4-13: the salon's Google review link, offered after a 4 or 5 star review. */
  googleReviewUrl: string | null;
  /** For moving the booking to another time with the same service and person. */
  serviceId: Id | null;
  staffId: Id | null;
  serviceName: string | null;
  /** One visit with several services is one row each, sharing this id. */
  visitId?: string | null;
  /** True when the master was picked by the server ("any master"), so a move may pick another. */
  staffAutoAssigned?: boolean;
  /** The salon's note about the service, and how it is delivered. */
  messageToClient?: string | null;
  mobileService?: boolean;
  virtualAppointment?: boolean;
  answers?: { question: string; answer: string }[];
  /** Every service of that visit in time order, e.g. ["Haircut", "Beard trim"]. */
  visitServices?: string[];
  /** Who cancelled it (CUSTOMER, SALON or SYSTEM) and what they said, when it was cancelled. */
  cancelledBy?: string | null;
  cancellationNote?: string | null;
  /** A visit that still goes ahead, one of whose services the salon cancelled. */
  updatedBySalon?: boolean;
  /** FG-W4-02: open consent-form links for this visit (the owner's own bookings only; signed or expired forms are left out). */
  formUrls?: string[];
  /** Every row of the visit, earliest first, when this booking stands for a whole visit. */
  visitItems?: CustomerBooking[];
  staffName: string | null;
  startAt: string;
  endAt: string;
  status: string;
  price: number | null;
  /** FIXED once the visit is paid (the price is final); FROM / RANGE before. Missing = FIXED. */
  priceType?: string | null;
  priceMax?: number | null;
  priceAfterDiscount: number | null;
  paymentStatus: string | null;
  coverImageUrl: string | null;
  latitude: number | null;
  longitude: number | null;
  addressFull: string | null;
  /** The salon's number, so the details page can offer a call rather than a search. */
  businessPhone: string | null;
  reviewRating: number | null;
  /** The customer already reviewed this booking (any review, not only a rating). */
  reviewed?: boolean;
  /** Rows of one combo share this id (null for an ordinary booking). */
  packageId?: string | null;
  /** 0-based order of this row inside its visit. */
  visitIndex?: number | null;
  /** Why the salon cancelled / declined, when the API says (else the customer's own note). */
  cancellationReason?: string | null;
  notes: string | null;
  depositAmount: number | null;
  depositPaid: boolean | null;
  depositCheckoutUrl: string | null;
};

export type AuthResponse = { token: string; fullName: string; email: string; refreshToken?: string };
/** Sign-up answered "prove the address first" (email OTP): no session yet, a six-digit code is in the inbox. */
export type VerifyNeeded = { verify: true; email: string; resendAfterSeconds: number };
export const isVerifyNeeded = (r: AuthResponse | VerifyNeeded): r is VerifyNeeded => (r as VerifyNeeded).verify === true;
function signupResult(raw: unknown, email: string): AuthResponse | VerifyNeeded {
  const r = (raw ?? {}) as Record<string, unknown>;
  if (r.verificationRequired === true) return { verify: true, email: str(r.email) ?? email, resendAfterSeconds: num(r.resendAfterSeconds) ?? 60 };
  return normalizeAuth(raw, email);
}

/**
 * The auth endpoints answer with `accessToken` and a flat name, not `token`.
 *
 * Both were guessed here and both were wrong: sign-in stored `undefined` as the session,
 * so every signed-in page behaved as if nobody was signed in.
 */
function normalizeAuth(raw: unknown, fallbackEmail: string): AuthResponse {
  const r = (raw ?? {}) as Record<string, unknown>;
  const token = str(r.accessToken) ?? str(r.token);
  if (!token) throw new ApiError("The server did not return a session.", 500);
  const first = str(r.firstName) ?? "";
  const last = str(r.lastName) ?? "";
  return {
    token,
    fullName: str(r.fullName) ?? `${first} ${last}`.trim(),
    email: str(r.email) ?? fallbackEmail,
    refreshToken: str(r.refreshToken) ?? undefined,
  };
}

// ---------------------------------------------------------------------------
// Normalisers — the API answers under more than one shape across deploys.
// ---------------------------------------------------------------------------


function normalizeSalon(raw: Record<string, unknown>): PublicSalon | null {
  const rawId = raw?.id ?? raw?.businessId ?? raw?.studioId;
  if (rawId == null || rawId === "") return null;
  const id = String(rawId);
  return {
    currency: str(raw?.currency),
    id,
    slug: str(raw?.slug),
    logoUrl: assetUrl(str(raw?.logoUrl)),
    name: String(raw?.name ?? raw?.studioName ?? raw?.businessName ?? "Salon"),
    businessAddress: str(raw?.businessAddress) ?? str(raw?.address),
    latitude: num(raw?.latitude),
    longitude: num(raw?.longitude),
    minPrice: num(raw?.minPrice),
    hasTeam: Boolean(raw?.hasTeam),
    coverImageUrl: assetUrl(str(raw?.coverImageUrl)),
    ratingAverage: num(raw?.ratingAverage),
    reviewCount: typeof raw?.reviewCount === "number" ? raw.reviewCount : 0,
    createdAt: str(raw?.createdAt),
    recentBookings: typeof raw?.recentBookings === "number" ? raw.recentBookings : 0,
    category: str(raw?.category),
    categories: strList(raw?.categories),
    // Absent on an older server means "yes": a salon must not drop out of booking
    // because a field was added after it was deployed.
    onlineBookingEnabled: raw?.onlineBookingEnabled !== false,
    // Both default to false rather than true: an older server that does not send them
    // should show no badge, never a badge nobody granted.
    verified: raw?.verified === true,
    featured: raw?.featured === true,
    promoToken: str(raw?.promoToken),
    ilk100Member: ilk100Member({ id, slug: raw?.slug, ilk100: raw?.ilk100, ilk100Status: raw?.ilk100Status }),
    ilk100: false,
    discountPercent:
      typeof raw?.discountPercent === "number" && raw.discountPercent > 0 ? raw.discountPercent : null,
    discountEndsOn: str(raw?.discountEndsOn),
    city: str(raw?.city),
    timezone: str(raw?.timezone),
    ratingScore: num(raw?.ratingScore),
    matchedService: normalizeMatched(raw?.matchedService),
    openNow: typeof raw?.openNow === "boolean" ? raw.openNow : null,
    opensAt: str(raw?.opensAt),
    closesAt: str(raw?.closesAt),
    topServices: Array.isArray(raw?.topServices) ? (raw.topServices as unknown[]).map((x) => String(x)).filter(Boolean).slice(0, 3) : [],
    photos: Array.isArray(raw?.photos) ? (raw.photos as unknown[]).map((x) => assetUrl(String(x))).filter((x): x is string => !!x).slice(0, 3) : [],
    weeklyBookings: typeof raw?.weeklyBookings === "number" ? raw.weeklyBookings : 0,
  };
}

function normalizeMatched(raw: unknown): PublicSalon["matchedService"] {
  const r = raw as Record<string, unknown> | null;
  if (!r || typeof r !== "object") return null;
  const price = num(r.price);
  const name = str(r.name);
  if (price == null || !name) return null;
  return { name, price, durationMinutes: num(r.durationMinutes) ?? 0 };
}

function normalizeProfile(raw: Record<string, unknown>, id: Id): PublicSalonProfile {
  return {
    id: String(raw?.id ?? id),
    brandColor: /^#[0-9A-Fa-f]{6}$/.test(String(raw?.brandColor ?? "")) ? String(raw?.brandColor) : null,
    healthSafety: Array.isArray(raw?.healthSafety) ? raw.healthSafety.filter((c): c is string => typeof c === "string") : [],
    healthSafetyNote: str(raw?.healthSafetyNote),
    closures: Array.isArray(raw?.closures)
      ? (raw.closures as Record<string, unknown>[]).map((c) => ({
          startDate: String(c.startDate ?? ""),
          endDate: String(c.endDate ?? ""),
          closed: c.closed !== false,
          openTime: str(c.openTime),
          closeTime: str(c.closeTime),
        }))
      : [],
    city: str(raw?.city),
    timezone: str(raw?.timezone),
    slug: str(raw?.slug),
    logoUrl: assetUrl(str(raw?.logoUrl)),
    name: String(raw?.name ?? raw?.studioName ?? raw?.businessName ?? "Salon"),
    businessAddress: str(raw?.businessAddress) ?? str(raw?.address),
    phone: str(raw?.phone),
    website: webAddress(str(raw?.website)),
    about: str(raw?.about) ?? str(raw?.description),
    latitude: num(raw?.latitude),
    longitude: num(raw?.longitude),
    coverImageUrl: assetUrl(str(raw?.coverImageUrl)),
    category: str(raw?.category),
    categories: strList(raw?.categories),
    depositPercent: num(raw?.depositPercent),
    cancellationWindowHours: num(raw?.cancellationWindowHours),
    lateCancellationFee: num(raw?.lateCancellationFee),
    minBookingNoticeMinutes: num(raw?.minBookingNoticeMinutes),
    maxBookingDaysAhead: num(raw?.maxBookingDaysAhead),
    onlineBookingEnabled: raw?.onlineBookingEnabled !== false,
    currency: typeof raw?.currency === "string" && raw.currency ? (raw.currency as string) : null,
    // False rather than true when absent: an older server should show no badge, never a
    // badge nobody granted.
    verified: raw?.verified === true,
    ilk100Member: ilk100Member({ id: raw?.id, slug: raw?.slug, ilk100: raw?.ilk100, ilk100Status: raw?.ilk100Status }),
    services: normalizeServices(raw?.services),
    staff: normalizeStaff(raw?.staff),
    weekBookings: typeof raw?.weekBookings === "number" ? (raw.weekBookings as number) : null,
    ratingAverage: num(raw?.ratingAverage),
    reviewCount: typeof raw?.reviewCount === "number" ? raw.reviewCount : 0,
    reviews: normalizeReviews(raw?.reviews),
    photos: Array.isArray(raw?.photos)
      ? (raw.photos as unknown[]).map((p) => assetUrl(String(p))).filter((p): p is string => !!p)
      : [],
  };
}

// ---------------------------------------------------------------------------
// Calls
// ---------------------------------------------------------------------------


/**
 * What the back office decided, before the page renders anything.
 *
 * The settings existed and the endpoint existed; nothing read it, so turning on
 * maintenance in the admin app changed precisely nothing on the site.
 */
export type PlatformSettings = {
  appMaintenance: boolean;
  appMaintenanceMessage: string;
  minAppVersion: string;
  webMaintenance: boolean;
  webMaintenanceMessage: string;
  announcement: string;
  customerSignupsOpen: boolean;
  businessSignupsOpen: boolean;
  defaultMap: { lat: number; lng: number; zoom: number };
  countries: { code: string; name: string; currency: string; default_locale?: string | null; center_lat?: number | null; center_lng?: number | null }[];
  /** Which features the back office has switched on. Flat key -> boolean. */
  flags: Record<string, boolean>;
  /** booqi-wide customer wallet; false (default) hides every wallet page and link. */
  walletEnabled?: boolean;
  /** Stripe is on: the booking flow may offer "Pay online now". Absent from an older server. */
  onlinePayments?: boolean;
  /** Client ids for "Continue with Google/Apple"; null/absent = not configured, no button. */
  oauth?: { google: string | null; apple: string | null };
  /** A-06: set by ops in the admin; empty = not offered. */
  supportEmail?: string;
  supportWhatsapp?: string;
  /** FG-B-01: tracker ids from the admin; empty/absent = nothing loads. Loaded only after consent. */
  metaPixelId?: string;
  gaMeasurementId?: string;
};

export const PLATFORM_FALLBACK: PlatformSettings = {
  appMaintenance: false,
  appMaintenanceMessage: "",
  minAppVersion: "",
  webMaintenance: false,
  webMaintenanceMessage: "",
  announcement: "",
  customerSignupsOpen: true,
  businessSignupsOpen: true,
  defaultMap: { lat: 50.0614, lng: 19.9366, zoom: 12 },
  countries: [],
  flags: {},
};


/**
 * A booking, as the list actually sends it.
 *
 * The API answers with `appointmentDate` + `startTime` + `businessName`; this page wants
 * `startAt` and `companyName`. The web was taking the response raw and casting it, so
 * every field it reads was undefined and Activity showed nothing even when the booking
 * existed. The app has normalized this since it was built — same shape, same rules.
 */
function normalizeBooking(raw: unknown): CustomerBooking | null {
  const r = raw as Record<string, unknown>;
  const id = typeof r?.id === "string" ? r.id.trim() : "";
  if (!id) return null;

  const companyId = String(r?.companyId ?? r?.businessId ?? "");
  const date = str(r?.appointmentDate);
  // A date and a time, or an instant. Neither is guaranteed, and a booking with no
  // readable time is still a booking the customer has.
  const startAt =
    str(r?.startAt) ??
    (date && str(r?.startTime) ? `${date}T${String(r.startTime)}` : new Date().toISOString());
  const endAt =
    str(r?.endAt) ?? (date && str(r?.endTime) ? `${date}T${String(r.endTime)}` : startAt);

  return {
    prepaidAmount: num(r?.prepaidAmount) ?? 0,
    currency: str(r?.currency),
    id,
    companyId,
    companyName:
      str(r?.companyName) ?? str(r?.businessName) ?? `Salon #${companyId || "?"}`,
    googleReviewUrl: str(r?.googleReviewUrl),
    serviceName: str(r?.serviceName),
    visitId: str(r?.visitId),
    staffAutoAssigned: r?.staffAutoAssigned === true,
    cancelledBy: str(r?.cancelledBy),
    cancellationNote: str(r?.cancellationNote),
    messageToClient: str(r?.messageToClient),
    mobileService: r?.mobileService === true,
    virtualAppointment: r?.virtualAppointment === true,
    answers: Array.isArray(r?.answers) ? (r.answers as { question: string; answer: string }[]) : [],
    serviceId: idOf(r?.serviceId),
    staffId: idOf(r?.staffId),
    staffName: str(r?.staffName),
    startAt,
    endAt,
    status: str(r?.status) ?? "BOOKED",
    price: num(r?.price),
    priceType: str(r?.priceType),
    priceMax: num(r?.priceMax),
    priceAfterDiscount: num(r?.priceAfterDiscount),
    paymentStatus: str(r?.paymentStatus),
    coverImageUrl: assetUrl(str(r?.coverImageUrl)),
    latitude: num(r?.latitude),
    longitude: num(r?.longitude),
    addressFull: str(r?.businessAddress) ?? str(r?.addressFull),
    businessPhone: str(r?.businessPhone) ?? str(r?.phone),
    reviewRating: num(r?.reviewRating),
    reviewed: r?.reviewed === true || r?.hasReview === true || r?.reviewId != null || num(r?.reviewRating) != null,
    packageId: r?.packageId != null ? String(r.packageId) : null,
    visitIndex: typeof r?.visitIndex === "number" ? r.visitIndex : null,
    cancellationReason:
      str(r?.cancellationReason) ??
      (r?.cancelledBy && String(r.cancelledBy).toUpperCase() !== "CUSTOMER" ? str(r?.cancellationNote) : null),
    notes: str(r?.notes),
    depositAmount: num(r?.depositAmount),
    depositPaid: r?.depositPaid === true,
    formUrls: Array.isArray(r?.formUrls) ? r.formUrls.filter((u): u is string => typeof u === "string" && u.startsWith("https://")) : [],
    depositCheckoutUrl: str(r?.depositCheckoutUrl),
  };
}


/** A salon the customer kept, as the favourites list sends it. */
export type SavedSalon = {
  businessId: Id;
  name: string;
  address: string | null;
  category: string | null;
  coverImageUrl: string | null;
  ratingAverage: number | null;
  reviewCount: number;
};

/**
 * A visit booked with several services arrives as one row per service. The customer
 * booked one thing, so show one: the earliest start to the latest end, the services
 * joined, the money added up. The rows stay on `visitItems` for the detail page and for
 * cancelling the whole visit.
 */
/** priceType / priceMax of a visit made of several rows: FROM when any row is open, RANGE when every variable row has a top. */
function visitPriceKind(rows: CustomerBooking[]): { priceType: string; priceMax: number | null } {
  const t = formatTotal(rows.map((r) => ({ price: r.priceAfterDiscount ?? r.price, priceType: r.priceType, priceMax: r.priceMax })));
  return { priceType: t.kind, priceMax: t.kind === "RANGE" ? t.max : null };
}

export function mergeVisits(rows: CustomerBooking[]): CustomerBooking[] {
  const byVisit = new Map<string, CustomerBooking[]>();
  for (const b of rows) if (b.visitId) byVisit.set(b.visitId, [...(byVisit.get(b.visitId) ?? []), b]);
  const out: CustomerBooking[] = [];
  const done = new Set<string>();
  // The worst live state of the visit wins (pending before confirmed), as in the mobile app.
  const STATUS_ORDER = ["PENDING", "CONFIRMED", "COMPLETED", "NO_SHOW"];
  for (const b of rows) {
    const group = b.visitId ? byVisit.get(b.visitId) : undefined;
    if (!group || group.length < 2) {
      out.push(b);
      continue;
    }
    if (done.has(b.visitId as string)) continue;
    done.add(b.visitId as string);
    // Running order: the salon's visit index, then the start time.
    const items = [...group].sort((x, y) => (x.visitIndex ?? 99) - (y.visitIndex ?? 99) || x.startAt.localeCompare(y.startAt));
    const open = items.filter((i) => !/CANCEL|DECLIN|REJECT/i.test(i.status));
    // What still stands drives the card: times, names and money leave out a cancelled
    // service (it stays on visitItems, struck through on the detail page).
    const basis = open.length > 0 ? open : items;
    const lead = basis[0];
    const sum = (f: (i: CustomerBooking) => number | null | undefined) => basis.reduce((n, i) => n + Number(f(i) ?? 0), 0);
    const status = STATUS_ORDER.find((s) => items.some((i) => i.status.toUpperCase() === s)) ?? lead.status;
    const pkg = items[0].packageId;
    out.push({
      ...basis[0],
      id: items[0].id,
      serviceName: basis.map((i) => i.serviceName).filter(Boolean).join(" + ") || basis[0].serviceName,
      visitServices: basis.map((i) => i.serviceName).filter((n): n is string => !!n),
      visitItems: items,
      // One combo: every row carries its id. Else no single name for the card.
      packageId: pkg && items.every((i) => i.packageId === pkg) ? pkg : null,
      startAt: basis[0].startAt,
      endAt: basis.reduce((m, i) => (i.endAt > m ? i.endAt : m), basis[0].endAt),
      status,
      cancelledBy: open.length > 0 ? null : lead.cancelledBy,
      cancellationNote: items.find((i) => i.cancellationNote)?.cancellationNote ?? null,
      cancellationReason: items.find((i) => i.cancellationReason)?.cancellationReason ?? null,
      reviewed: items.some((i) => i.reviewed),
      // Some service of a visit that goes ahead was cancelled by the salon.
      updatedBySalon: open.length > 0 && items.some((i) => i.status === "CANCELLED" && i.cancelledBy === "SALON"),
      price: sum((i) => i.price),
      ...visitPriceKind(basis),
      priceAfterDiscount: basis.some((i) => i.priceAfterDiscount != null) ? sum((i) => i.priceAfterDiscount ?? i.price) : basis[0].priceAfterDiscount,
      prepaidAmount: sum((i) => i.prepaidAmount),
      depositAmount: sum((i) => i.depositAmount),
      paymentStatus: basis.every((i) => i.paymentStatus === "PAID") ? "PAID" : lead.paymentStatus,
    });
  }
  return out;
}

/** FG-W1-12: free seats per slot of a group class, keyed `${serviceId}|${date}` (empty for normal services). */
export const slotSeats: Record<string, Record<string, number>> = {};

/** FG-W4-06: the salon's peak percent and each slot's final price, keyed `${serviceId}|${date}`; absent when the service has no peak rules. */
export const slotPeak: Record<string, { percent: number; prices: Record<string, number> }> = {};

export type BasketSlotItem = {
  serviceId: Id;
  staffId: Id | null;
  staffName: string | null;
  staffAutoAssigned: boolean;
  startTime: string;
  endTime: string;
  /** This master's price for the service, when the server sends it (else: master override, else list price). */
  price?: number | null;
  priceType?: string | null;
  /** Steps of one combo share packageId / packageName. */
  packageId?: Id | null;
  packageName?: string | null;
};
export type BasketIssue = {
  index: number;
  serviceId: Id;
  code: "STAFF_CANNOT_DO" | "NO_STAFF";
  staffWhoCan: { staffId: Id; name: string }[];
};
export type BasketSlotsResult = {
  date: string;
  allowParallel: boolean;
  nearestDate: string | null;
  issues: BasketIssue[];
  slots: { startTime: string; endTime: string; parallel: boolean; /** Items come back in the order they will run, not the order ticked. */ reordered: boolean; items: BasketSlotItem[] }[];
};

/** A real work a salon uploaded and booqi approved (GET /api/public/looks). */
export type Look = {
  id: string; salonId: string; salonName: string; salonSlug: string | null; salonCity: string | null; salonLogoUrl: string | null;
  photoUrl: string; title: string | null; serviceId: string | null; serviceName: string | null; staffId: string | null; staffName: string | null; staffAvatarUrl: string | null;
  priceFrom: number | null; currency: string | null; durationMinutes: number | null; tags: string[]; category: string | null;
  weeklyBookings: number; saveCount: number; createdAt: string | null; distanceKm: number | null; savedByMe?: boolean; likeCount: number;
};
export type StoryItem = { id: string; kind: "PHOTO" | "VIDEO"; url: string; caption: string | null; createdAt: string | null; seen: boolean };
export type StoryRing = { salonId: string; name: string; salonSlug: string | null; coverUrl: string | null; lookCount: number; seenByMe: boolean; items?: StoryItem[] };
const normLook = (r: Record<string, unknown>): Look => ({
  id: String(r.id), salonId: String(r.salonId ?? ""), salonName: String(r.salonName ?? ""), salonSlug: str(r.salonSlug), salonCity: str(r.salonCity), salonLogoUrl: assetUrl(str(r.salonLogoUrl)),
  photoUrl: assetUrl(str(r.photoUrl)) ?? "", title: str(r.title), serviceId: r.serviceId == null ? null : String(r.serviceId), serviceName: str(r.serviceName), staffId: r.staffId == null ? null : String(r.staffId),
  staffName: str(r.staffName), staffAvatarUrl: assetUrl(str(r.staffAvatarUrl)), priceFrom: num(r.priceFrom), currency: str(r.currency), durationMinutes: num(r.durationMinutes),
  tags: Array.isArray(r.tags) ? (r.tags as unknown[]).map(String) : [], category: str(r.category), weeklyBookings: num(r.weeklyBookings) ?? 0, saveCount: num(r.saveCount) ?? 0, likeCount: num(r.likeCount) ?? 0,
  createdAt: str(r.createdAt), distanceKm: num(r.distanceKm), savedByMe: r.savedByMe === true,
});
export const lookPage = (p: unknown) => {
  const o = (p ?? {}) as { items?: Record<string, unknown>[]; nextCursor?: string | number | null };
  return { items: (Array.isArray(o.items) ? o.items : []).filter((x) => x && x.photoUrl).map(normLook), nextCursor: o.nextCursor == null ? null : String(o.nextCursor) };
};

export const api = {
  /** W02 feed. `mode` forYou | nearby | trend; nearby needs lat+lng. Empty until salons upload looks. */
  looks: (p: { mode?: "forYou" | "nearby" | "trend"; category?: string; lat?: number; lng?: number; limit?: number; cursor?: string | null } = {}) => {
    const q = new URLSearchParams({ mode: p.mode ?? "forYou", limit: String(p.limit ?? 24) });
    if (p.category) q.set("category", p.category);
    if (p.lat != null && p.lng != null) { q.set("lat", String(p.lat)); q.set("lng", String(p.lng)); }
    if (p.cursor) q.set("cursor", p.cursor);
    return request<unknown>(`/api/public/looks?${q}`).then(lookPage).catch(() => lookPage(null));
  },
  look: (id: string) => request<Record<string, unknown>>(`/api/public/looks/${encodeURIComponent(id)}`).then(normLook).catch(() => null),
  /** Customer token: studios the customer is likely to book next (booked categories first, busiest first). [] on any failure. */
  recommendations: (token: string, limit = 6) =>
    request<unknown[]>(`/api/me/recommendations?limit=${limit}`, "GET", undefined, token)
      .then((rows) => (Array.isArray(rows) ? rows : []).map((r) => normalizeSalon(r as Record<string, unknown>)).filter((x): x is PublicSalon => !!x))
      .catch(() => [] as PublicSalon[]),
  /** Next free times per salon (card pills): { [salonId]: ["2026-11-22T14:30", ...] }. {} on failure. */
  nextFreeSlots: (ids: string[], limit = 3) =>
    ids.length ? request<Record<string, string[]>>(`/api/public/salons/next-free-slots?ids=${ids.slice(0, 12).map(encodeURIComponent).join(",")}&limit=${limit}`).catch(() => ({} as Record<string, string[]>)) : Promise.resolve({} as Record<string, string[]>),
  /** Salon cards of a campaign: ilk100 | discount | sponsored. [] on failure. */
  campaigns: (kind: "ilk100" | "discount" | "sponsored", limit = 12) =>
    request<unknown[]>(`/api/public/salons/campaigns?kind=${kind}&limit=${limit}`).then((rows) => (Array.isArray(rows) ? rows : []).map((r) => normalizeSalon(r as Record<string, unknown>)).filter((x): x is PublicSalon => !!x)).catch(() => [] as PublicSalon[]),
  /** Public trending salons (guest "Tövsiyə"). [] on failure. */
  trending: (limit = 8) =>
    request<unknown[]>(`/api/public/salons/trending?limit=${limit}`).then((rows) => (Array.isArray(rows) ? rows : []).map((r) => normalizeSalon(r as Record<string, unknown>)).filter((x): x is PublicSalon => !!x)).catch(() => [] as PublicSalon[]),
  /** Curated real customer reviews for the home page. [] when none or on failure. */
  featuredReviews: (limit = 3) =>
    request<Record<string, unknown>[]>(`/api/public/salons/featured-reviews?limit=${limit}`).then((rows) => (Array.isArray(rows) ? rows : []).map((r) => ({ id: String(r.id ?? ""), rating: Number(r.rating ?? 5), comment: String(r.comment ?? "").trim(), authorName: String(r.authorName ?? ""), salonName: String(r.salonName ?? "") })).filter((r) => r.comment && r.salonName)).catch(() => [] as { id: string; rating: number; comment: string; authorName: string; salonName: string }[]),
  /** Curated salons: cover + photos only, best first (keeps photo-less fixtures out). Falls back to the plain list when empty. */
  showcase: (limit = 60) =>
    request<unknown[]>(`/api/public/salons/showcase?limit=${limit}`).then((rows) => (Array.isArray(rows) ? rows : []).map((r) => normalizeSalon(r as Record<string, unknown>)).filter((r): r is PublicSalon => r !== null)).catch(() => [] as PublicSalon[]),
  /** Stories v2 rings (salon-posted photo/video, 24 h). Signed-in: per-item seen, unseen rings first. [] when none or on failure. */
  storiesV2: (token?: string | null) =>
    request<Record<string, unknown>[]>(token ? "/api/customer/stories/v2?limit=20" : "/api/public/salons/stories?limit=20", "GET", undefined, token ?? undefined).then((rows) => (Array.isArray(rows) ? rows : []).map((r): StoryRing => {
      const items = (Array.isArray(r.items) ? (r.items as Record<string, unknown>[]) : []).map((i): StoryItem => ({ id: String(i.id), kind: i.kind === "VIDEO" ? "VIDEO" : "PHOTO", url: assetUrl(str(i.url)) ?? "", caption: str(i.caption), createdAt: str(i.createdAt), seen: i.seen === true })).filter((i) => i.url);
      return { salonId: String(r.salonId), name: String(r.name ?? ""), salonSlug: str(r.salonSlug), coverUrl: assetUrl(str(r.coverUrl) ?? str(r.logoUrl)), lookCount: items.length, seenByMe: r.seenByMe === true, items };
    }).filter((r) => r.items && r.items.length)).catch(() => [] as StoryRing[]),
  storyV2Seen: (token: string, storyId: string) => request<void>(`/api/customer/stories/v2/${encodeURIComponent(storyId)}/seen`, "POST", undefined, token).catch(() => undefined),
  reportLook: (token: string, id: string, reason?: string) => request<void>(`/api/customer/looks/${encodeURIComponent(id)}/report`, "POST", reason ? { reason } : {}, token),
  weeklyTopLook: () => request<Record<string, unknown>>("/api/public/looks/weekly-top").then(normLook).catch(() => null),
  stories: (token?: string | null) => request<Record<string, unknown>[]>(token ? "/api/customer/stories?limit=20" : "/api/public/stories?limit=20", "GET", undefined, token ?? undefined).then((rows) => (Array.isArray(rows) ? rows : []).map((r): StoryRing => ({ salonId: String(r.salonId), name: String(r.name ?? ""), salonSlug: str(r.salonSlug), coverUrl: assetUrl(str(r.coverUrl)), lookCount: num(r.lookCount) ?? 0, seenByMe: r.seenByMe === true }))).catch(() => [] as StoryRing[]),
  /** Signed-in: marks a salon's stories seen (ring turns grey until the salon posts a newer look). */
  storySeen: (token: string, salonId: string) => request<void>(`/api/customer/stories/${encodeURIComponent(salonId)}/seen`, "POST", undefined, token).catch(() => undefined),
  likeLook: (token: string, id: string, liked: boolean) => request<void>(`/api/customer/looks/${encodeURIComponent(id)}/like`, liked ? "DELETE" : "POST", undefined, token),
  saveLook: (token: string, id: string, saved: boolean) => request<void>(`/api/customer/looks/${encodeURIComponent(id)}/save`, saved ? "DELETE" : "POST", undefined, token),
  savedLooks: (token: string) => request<unknown>("/api/customer/saved-looks?limit=50", "GET", undefined, token).then(lookPage).catch(() => lookPage(null)),
  /** Tells the salon the customer is running late (1..120 minutes, booking's own day). */
  /** When to leave (straight-line hint). lat/lng optional: without them leaveBy and travelMinutes are null. */
  bookingEta: (token: string, id: string, pos?: { lat: number; lng: number } | null) =>
    request<{ minutesUntilStart: number; leaveBy: string | null; travelMinutes: number | null; distanceKm: number | null }>(`/api/customer/bookings/${encodeURIComponent(id)}/eta${pos ? `?lat=${pos.lat}&lng=${pos.lng}` : ""}`, "GET", undefined, token).catch(() => null),
  lateBooking: (token: string, id: string, minutes: number) => request<{ id: string; lateMinutes: number }>(`/api/customer/bookings/${encodeURIComponent(id)}/late`, "POST", { minutes }, token),

  salons: (params?: {
    query?: string;
    category?: string;
    q?: string;
    openNow?: boolean;
    /** YYYY-MM-DD: only salons with a free slot that day, optionally inside from–to (HH:mm). */
    date?: string;
    from?: string;
    to?: string;
    /** ISO country: only that market's salons. Omitted in the browser = the market cookie; "" = all countries. */
    country?: string;
  }) => {
    const search = new URLSearchParams();
    const country = params?.country ?? (typeof document !== "undefined" ? clientMarket() : undefined);
    if (country) search.set("country", country);
    if (params?.query) search.set("query", params.query);
    if (params?.category) search.set("query", params.category);
    if (params?.q) search.set("q", params.q);
    if (params?.openNow) search.set("openNow", "true");
    if (params?.date) {
      search.set("date", params.date);
      if (params.from) search.set("from", params.from);
      if (params.to) search.set("to", params.to);
    }
    const qs = search.toString();
    return request<unknown[]>(`/api/public/studios${qs ? `?${qs}` : ""}`).then((rows) =>
      (Array.isArray(rows) ? rows : [])
        .map((row) => normalizeSalon(row as Record<string, unknown>))
        .filter((row): row is PublicSalon => row !== null)
    );
  },

  /**
   * Address suggestions for the "Where" box.
   *
   * Behind the API rather than straight to OpenStreetMap: salon-hub #56 moved both
   * directions of geocoding server-side so the browser never talks to a third party, and
   * the CSP on this host allows nothing else anyway.
   */
  geocode: (query: string) =>
    request<{ displayName?: string; display_name?: string; label?: string; lat?: number; lon?: number }[]>(
      `/api/public/geocode?q=${encodeURIComponent(query)}`
    ).catch(() => []),

  /** The home search's "what": service names and salons matching what is typed (≥2 chars).
   *  Null fields are omitted by the server; ids are UUID strings. */
  searchSuggest: (q: string, country = "AZ", limit = 6) =>
    request<{
      q: string;
      services: { name: string; salonCount: number }[];
      salons: { id: string; slug?: string; name: string; city?: string; coverImageUrl?: string }[];
    }>(`/api/public/search/suggest?q=${encodeURIComponent(q)}&country=${encodeURIComponent(country)}&limit=${limit}`).catch(() => ({
      q,
      services: [],
      salons: [],
    })),

  /** Cities that have listed salons, busiest first (districts are empty until there is data). */
  searchCities: (country = "AZ") =>
    request<{ city: string; salonCount: number; districts?: { name: string; salonCount: number }[] }[]>(
      `/api/public/cities?country=${encodeURIComponent(country)}`
    ).catch(() => []),

  /**
   * `name` is the stable English key (what salons store and the search filters by);
   * `label` is the name to show, in the visitor's locale.
   */
  categories: (locale?: string) =>
    request<{ name: string; label?: string; salonCount?: number }[]>(
      `/api/public/business-categories${locale ? `?locale=${encodeURIComponent(locale)}` : ""}`
    )
      .then((rows) => rows.map((r) => ({ ...r, label: r.label || r.name })))
      .catch(() => [] as { name: string; label: string; salonCount?: number }[]),

  /** By slug ("krakow-cuts_482913") or, for old links, by numeric id. */
  salonProfile: (id: Id) =>
    requestWithFallback<Record<string, unknown>>([
      `/api/public/salons/${id}/profile`,
      `/api/public/studios/${id}`,
    ]).then((payload) => normalizeProfile(payload, id)),

  /**
   * The same profile without each master's "next free" time — the one expensive part of it
   * (a slot scan per master, ~0.5 s on a busy salon with a cold cache). The salon page uses
   * it to answer 404 / redirect and paint at once, then streams the times in.
   */
  salonProfileLite: (id: Id) =>
    request<Record<string, unknown>>(`/api/public/studios/${id}?nextFree=false`).then((payload) =>
      normalizeProfile(payload, id)
    ),

  /** FG-B-08: every specialist's "Works" photos, flat (each carries its staffId); empty when none or on an older server. */
  salonPortfolio: (id: Id) =>
    request<unknown>(`/api/public/studios/${id}/portfolio`)
      .then((raw) =>
        (Array.isArray(raw) ? raw : [])
          .map((r): StaffWorkPhoto | null => {
            const o = r as Record<string, unknown>;
            const url = assetUrl(typeof o.url === "string" ? o.url : null);
            return url && o.staffId != null ? { id: String(o.id) as Id, staffId: String(o.staffId) as Id, url, caption: typeof o.caption === "string" ? o.caption : null } : null;
          })
          .filter((p): p is StaffWorkPhoto => p !== null),
      )
      .catch(() => [] as StaffWorkPhoto[]),

  /** Salon gallery photos first, then approved looks (GET /public/salons/{id}/gallery). [] on failure. */
  salonGallery: (id: Id): Promise<StaffWorkPhoto[]> =>
    request<unknown>(`/api/public/salons/${id}/gallery`)
      .then((raw) => (Array.isArray(raw) ? raw : []).map((r): StaffWorkPhoto | null => { const o = r as Record<string, unknown>; const url = assetUrl(typeof o.url === "string" ? o.url : null); return url ? { id: String(o.id) as Id, staffId: "" as Id, url, caption: typeof o.title === "string" ? o.title : null } : null; }).filter((p): p is StaffWorkPhoto => p !== null))
      .catch(() => [] as StaffWorkPhoto[]),

  /** Read separately so reviews show whichever profile path answered. */
  salonReviews: (id: Id) =>
    request<unknown>(`/api/reviews/business/${id}`)
      .then(normalizeReviews)
      .catch(() => [] as PublicReview[]),

  /**
   * A salon's opening times.
   *
   * The public path first. `/api/business-hours/business/{id}` is behind authentication —
   * it is the salon's own editing endpoint — so a page rendered on the server with no
   * token got a 401, the catch swallowed it, and the About tab said "not published yet"
   * for every salon on the site. The app has always called the public one; this is the
   * same route (PublicBusinessHoursController), and the private path stays as a fallback
   * for an older server that lacks it.
   */
  businessHours: (id: Id) =>
    requestWithFallback<unknown>([
      `/api/public/studios/${id}/business-hours`,
      `/api/business-hours/business/${id}`,
    ])
      .then(normalizeHours)
      .catch(() => [] as BusinessHoursItem[]),

  /**
   * The real bookable start times for one date.
   *
   * This was calling `/availability`, which is the coarse which-days-have-anything
   * endpoint and takes `daysAhead`, not a date — and it answers with an object, not an
   * array. So the web asked the wrong question, got a shape it could not read, swallowed
   * the error and showed "fully booked" on every day. The app has always used `/slots`.
   */
  /** Free start times. Public: the token is sent when there is one, never required. */
  slots: (
    token: string | null | undefined,
    businessId: Id,
    serviceId: Id,
    date: string,
    staffId?: Id,
    /** Several services in one visit: combined minutes of every service after the first. */
    extraMinutes?: number
  ) => {
    const search = new URLSearchParams({ date });
    if (staffId) search.set("staffId", String(staffId));
    if (extraMinutes && extraMinutes > 0) search.set("extraMinutes", String(extraMinutes));
    // Our own slot hold shows as free to us and as taken to everybody else.
    const holder = holderKey();
    if (holder) search.set("holderKey", holder);
    return request<{
      availableSlots?: string[];
      seatsLeft?: Record<string, number>;
      peakPercent?: number | null;
      slotPrices?: Record<string, number> | null;
    }>(
      `/api/public/studios/${businessId}/services/${serviceId}/slots?${search.toString()}`,
      "GET",
      undefined,
      token
    )
      .then((r) => {
        // FG-W1-12: a group class answers with the free seats per time; remember them.
        slotSeats[`${serviceId}|${date}`] = r?.seatsLeft ?? {};
        // FG-W4-06: a service with peak rules answers with its peak percent and each slot's price.
        const peakKey = `${serviceId}|${date}`;
        if (r?.peakPercent != null && r?.slotPrices) {
          slotPeak[peakKey] = { percent: Number(r.peakPercent), prices: r.slotPrices };
        } else {
          delete slotPeak[peakKey];
        }
        return Array.isArray(r?.availableSlots) ? r.availableSlots : [];
      })
      .catch(() => [] as string[]);
  },

  /** Hold a time for five minutes while the customer confirms. 409 when it was just taken. */
  holdSlot: (
    businessId: Id,
    payload: { serviceIds: Id[]; extraMinutes?: number; staffId?: Id; date: string; startTime: string }
  ) =>
    request<{ holdId: string; expiresAt: string }>(`/api/public/studios/${businessId}/holds`, "POST", {
      ...payload,
      serviceId: payload.serviceIds[0],
      holderKey: holderKey(),
    }),

  /** FG-W3-01: hold every segment of a package for five minutes. 409 when it was just taken. */
  holdPackage: (businessId: Id, serviceId: Id, payload: { date: string; startTime: string; partySize: number }) =>
    request<{ holdId: string; expiresAt: string }>(
      `/api/public/studios/${businessId}/packages/${serviceId}/holds`,
      "POST",
      { ...payload, holderKey: holderKey() }
    ),

  /** Multi-service basket: hold every part of the chosen chain for five minutes. 409 when taken. */
  holdBasket: (
    businessId: Id,
    payload: { date: string; startTime: string; items: { serviceId: Id; staffId: Id | null }[] }
  ) =>
    request<{ holdId: string; expiresAt: string }>(`/api/public/studios/${businessId}/basket/holds`, "POST", {
      ...payload,
      holderKey: holderKey(),
    }),

  /** Moves a whole multi-service visit to a new start time. 409 when the chain no longer fits. */
  rescheduleVisit: (token: string, visitId: string, payload: { appointmentDate: string; startTime: string }) =>
    request<{ visitId: string; appointmentDate: string; startTime: string; endTime: string; items: Record<string, unknown>[] }>(
      `/api/customer/bookings/visit/${encodeURIComponent(visitId)}/reschedule`,
      "POST",
      payload,
      token
    ),

  releaseHold: (businessId: Id, holdId: string) =>
    request<void>(
      `/api/public/studios/${businessId}/holds/${encodeURIComponent(holdId)}?holderKey=${encodeURIComponent(holderKey())}`,
      "DELETE"
    ).catch(() => undefined),

  register: (payload: { email: string; password: string; referralCode?: string }) =>
    request<unknown>("/api/public/auth/register/customer", "POST", {
      email: payload.email,
      password: payload.password,
      role: "CUSTOMER",
      // The one referral code, carried in the sign-up body; recorded as CUSTOMER server-side.
      referralCode: payload.referralCode || undefined,
      // The form says "by continuing you agree": the server writes down what, which wording, when.
      consent: { acceptTerms: true, termsVersion: TERMS_VERSION, source: "web_signup" },
    }).then((raw) => signupResult(raw, payload.email)),

  /** Email OTP: the sign-up code → session. 400 OTP_INVALID (attemptsLeft) / OTP_EXPIRED, 429 OTP_TOO_MANY_ATTEMPTS. */
  verifyEmail: (email: string, code: string) =>
    request<unknown>("/api/public/auth/email/verify", "POST", { email, code, app: APP_AUDIENCE.WEB_CUSTOMER }).then((raw) => normalizeAuth(raw, email)),
  /** Another sign-up code; 429 OTP_RESEND_COOLDOWN carries retryAfterSeconds. Returns the wait before the next one. */
  resendEmailCode: (email: string) =>
    request<{ resendAfterSeconds?: number }>("/api/public/auth/email/resend", "POST", { email }).then((r) => num(r?.resendAfterSeconds) ?? 60),
  /** Password reset by a six-digit code (the emailed link keeps working through resetPassword). */
  forgotPasswordCode: (email: string) =>
    request<{ resendAfterSeconds?: number }>("/api/public/auth/password/forgot", "POST", { email, method: "code" }).then((r) => num(r?.resendAfterSeconds) ?? 60),
  resetPasswordWithCode: (email: string, code: string, newPassword: string) =>
    request<unknown>("/api/public/auth/password/reset-code", "POST", { email, code, newPassword }),

  /**
   * A salon owner signing up.
   *
   * The same endpoint the manager app uses; the role is what differs, and #230 gives the
   * new owner a business straight away so the dashboard has something to configure. The
   * public site is where a salon actually finds booqi, so the sign-up belongs here rather
   * than only behind a link nobody clicks.
   */
  registerBusiness: (payload: {
    firstName: string;
    lastName: string;
    email: string;
    password: string;
    phone?: string;
    businessName: string;
    referralCode?: string;
  }) =>
    request<unknown>("/api/public/auth/register", "POST", {
      ...payload,
      role: "BUSINESS_OWNER",
    }).then((raw) => signupResult(raw, payload.email)),

  login: (payload: { email: string; password: string }) =>
    request<unknown>("/api/public/auth/login", "POST", {
      emailOrPhone: payload.email,
      password: payload.password,
      // Role isolation: this site signs in customer accounts only; the API refuses others.
      app: APP_AUDIENCE.WEB_CUSTOMER,
    }).then((raw) => normalizeAuth(raw, payload.email)),

  /** "Continue with Google/Apple": the provider's ID token in, the same session out as login. */
  oauthSignIn: (
    provider: "google" | "apple",
    payload: { idToken: string; firstName?: string; lastName?: string }
  ) =>
    request<unknown>(`/api/public/auth/oauth/${provider}`, "POST", { ...payload, app: APP_AUDIENCE.WEB_CUSTOMER }).then((raw) =>
      normalizeAuth(raw, "")
    ),

  myBookings: (token: string) =>
    request<unknown>("/api/customer/bookings", "GET", undefined, token).then((payload) => {
      const rows = Array.isArray(payload)
        ? payload.map(normalizeBooking).filter((b): b is CustomerBooking => b !== null)
        : [];
      return mergeVisits(rows);
    }),

  createBooking: (
    token: string,
    payload: {
      businessId: Id;
      serviceId: Id;
      staffId?: Id;
      appointmentDate: string;
      startTime: string;
      notes?: string;
      promoCode?: string;
      paymentPreference?: "SALON" | "GIFT_CARD" | "WALLET";
      giftCardCode?: string;
      holdId?: string;
      holderKey?: string;
      /** Loyalty points to spend on this booking (100 points = 1.00 off). */
      pointsToUse?: number;
      /** Answers to the salon's questions for this service. */
      answers?: { question: string; answer: string }[];
      /** The site language the customer booked in ("az", "ru", "en"); their emails use it. */
      locale?: string;
      /** R02: the channel the customer came through (lib/bookingSource). */
      source?: string;
      /** FG-W3-02: where a mobile (at-home) service is delivered. */
      clientAddress?: string;
      /** UI2-WEBA-044: extras added to the service; the server adds their price and minutes. */
      addonIds?: Id[];
    }
  ) => request<Record<string, unknown>>("/api/customer/bookings", "POST", payload, token),

  /** Several services in one visit, back to back. All-or-nothing on the server. */
  createCartBooking: (
    token: string,
    payload: {
      businessId: Id;
      appointmentDate: string;
      startTime: string;
      items: { serviceId: Id; staffId?: Id; staffAutoAssigned?: boolean; answers?: { question: string; answer: string }[] }[];
      notes?: string;
      paymentPreference?: "SALON" | "GIFT_CARD" | "WALLET";
      giftCardCode?: string;
      holdId?: string;
      holderKey?: string;
      /** The site language the customer booked in; their emails use it. */
      locale?: string;
      /** R02: the channel the customer came through (lib/bookingSource). */
      source?: string;
      /** FG-W3-02: one address for the visit; required when any service is mobile. */
      clientAddress?: string;
    }
  ) => request<{ visitId: string; items: Record<string, unknown>[] }>("/api/customer/bookings/cart", "POST", payload, token),

  /** Multi-service basket: times at which every service fits, each with its own master. */
  basketSlots: async (
    businessId: Id,
    payload: { date: string; items: { serviceId: Id; staffId: Id | null }[] },
    /** Rescheduling: the booking whose own time counts as free, and the customer's token (the server only reads the booking for a signed-in owner). */
    opts?: { excludeBookingId?: string; token?: string | null }
  ): Promise<BasketSlotsResult> => {
    const hm = (v?: string | null) => String(v ?? "").slice(0, 5);
    const exclude = opts?.excludeBookingId;
    const raw = await request<{
      date?: string;
      allowParallel?: boolean;
      nearestDate?: string | null;
      issues?: BasketIssue[];
      slots?: {
        startTime: string;
        endTime: string;
        parallel?: boolean;
        reordered?: boolean;
        items: BasketSlotItem[];
      }[];
    }>(`/api/public/studios/${businessId}/basket/slots`, "POST", {
      ...payload,
      holderKey: holderKey() || undefined,
      ...(exclude ? { excludeBookingId: exclude } : {}),
    }, exclude ? opts?.token ?? null : null);
    return {
      date: raw.date ?? payload.date,
      allowParallel: !!raw.allowParallel,
      nearestDate: raw.nearestDate ?? null,
      issues: raw.issues ?? [],
      slots: (raw.slots ?? []).map((sl) => ({
        startTime: hm(sl.startTime),
        endTime: hm(sl.endTime),
        parallel: !!sl.parallel,
        reordered: sl.reordered === true,
        items: (sl.items ?? []).map((i) => ({
          ...i,
          startTime: hm(i.startTime),
          endTime: hm(i.endTime),
          price: num(i.price),
          priceType: str(i.priceType),
          packageId: i.packageId != null ? String(i.packageId) : null,
          packageName: str(i.packageName),
        })),
      })),
    };
  },

  /**
   * Which of `days` days from `from` (YYYY-MM-DD) have free times: one range call
   * (POST .../basket/slots/range), falling back to one basket/slots call per day on an old server.
   */
  basketSlotsRange: async (
    businessId: Id,
    p: { from: string; days: number; items: { serviceId: Id; staffId: Id | null }[] },
    /** Per-day check used when the range call fails (e.g. a single service on the plain slots endpoint). */
    dayHasSlots?: (date: string) => Promise<boolean>
  ): Promise<Record<string, boolean>> => {
    const out: Record<string, boolean> = {};
    try {
      const r = await request<{ days?: { date?: string; slots?: unknown[] }[] }>(`/api/public/studios/${businessId}/basket/slots/range`, "POST", p);
      for (const row of r.days ?? []) if (row.date) out[String(row.date).slice(0, 10)] = (row.slots?.length ?? 0) > 0;
      if (Object.keys(out).length) return out;
    } catch { /* old server: per-day below */ }
    const start = new Date(`${p.from}T12:00:00`);
    await Promise.all(Array.from({ length: p.days }, async (_, i) => {
      const d = new Date(start); d.setDate(d.getDate() + i);
      const date = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
      out[date] = await (dayHasSlots ? dayHasSlots(date) : api.basketSlots(businessId, { date, items: p.items }).then((x) => !x.issues.length && x.slots.length > 0)).catch(() => false);
    }));
    return out;
  },

  /** Books a multi-service visit; the server picks the master for every "any master" item. */
  createBasketBooking: (
    token: string,
    payload: {
      businessId: Id;
      appointmentDate: string;
      startTime: string;
      items: { serviceId: Id; staffId?: Id; answers?: { question: string; answer: string }[] }[];
      notes?: string;
      paymentPreference?: "SALON" | "GIFT_CARD" | "WALLET";
      giftCardCode?: string;
      holderKey?: string;
      locale?: string;
      source?: string;
      clientAddress?: string;
      clientName?: string;
    }
  ) =>
    request<{
      visitId: string;
      price?: number;
      startTime?: string;
      endTime?: string;
      parallel?: boolean;
      depositCheckoutUrl?: string | null;
      items: (Record<string, unknown> & {
        id?: string;
        serviceId?: Id;
        staffId?: Id;
        staffName?: string;
        staffAutoAssigned?: boolean;
        startTime?: string;
        endTime?: string;
      })[];
    }>("/api/customer/bookings/basket", "POST", payload, token),

  /** Package services (several steps booked as one). Public; empty when none or on error. */
  packages: (businessId: Id) =>
    request<PublicPackage[]>(`/api/public/studios/${businessId}/packages`)
      .then((r) => (Array.isArray(r) ? r : []))
      .catch(() => [] as PublicPackage[]),

  /** Free start times for a package and a party size. Rejects on error so the UI can say so. */
  packageSlots: (token: string | null | undefined, businessId: Id, serviceId: Id, date: string, partySize: number) => {
    const search = new URLSearchParams({ date, partySize: String(partySize) });
    const holder = holderKey();
    if (holder) search.set("holderKey", holder);
    return request<PackageSlots>(
      `/api/public/studios/${businessId}/packages/${serviceId}/slots?${search.toString()}`,
      "GET",
      undefined,
      token
    );
  },

  /** Book a package for one to six people. 409 when the time was just taken. */
  createPackageBooking: (
    token: string,
    payload: {
      businessId: Id;
      serviceId: Id;
      partySize: number;
      guestNames: string[];
      clientName: string;
      appointmentDate: string;
      startTime: string;
      locale?: string;
      notes?: string;
      paymentPreference?: "SALON" | "GIFT_CARD" | "WALLET";
      holderKey?: string;
      source?: string;
      depositSuccessUrl?: string;
      depositCancelUrl?: string;
    }
  ) =>
    request<PackageBookingResult>("/api/customer/bookings/package", "POST", payload, token),

  /** Stripe Checkout for the full price of these bookings (a visit = several). */
  payOnline: (token: string, payload: { bookingIds: string[]; successUrl: string; cancelUrl: string }) =>
    request<{ checkoutUrl: string; amount: number; currency: string }>(
      "/api/customer/bookings/pay-online",
      "POST",
      payload,
      token
    ),

  /** Emails a reset link when the address has an account; answers the same either way. */
  forgotPassword: (email: string) =>
    request<unknown>("/api/public/auth/password/forgot", "POST", { email }),
  resetPassword: (token: string, newPassword: string) =>
    request<unknown>("/api/public/auth/password/reset", "POST", { token, newPassword }),

  /** One-click unsubscribe from the signed link in an offers email. */
  unsubscribe: (token: string) =>
    request<unknown>("/api/public/unsubscribe", "POST", { token }),

  /** FG-W4-02: the consent form behind the signed link after a booking (no login). */
  consentForm: (token: string) =>
    request<ConsentFormView>(`/api/public/forms/${encodeURIComponent(token)}`, "GET"),

  /** FG-W6-04: what a payment link shows, and the Stripe Checkout it opens (no login; the link id is the credential). */
  payLink: (id: string) => request<PayLinkView>(`/api/public/pay/${encodeURIComponent(id)}`, "GET"),

  payLinkCheckout: (id: string) =>
    request<{ checkoutUrl: string }>(`/api/public/pay/${encodeURIComponent(id)}/checkout`, "POST", {}),

  signConsentForm: (token: string, body: unknown) =>
    request<unknown>(`/api/public/forms/${encodeURIComponent(token)}/answers`, "POST", body),

  /** Move a booking to another offered time (same service, same person). */
  rescheduleBooking: (token: string, id: string, appointmentDate: string, startTime: string) =>
    request<unknown>(`/api/customer/bookings/${id}`, "PUT", { appointmentDate, startTime }, token),

  cancelBooking: (token: string, id: string, reason?: string) =>
    // The server only opens POST …/cancel; DELETE answered 500, so no booking could be cancelled.
    request<void>(`/api/customer/bookings/${id}/cancel`, "POST", reason ? { reason } : undefined, token),

  /** Cancels every row of a multi-service visit at once (the salon hears the reason). */
  cancelVisit: (token: string, visitId: string, reason?: string) =>
    request<unknown>(`/api/customer/bookings/visit/${encodeURIComponent(visitId)}/cancel`, "POST", reason ? { reason } : undefined, token),

  myWallet: (token: string) =>
    request<{
      totalPoints: number;
      /** How many points buy one unit of the salon's currency (100 = 100 points are 1.00 off). */
      pointsPerCurrencyUnit?: number;
      points: {
        businessId: Id;
        businessName: string | null;
        points: number;
        currency?: string | null;
        /** What the balance is worth in that salon's currency. */
        worth?: number;
        /** FG-W4-07: the client's level at this salon, when the salon has set levels. */
        tier?: {
          name: string | null;
          bonusPercent: number;
          lifetimePoints: number;
          nextName: string | null;
          nextAtPoints: number | null;
        };
      }[];
      giftCards: { code: string; balance: number; initialAmount: number; status?: string | null; expiresAt?: string | null; businessName: string | null; businessId?: Id | null; currency?: string | null }[];
      /** FG-W6-06: prepaid credit per salon, only where there is some. */
      wallets?: { businessId: Id; businessName: string | null; credit: number; currency?: string | null }[];
      /** UI2-WEBB-042: prepaid session packages the customer owns. */
      packages?: { id: Id; businessId: Id; businessName: string | null; name: string; sessionsRemaining: number; sessionsTotal: number; purchasedAt: string | null; expiresAt: string | null }[];
    }>("/api/customer/wallet", "GET", undefined, token),

  /** FG-W6-05/06/09: what a salon sells online. Public; every part is off while the platform has no Stripe keys. */
  salonAddons: (salonId: Id) =>
    request<SalonAddon[]>(`/api/public/studios/${encodeURIComponent(salonId)}/addons`).then((rows) =>
      (Array.isArray(rows) ? rows : []).map((a) => ({ ...a, price: Number(a.price ?? 0), duration: Number(a.duration ?? 0) }))
    ),
  salonMemberships: (salonId: Id) =>
    request<SalonMembershipPlan[]>(`/api/public/studios/${encodeURIComponent(salonId)}/memberships`),
  salonPackageOffers: (salonId: Id) =>
    request<SalonPackageOffer[]>(`/api/public/studios/${encodeURIComponent(salonId)}/prepaid-packages`),
  myMemberships: (token: string) => request<MyMembership[]>("/api/customer/memberships", "GET", undefined, token),

  salonOnlineSales: (salonId: Id) => request<OnlineSales>(`/api/public/salons/${encodeURIComponent(salonId)}/online-sales`),
  giftCardCheckout: (token: string, salonId: Id, body: GiftCardPurchase) =>
    request<{ checkoutUrl: string }>(`/api/customer/salons/${encodeURIComponent(salonId)}/gift-cards/checkout`, "POST", body, token),
  salonWallet: (token: string, salonId: Id) =>
    request<SalonWallet>(`/api/customer/salons/${encodeURIComponent(salonId)}/wallet`, "GET", undefined, token),
  walletTopUp: (token: string, salonId: Id, body: { amount: number; successUrl: string; cancelUrl: string }) =>
    request<{ checkoutUrl: string }>(`/api/customer/salons/${encodeURIComponent(salonId)}/wallet/top-up`, "POST", body, token),
  shopCheckout: (token: string, salonId: Id, body: ShopPurchase) =>
    request<{ orderId: string; status: string; checkoutUrl: string | null; total: number; walletAmount: number; cardAmount: number }>(
      `/api/customer/salons/${encodeURIComponent(salonId)}/shop/checkout`, "POST", body, token),
  myShopOrders: (token: string) => request<ShopOrderView[]>("/api/customer/shop/orders", "GET", undefined, token),

  myLoyaltyCards: (token: string) =>
    request<
      {
        card_id: Id;
        name: string;
        visits_required: number;
        stamps: number;
        rewards_available: number;
        valid_until: string | null;
        daysLeft: number | null;
        reward_service_name: string | null;
        business_name: string | null;
        color_from: string | null;
        color_to: string | null;
      }[]
    >("/api/customer/loyalty-cards", "GET", undefined, token),

  myReferral: (token: string) =>
    request<{
      code: string;
      referrerPoints: number;
      newUserPoints: number;
      pending: number;
      qualified: number;
      pointsEarned: number;
      link: string;
      salons: { signedUp: number; paying: number; freeMonths: number };
      customers: { signedUp: number; booked: number };
      invites: { name: string; type: "CUSTOMER" | "SALON"; status: string; reward_points: number }[];
    }>("/api/referral/me", "GET", undefined, token),

  /** The share link's landing page: is the code real, and whose is it (first name only). */
  referralLookup: (code: string) =>
    request<{ valid: boolean; code?: string; referrerName?: string }>(
      `/api/public/referral/${encodeURIComponent(code)}`, "GET"
    ),

  /** Marketing consent, held on the salon-side client records (the app's App settings). */
  getConsent: (token: string) =>
    request<{ allowMarketingEmails: boolean; allowSmsNotifications: boolean; salonCount: number }>(
      "/api/customer/privacy/consent", "GET", undefined, token
    ),
  updateConsent: (token: string, consent: { allowMarketingEmails?: boolean; allowSmsNotifications?: boolean }) =>
    request<{ allowMarketingEmails: boolean; allowSmsNotifications: boolean; salonCount: number }>(
      "/api/customer/privacy/consent", "PUT", consent, token
    ),

  redeemReferral: (token: string, code: string) =>
    request<{ message: string }>("/api/referral/redeem", "POST", { code }, token),

  savedSalons: (token: string) =>
    request<unknown[]>("/api/customer/favorites", "GET", undefined, token)
      .then((rows) => rows.map((r) => (r && typeof r === "object" ? ((r as Record<string, unknown>).business_id ?? (r as Record<string, unknown>).businessId ?? (r as Record<string, unknown>).id) : r)).filter((x) => x != null) as (string | number)[])
      .catch(() => [] as (string | number)[]),

  toggleSaved: (token: string, businessId: Id, saved: boolean) =>
    request<void>(
      `/api/customer/favorites/${businessId}`,
      saved ? "DELETE" : "PUT",
      undefined,
      token
    ),
  /** Where the IP says the visitor is. Never throws. */
  geo: () =>
    request<{ country: string | null; suggestedLocale: string | null; active?: boolean }>("/api/public/geo").catch(() => null),
  /** Throws when unreachable: the flag reader keeps its last good value instead of guessing. */
  platformStrict: () => request<PlatformSettings>("/api/public/platform"),
  /** Never throws: an unreachable settings endpoint must not black out the site. */
  platform: () =>
    request<PlatformSettings>("/api/public/platform")
      .then((payload) => ({ ...PLATFORM_FALLBACK, ...payload }))
      .catch(() => PLATFORM_FALLBACK),
  // ----- the rest of the app's booking flow -----

  /**
   * Who can actually take this booking on this date.
   *
   * The web offered every member of the team and only found out at the slot step that one
   * of them is off — the app has asked this since it was built.
   */
  staffAvailability: (businessId: Id, serviceId: Id, date: string) =>
    request<{ staffId: Id; available: boolean; nextAvailableDate?: string | null }[]>(
      `/api/public/studios/${businessId}/services/${serviceId}/staff-availability?date=${encodeURIComponent(date)}`
    ).catch(() => null),

  /** Checks a code against this salon and this subtotal, and says what it takes off. */
  validatePromo: (token: string, businessId: Id, code: string, subtotal: number) =>
    request<{ code: string; valid: boolean; discount: number; subtotal: number; total: number }>(
      `/api/customer/promo/validate?businessId=${businessId}&code=${encodeURIComponent(code)}&subtotal=${subtotal}`,
      "GET",
      undefined,
      token
    ),

  /** Adds a card somebody gave them to their own wallet, so it can pay for this booking. */
  claimGiftCard: (token: string, code: string) =>
    request<{ code: string; balance: number; businessName: string | null; message: string }>(
      "/api/customer/wallet/gift-card/claim",
      "POST",
      { code },
      token
    ),

  /** Nothing free today: be told when something opens rather than checking back. */
  joinWaitlist: (
    token: string,
    payload: {
      businessId: Id;
      serviceId: Id;
      staffId?: Id;
      preferredDate: string;
      /** The exact time (HH:mm) the customer tried to book, so the salon sees them at that time. */
      preferredTime?: string;
      /** Optional window they can come in. */
      preferredStartTime?: string;
      preferredEndTime?: string;
      /** Last day when asking for a range of days (preferredDate is the first). */
      preferredEndDate?: string;
      /** MORNING / AFTERNOON / EVENING; omit for any time. */
      timeOfDay?: string[];
      clientName?: string;
      clientPhone?: string;
      /** The language the "a slot opened" message is written in. */
      locale?: string;
    }
  ) => request<Record<string, unknown>>("/api/customer/waitlist", "POST", payload, token),
  /** Every waitlist entry of the signed-in customer, newest first (finished ones included). */
  myWaitlist: (token: string) =>
    request<WaitlistEntry[]>("/api/customer/waitlist", "GET", undefined, token).then((rows) =>
      Array.isArray(rows) ? rows : []
    ),
  /** The offer behind a claim link (the freed time that is being held). */
  waitlistOffer: (token: string, id: string | number) =>
    request<WaitlistOffer>(`/api/customer/waitlist/${encodeURIComponent(String(id))}/offer`, "GET", undefined, token),
  /** One tap: book the held time. 410 when the hold has run out. */
  claimWaitlist: (token: string, id: string | number) =>
    request<Record<string, unknown>>(
      `/api/customer/waitlist/${encodeURIComponent(String(id))}/claim`,
      "POST",
      {},
      token
    ),
  /** Leave the waitlist: the entry is cancelled, no more "a slot opened" messages. */
  leaveWaitlist: (token: string, id: string | number) =>
    request<void>(`/api/customer/waitlist/${encodeURIComponent(String(id))}`, "DELETE", undefined, token),
  /** One booking, from the list the customer already has. */
  booking: (token: string, id: string) =>
    request<unknown>("/api/customer/bookings", "GET", undefined, token).then((payload) => {
      const rows = Array.isArray(payload)
        ? payload.map(normalizeBooking).filter((b): b is CustomerBooking => b !== null)
        : [];
      // Any appointment id of a visit opens the whole visit.
      return mergeVisits(rows).find((b) => b.id === id || b.visitItems?.some((i) => i.id === id)) ?? null;
    }),

  /** What this customer already said about this visit, or null. */
  myReviewFor: (token: string, appointmentId: string) =>
    request<{ id: Id; rating: number; comment: string | null; photos?: string[]; createdAt?: string } | null>(
      `/api/reviews/appointment/${appointmentId}`,
      "GET",
      undefined,
      token
    )
      .then((r) => (r ? { ...r, photos: (r.photos ?? []).map((p) => assetUrl(p) ?? p) } : null))
      .catch(() => null),

  /**
   * Upload one photo for a review (JPEG/PNG, up to 8 MB). The server re-encodes it — which
   * also strips the GPS position phone cameras write into the file — and returns its id.
   */
  uploadReviewPhoto: async (token: string, file: File): Promise<{ id: string; url: string }> => {
    const form = new FormData();
    form.append("file", file);
    form.append("purpose", "REVIEW");
    const send = (t: string) =>
      apiFetch(`${apiBase()}/api/uploads`, { method: "POST", body: form, headers: { Authorization: `Bearer ${t}` } });
    let res = await send(token);
    if (res.status === 401) {
      const renewed = await renewSession(apiBase());
      if (renewed) res = await send(renewed);
    }
    if (!res.ok) {
      let message = "The photo could not be uploaded.";
      try {
        const body = await res.json();
        message = body?.detail || body?.message || message;
      } catch {
        /* keep the generic message */
      }
      throw new ApiError(message, res.status);
    }
    const body = (await res.json()) as { id: string; url: string };
    return { id: body.id, url: assetUrl(body.url) ?? body.url };
  },

  /** The author changes a review within 30 days. The salon's reply stays; the average follows. */
  updateReview: (token: string, id: Id, payload: { rating: number; comment: string }) =>
    request<unknown>(`/api/reviews/${id}`, "PUT", payload, token),
  deleteReview: (token: string, id: Id) => request<void>(`/api/reviews/${id}`, "DELETE", undefined, token),

  createReview: (
    token: string,
    payload: { businessId: Id; appointmentId: string; rating: number; comment?: string; photos?: string[] }
  ) => request<unknown>("/api/reviews", "POST", payload, token),
  /**
   * The salons this customer kept.
   *
   * The heart on a card has been writing to `client_favorites` since it was added, and
   * the web had nowhere to read it back — saving was a one-way action with no list
   * behind it, which is the same bug the app had before its Saved screen existed.
   */
  myFavorites: (token: string) =>
    request<unknown[]>("/api/customer/favorites", "GET", undefined, token).then((rows) =>
      (Array.isArray(rows) ? rows : []).map((row) => {
        const r = row as Record<string, unknown>;
        return {
          businessId: String(r.businessId ?? r.business_id ?? ""),
          name: str(r.name) ?? "Salon",
          address: str(r.address) ?? str(r.businessAddress),
          category: str(r.category),
          coverImageUrl: assetUrl(str(r.coverImageUrl) ?? str(r.cover_image_url)),
          ratingAverage: num(r.ratingAverage) ?? num(r.rating_average),
          reviewCount: Number(r.reviewCount ?? r.review_count ?? 0),
        } satisfies SavedSalon;
      }).filter((salon) => salon.businessId !== "")
    ),

  addFavorite: (token: string, businessId: Id) =>
    request<unknown>(`/api/customer/favorites/${businessId}`, "PUT", undefined, token),

  removeFavorite: (token: string, businessId: Id) =>
    request<void>(`/api/customer/favorites/${businessId}`, "DELETE", undefined, token),
};

/** The public path of a salon page: its slug, or the id when the server sent none. */
export function salonPath(salon: { id: Id; slug?: string | null }): string {
  return `/salon/${encodeURIComponent(salon.slug || String(salon.id))}`;
}

/**
 * A salon types its site however it likes ("mysalon.pl", "www.x.az", a full URL). Make it a
 * link that works, and refuse anything that is not http(s) — a "javascript:" website must
 * never become an href.
 */
export function webAddress(value: string | null): string | null {
  const v = value?.trim();
  if (!v) return null;
  try {
    const url = new URL(/^[a-z][a-z0-9+.-]*:/i.test(v) ? v : `https://${v}`);
    return url.protocol === "http:" || url.protocol === "https:" ? url.toString() : null;
  } catch {
    return null;
  }
}

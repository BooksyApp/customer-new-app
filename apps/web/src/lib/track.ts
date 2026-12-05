/**
 * Customer funnel beacons: which page a visitor reached and how far the booking got, plus where they came from.
 *
 * Privacy: no cookie, no IP, no e-mail or phone. A random id made in this browser (localStorage, shared with the
 * /business landing) ties one visitor's steps together; the backend keeps only that id, the step name and the
 * first-touch tags below. The site has no cookie banner and this stores nothing a banner would be needed for, so it
 * sends right away; if a consent setting is ever added, put its check in `allowed()` and nothing else changes.
 *
 * Everything here swallows its own errors: tracking must never break a page or slow it down.
 */
import { apiBase } from "./api";

export type TrackEvent =
  | "landing_view"
  | "search_view"
  | "salon_view"
  | "slot_selected"
  | "checkout_started"
  | "booking_created"
  | "signup_started"
  | "signup_done";

const ANON_KEY = "booqi.anonId";
const TOUCH_KEY = "booqi.touch";
const NIL = "00000000-0000-4000-8000-000000000000";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const CODE = /^[a-z0-9]{6,8}$/;

type Touch = { source?: string; utmSource?: string; utmMedium?: string; utmCampaign?: string; linkCode?: string };

/** Where a consent setting would be checked (there is none today: nothing is stored that needs one). */
function allowed(): boolean {
  return typeof window !== "undefined";
}

/** The random browser id; made once and kept. NIL (never stored by the backend's rules for real use) without storage. */
function anonId(): string {
  try {
    let id = localStorage.getItem(ANON_KEY);
    if (!id || !UUID.test(id)) {
      id = crypto.randomUUID();
      localStorage.setItem(ANON_KEY, id);
    }
    return id;
  } catch {
    return NIL;
  }
}

/** A tag the backend accepts: lowercase letters, digits and _ . - only, up to 64 characters. */
function tag(v: string | null | undefined): string | undefined {
  const t = (v ?? "").toLowerCase().trim().replace(/[^a-z0-9_.\-]+/g, "_").replace(/^[^a-z0-9]+/, "").slice(0, 64);
  return t || undefined;
}

/** A coarse source from the referring site, only when the URL says nothing; the address itself is never kept. */
function fromReferrer(): string | undefined {
  try {
    if (!document.referrer) return undefined;
    const host = new URL(document.referrer).hostname.toLowerCase();
    if (host === window.location.hostname) return undefined;
    if (/(^|\.)google\./.test(host)) return "google";
    if (/instagram\.com$/.test(host)) return "instagram";
    if (/(^|\.)(facebook|fb)\.com$/.test(host)) return "facebook";
    if (/(^|\.)(whatsapp\.com|wa\.me)$/.test(host)) return "whatsapp";
    return undefined;
  } catch {
    return undefined;
  }
}

/** First touch: read once from the URL (utm_*, ref, short-link code s) and kept; later visits do not overwrite it. */
function touch(): Touch {
  try {
    const saved = localStorage.getItem(TOUCH_KEY);
    if (saved) return JSON.parse(saved) as Touch;
  } catch {
    /* storage blocked: the touch is then read from the URL on every call */
  }
  let t: Touch = {};
  try {
    const q = new URLSearchParams(window.location.search);
    const s = (q.get("s") ?? "").toLowerCase();
    t = {
      utmSource: tag(q.get("utm_source")),
      utmMedium: tag(q.get("utm_medium")),
      utmCampaign: tag(q.get("utm_campaign")),
      source: tag(q.get("ref")) ?? (q.get("utm_source") ? undefined : fromReferrer()),
      linkCode: CODE.test(s) ? s : undefined,
    };
  } catch {
    /* no URL to read */
  }
  try {
    localStorage.setItem(TOUCH_KEY, JSON.stringify(t));
  } catch {
    /* private mode */
  }
  return t;
}

const sentOnce = new Set<string>();

/** Send one funnel event. `once` ties it to this page load (a view must not repeat when a component re-renders). */
export function track(event: TrackEvent, once?: string): void {
  try {
    if (!allowed()) return;
    if (once) {
      const k = `${event}|${once}`;
      if (sentOnce.has(k)) return;
      sentOnce.add(k);
    }
    const body = JSON.stringify({ event, app: "web_customer", anonId: anonId(), platform: "web", ...touch() });
    const url = `${apiBase()}/api/public/funnel/events`;
    // text/plain keeps the request "simple" (no CORS preflight); the backend reads any content type.
    if (typeof navigator !== "undefined" && typeof navigator.sendBeacon === "function") {
      try {
        if (navigator.sendBeacon(url, new Blob([body], { type: "text/plain" }))) return;
      } catch {
        /* fall through to fetch */
      }
    }
    void fetch(url, { method: "POST", keepalive: true, headers: { "Content-Type": "text/plain" }, body }).catch(() => {});
  } catch {
    /* never throws */
  }
}

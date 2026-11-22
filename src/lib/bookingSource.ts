/**
 * R02: which channel a web booking came through, so booqi can show a salon the bookings it
 * brought (marketplace) apart from the ones the salon brought itself (its link, its QR code).
 *
 *   web_marketplace - the customer reached the salon through booqi (home, search, categories…)
 *   web_link        - the salon's own link (?src=link, ?src=social, ?src=instagram or ?src=facebook, ?src=campaign from the salon's own posts and buttons, or another site / Instagram linking here)
 *   qr              - a scan of the salon's QR code (?src=qr)
 *   widget          - the booking button the salon put on its own website (/embed/salon)
 *
 * Kept for the browser tab (sessionStorage). The server only stores these four values; any
 * other value is recorded as plain "web".
 */
export type BookingSource = "web_marketplace" | "web_link" | "qr" | "widget";

const KEY = "booqi.bookingSource";

/** booqi's own discovery pages: home, search, categories, saved salons. */
const DISCOVERY = ["/", "/search", "/categories", "/saved"];

function read(): BookingSource | undefined {
  try {
    const v = window.sessionStorage.getItem(KEY);
    return v === "web_marketplace" || v === "web_link" || v === "qr" || v === "widget" ? v : undefined;
  } catch {
    return undefined;
  }
}

function write(v: BookingSource) {
  try {
    window.sessionStorage.setItem(KEY, v);
  } catch {
    /* private mode: the booking is then recorded as plain "web" */
  }
}

/** Called on every page view (see BookingSourceTracker). */
export function trackBookingSource(pathname: string, search: string, referrer: string, origin: string) {
  const src = new URLSearchParams(search).get("src");
  if (src === "qr") return write("qr");
  if (src === "link" || src === "social" || src === "instagram" || src === "facebook" || src === "campaign") return write("web_link");   // FG social images: a post or story link counts as the salon's own link
  if (src === "booqi") return write("web_marketplace");
  if (src === "widget") return write("widget");
  if (DISCOVERY.some((p) => (p === "/" ? pathname === "/" : pathname === p || pathname.startsWith(p + "/")))) {
    // Browsing booqi's own discovery pages: a salon opened from here was found through booqi.
    return write("web_marketplace");
  }
  if (!pathname.startsWith("/salon/")) return;
  // Landing straight on a salon page from another site (the salon's website, Instagram…).
  if (referrer && !referrer.startsWith(origin) && !read()) write("web_link");
}

const PARAM: Record<BookingSource, string> = { qr: "qr", web_link: "link", web_marketplace: "booqi", widget: "widget" };

/**
 * `path` with the remembered channel as ?src=, for links that leave the booking and come back
 * (the sign-in gate's ?next=). sessionStorage alone loses it when the round trip ends in another
 * tab (email confirmation) or lands on a discovery page first; the parameter re-sets it on return.
 */
export function withBookingSource(path: string): string {
  const v = bookingSource();
  if (!v) return path;
  const [base, hash = ""] = path.split("#");
  const u = new URL(base, "https://booqi.invalid");
  u.searchParams.set("src", PARAM[v]);
  return `${u.pathname}${u.search}${hash ? `#${hash}` : ""}`;
}

/** The channel to send with a booking, or undefined (recorded as "web"). */
export function bookingSource(): BookingSource | undefined {
  return typeof window === "undefined" ? undefined : read();
}

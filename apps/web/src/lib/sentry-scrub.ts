// PII scrubbing shared by the browser and server Sentry inits (Better Stack Errors).
// Masks e-mails, phone numbers and tokens in messages/exception values and drops query strings
// (reset/verify links carry tokens there). sendDefaultPii stays false on both sides.
const EMAIL = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g;
const PHONE = /\+\d[\d -]{7,16}\d|\b(?:994|0)\d{9}\b/g;
const JWT = /eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+/g;
const BEARER = /bearer\s+[A-Za-z0-9._-]+/gi;

export function scrub(s?: string): string | undefined {
  if (!s) return s;
  return s
    .replace(EMAIL, "[email]")
    .replace(JWT, "[jwt]")
    .replace(BEARER, "Bearer [token]")
    .replace(PHONE, "[phone]");
}

const noQuery = (u?: string) => (u ? u.split("?")[0] : u);

// Loosely typed on purpose: works for both client and server event shapes.
export function scrubEvent<T>(e: T): T {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const event = e as any;
  if (event.message) event.message = scrub(event.message);
  for (const ex of event.exception?.values ?? []) ex.value = scrub(ex.value);
  if (event.request) {
    event.request.url = noQuery(event.request.url);
    delete event.request.query_string;
    delete event.request.data;
    delete event.request.cookies;
  }
  delete event.user;
  for (const b of event.breadcrumbs ?? []) {
    b.message = scrub(b.message);
    if (b.data) for (const k of ["url", "from", "to"]) if (typeof b.data[k] === "string") b.data[k] = noQuery(b.data[k]);
  }
  return e;
}

/** The Sentry ingest origin (error reports from the browser and the server), for connect-src; "" without a DSN. */
function sentryOrigin(): string {
  try {
    return new URL(process.env.NEXT_PUBLIC_SENTRY_DSN || process.env.SENTRY_DSN || "").origin;
  } catch {
    return "";
  }
}

/** The API origin when it is not this site (development: :8090), for connect-src. */
function apiOrigin(): string {
  try {
    return new URL(process.env.NEXT_PUBLIC_API_BASE || "").origin;
  } catch {
    return "";
  }
}

/**
 * Per-request nonce instead of script-src 'unsafe-inline' (SEC-13, ported from booqi-web). Next stamps the nonce on its
 * own inline and framework scripts (it reads it from the request's content-security-policy header, set in
 * src/middleware.ts); our own inline scripts read it with cspNonce(). 'strict-dynamic' lets those trusted scripts load
 * the rest, while an injected <script> without the nonce does not run.
 */
export function contentSecurityPolicy(nonce: string, dev = process.env.NODE_ENV !== "production"): string {
  const api = apiOrigin();
  const sentry = sentryOrigin();
  return [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${dev ? " 'unsafe-eval'" : ""}`,
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
    "img-src 'self' data: blob: https:",
    "font-src 'self' data: https://fonts.gstatic.com",
    // Map workers are blob: URLs (MapLibre); tiles and style come from the OpenFreeMap origin (fetch).
    "worker-src 'self' blob:",
    `connect-src 'self'${api ? " " + api : ""}${sentry ? " " + sentry : ""} https://tiles.openfreemap.org${dev ? " ws: wss:" : ""}`,
    "frame-src https://www.google.com https://maps.google.com",
    "frame-ancestors 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "object-src 'none'",
  ].join("; ");
}

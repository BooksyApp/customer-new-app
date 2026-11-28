// Server-side error tracking (Better Stack Errors via the Sentry SDK). Inert unless SENTRY_DSN
// is set in the container environment. Errors only: no tracing, no default PII.
const dsn = process.env.SENTRY_DSN;

export async function register() {
  if (!dsn || process.env.NEXT_RUNTIME !== "nodejs") return;
  const Sentry = await import("@sentry/nextjs");
  const { scrubEvent } = await import("./lib/sentry-scrub");
  Sentry.init({
    dsn,
    environment: process.env.SENTRY_ENVIRONMENT || "development",
    release: process.env.SENTRY_RELEASE || undefined,
    sendDefaultPii: false,
    tracesSampleRate: 0,
    beforeSend: (event) => scrubEvent(event),
  });
  // One-off pipeline check, OFF by default (SENTRY_TEST_EVENT_ON_STARTUP=true). No HTTP route.
  if (process.env.SENTRY_TEST_EVENT_ON_STARTUP === "true") {
    Sentry.captureException(new Error("booqi-web Sentry pipeline test event (startup)"));
    await Sentry.flush(5000);
  }
}

export async function onRequestError(...args: unknown[]) {
  if (!dsn || process.env.NEXT_RUNTIME !== "nodejs") return;
  const Sentry = await import("@sentry/nextjs");
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  (Sentry.captureRequestError as (...a: any[]) => void)(...args);
}

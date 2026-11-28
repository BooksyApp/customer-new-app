// Browser error tracking (Better Stack Errors via the Sentry SDK). Inert unless
// NEXT_PUBLIC_SENTRY_DSN was set at build time; the SDK is loaded as a separate chunk only then,
// so builds without a DSN (local dev, production today) ship no Sentry code on the critical path.
const dsn = process.env.NEXT_PUBLIC_SENTRY_DSN;

// Perf (SRE 2026-11-15): the namespace import pulled all of @sentry/nextjs (replay, feedback,
// tracing: a 470 kB chunk) and evaluated it during hydration — ~1 s of main-thread work on a
// mid-range phone, the biggest share of the home page's blocking time. webpackExports keeps only
// `init` (the rest tree-shakes), and the load waits for the browser to be idle after the page
// has loaded. An error in the first seconds before that is not reported; the trade is deliberate.
function loadSentry(d: string) {
  void Promise.all([
    import(/* webpackExports: ["init"] */ "@sentry/nextjs"),
    import("./lib/sentry-scrub"),
  ]).then(([Sentry, { scrubEvent }]) => {
    Sentry.init({
      dsn: d,
      environment: process.env.NEXT_PUBLIC_SENTRY_ENVIRONMENT || "development",
      release: process.env.NEXT_PUBLIC_SENTRY_RELEASE || undefined,
      sendDefaultPii: false,
      tracesSampleRate: 0,
      beforeSend: (event) => scrubEvent(event),
    });
  });
}

if (dsn && typeof window !== "undefined") {
  const start = () => {
    const idle = (window as Window & { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number })
      .requestIdleCallback;
    if (idle) idle(() => loadSentry(dsn), { timeout: 4000 });
    else setTimeout(() => loadSentry(dsn), 1500);
  };
  if (document.readyState === "complete") start();
  else window.addEventListener("load", start, { once: true });
}

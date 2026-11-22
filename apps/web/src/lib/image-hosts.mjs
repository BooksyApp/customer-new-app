/**
 * SEC-25: which images the Next optimiser (/_next/image) may fetch — only booqi's own
 * uploads on the API origin. It used to accept any https host, which made our server an
 * open image proxy. Shared by next.config.mjs (remotePatterns) and the components (which
 * render anything else unoptimised, straight from its host, so a page never breaks).
 */
export const PRODUCTION_API_BASE = "https://srv1946733.hstgr.cloud";
export const UPLOADS_PATH = "/api/public/uploads/";

/** The public API origins whose uploads may be optimised. */
export function uploadOrigins(env = process.env) {
  // The literal process.env.NEXT_PUBLIC_API_BASE is what Next inlines into browser bundles.
  const configured = env === process.env ? process.env.NEXT_PUBLIC_API_BASE : env.NEXT_PUBLIC_API_BASE;
  const bases = [configured || PRODUCTION_API_BASE];
  const out = [];
  for (const b of bases) {
    try {
      const u = new URL(b);
      if (!out.includes(u.origin)) out.push(u.origin);
    } catch {
      /* ignore a malformed base */
    }
  }
  return out;
}

/** next.config remotePatterns: our upload path on our API origin, nothing else. */
export function uploadRemotePatterns(env = process.env) {
  return uploadOrigins(env).map((origin) => {
    const u = new URL(origin);
    return {
      protocol: u.protocol.replace(":", ""),
      hostname: u.hostname,
      port: u.port,
      pathname: `${UPLOADS_PATH}**`,
    };
  });
}

/** True when next/image may optimise {@code src}: a file of this site, or one of our uploads. */
export function isOptimizable(src, env = process.env) {
  if (!src || typeof src !== "string") return false;
  if (src.startsWith("/") && !src.startsWith("//")) return true; // public/ assets
  try {
    const u = new URL(src);
    return uploadOrigins(env).includes(u.origin) && u.pathname.startsWith(UPLOADS_PATH) && !u.pathname.includes("..");
  } catch {
    return false;
  }
}

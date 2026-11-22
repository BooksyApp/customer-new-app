/**
 * A post-sign-in destination taken from `?next=`. Only same-site paths are allowed.
 * SEC-2026-11-15-06: "/\evil.com" passed the old `startsWith("/") && !startsWith("//")`
 * check, and browsers read the backslash as a slash — an open redirect off our domain.
 */
export function safeNext(raw: string | null | undefined, fallback = "/"): string {
  if (!raw || !raw.startsWith("/") || raw.startsWith("//")) return fallback;
  if (/[\\\u0000-\u001f\u007f]/.test(raw)) return fallback;
  try {
    const u = new URL(raw, "https://booqi.invalid");
    if (u.origin !== "https://booqi.invalid") return fallback;
  } catch {
    return fallback;
  }
  return raw;
}

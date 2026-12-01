/**
 * Pieces of the API client that both the web and the mobile app use the same way: the error
 * type, the small value guards, asset/thumbnail URLs and the request function with its one
 * renew-and-retry on 401. Anything that differs between the two clients stays in the client.
 */

/** Public ids are UUID strings. Never Number()/isFinite on an id. */
export type Id = string;
export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    /** The parsed error body (ProblemDetail: detail, code, and extras such as retryAfterSeconds). */
    readonly data: unknown = null
  ) {
    super(message);
  }
  /** Machine code from the body: `code`, else a code-like `detail` (e.g. EMAIL_NOT_VERIFIED). */
  get code(): string | null {
    const d = this.data as any;
    if (!d || typeof d !== "object") return null;
    if (typeof d.code === "string" && d.code) return d.code;
    return typeof d.detail === "string" && /^[A-Z][A-Z0-9_]+$/.test(d.detail) ? d.detail : null;
  }
}

export const str = (v: unknown): string | null => (typeof v === "string" && v.trim() ? v : null);
export const num = (v: unknown): number | null => (typeof v === "number" && Number.isFinite(v) ? v : null);

/** Optional informational client-platform header the backend logs; never used for authorization. */
export const PLATFORM_HEADER = "X-PLATFORM";
export const PLATFORM_WEB = "WEB_BOO";
export const PLATFORM_ANDROID = "ANDROID_BOO";
export const PLATFORM_IOS = "IOS_BOO";
export type ClientPlatform = typeof PLATFORM_WEB | typeof PLATFORM_ANDROID | typeof PLATFORM_IOS;

/** Returns `init` with the X-PLATFORM header added (works for plain-object headers and Headers). */
export function withPlatform(platform: ClientPlatform, init: RequestInit = {}): RequestInit {
  const h = init.headers;
  if (h && typeof Headers !== "undefined" && h instanceof Headers) {
    const c = new Headers(h);
    c.set(PLATFORM_HEADER, platform);
    return { ...init, headers: c };
  }
  if (Array.isArray(h)) return { ...init, headers: [...h, [PLATFORM_HEADER, platform]] };
  return { ...init, headers: { ...(h as Record<string, string> | undefined), [PLATFORM_HEADER]: platform } };
}

let apiBase = "";

/** Sets the origin that relative `/api/...` asset paths are made absolute against. */
export function configure(opts: { baseUrl: string }): void {
  apiBase = opts.baseUrl.replace(/\/+$/, "");
}

export function assetUrl(url: string | null | undefined): string | null {
  if (!url) return null;
  return url.startsWith("/api/") ? `${apiBase}${url}` : url;
}

/** Sized thumbnail for upload URLs. */
export function thumb(url: string | null | undefined, w: number): string | null {
  if (!url) return null;
  if (!url.includes("/api/uploads") && !url.includes("/uploads/")) return url;
  return `${url}${url.includes("?") ? "&" : "?"}w=${Math.round(w * 2)}`;
}

export type ApiOptions = {
  baseUrl: string;
  getSession: () => { refresh?: string } | null | undefined;
  renewSession: () => Promise<string | null>;
  /** Sent as X-PLATFORM on every request. */
  platform?: ClientPlatform;
};

export function createApi({ baseUrl, getSession, renewSession, platform }: ApiOptions) {
  configure({ baseUrl });
  const base = baseUrl.replace(/\/+$/, "");

  async function request<T>(path: string, method = "GET", body?: unknown, token?: string | null, retried = false): Promise<T> {
    const t = token === undefined ? null : token;
    const res = await fetch(`${base}${path}`, {
      method,
      headers: { "Content-Type": "application/json", Accept: "application/json", ...(t ? { Authorization: `Bearer ${t}` } : {}), ...(platform ? { [PLATFORM_HEADER]: platform } : {}) },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    if (res.status === 401 && t && !retried && getSession()?.refresh) {
      const nt = await renewSession();
      if (nt) return request<T>(path, method, body, nt, true);
    }
    const text = await res.text();
    let data: unknown = null;
    try {
      data = text ? JSON.parse(text) : null;
    } catch {
      data = text;
    }
    if (!res.ok) {
      const msg = (data && typeof data === "object" && (str((data as any).message) || str((data as any).error))) || `HTTP ${res.status}`;
      throw new ApiError(msg as string, res.status, data);
    }
    return data as T;
  }

  return { request };
}

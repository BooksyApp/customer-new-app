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
    readonly status: number
  ) {
    super(message);
  }
}

export const str = (v: unknown): string | null => (typeof v === "string" && v.trim() ? v : null);
export const num = (v: unknown): number | null => (typeof v === "number" && Number.isFinite(v) ? v : null);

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
};

export function createApi({ baseUrl, getSession, renewSession }: ApiOptions) {
  configure({ baseUrl });
  const base = baseUrl.replace(/\/+$/, "");

  async function request<T>(path: string, method = "GET", body?: unknown, token?: string | null, retried = false): Promise<T> {
    const t = token === undefined ? null : token;
    const res = await fetch(`${base}${path}`, {
      method,
      headers: { "Content-Type": "application/json", Accept: "application/json", ...(t ? { Authorization: `Bearer ${t}` } : {}) },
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
      throw new ApiError(msg as string, res.status);
    }
    return data as T;
  }

  return { request };
}

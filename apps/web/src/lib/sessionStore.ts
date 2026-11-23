/**
 * The customer's session in localStorage, shared by the useSession hook and the API
 * client (which renews an expired session). No "use client": the API module is also
 * imported by server-rendered pages, and only calls into this from the browser.
 */
import { apiFetch } from "./apiFetch";
export const TOKEN_KEY = "booqi.token";
export const NAME_KEY = "booqi.name";
export const EMAIL_KEY = "booqi.email";
export const REFRESH_KEY = "booqi.refresh";
/**
 * Every component that calls useSession holds its own copy of the session. Signing in
 * on /signin updated only that page's copy, so the header — which lives in the layout
 * and is never remounted on client navigation — kept showing "Sign in" until a reload.
 * A change is announced on this event and every copy re-reads storage.
 */
export const CHANGED = "booqi:session";

/**
 * Renew an expired session with the refresh token. The access token lives a day; without
 * this a customer stayed "signed in" in the header while every request failed with 401.
 * One renewal at a time — the server rotates the refresh token. Returns the new token, or
 * null after signing the session out.
 */
let renewing: Promise<string | null> | null = null;
export function renewSession(apiBase: string): Promise<string | null> {
  if (renewing) return renewing;
  let refreshToken: string | null = null;
  try {
    refreshToken = localStorage.getItem(REFRESH_KEY);
  } catch {
    return Promise.resolve(null);
  }
  const endSession = () => {
    try {
      [TOKEN_KEY, NAME_KEY, EMAIL_KEY, REFRESH_KEY].forEach((k) => localStorage.removeItem(k));
    } catch {
      // Ignore.
    }
    announce();
    return null;
  };
  if (!refreshToken) return Promise.resolve(endSession());
  renewing = apiFetch(`${apiBase}/api/auth/refresh`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ refreshToken }),
  })
    .then(async (r) => {
      if (!r.ok) return endSession();
      const data = await r.json();
      if (!data?.accessToken) return endSession();
      localStorage.setItem(TOKEN_KEY, data.accessToken);
      if (data.refreshToken) localStorage.setItem(REFRESH_KEY, data.refreshToken);
      announce();
      return data.accessToken as string;
    })
    // A network failure is not a rejected session: keep it and let the next try decide.
    .catch(() => null)
    .finally(() => {
      renewing = null;
    });
  return renewing;
}

export function announce() {
  try {
    window.dispatchEvent(new Event(CHANGED));
  } catch {
    // No window (server render): nothing is listening anyway.
  }
}

/**
 * The signed-in customer, held in localStorage.
 *
 * The app keeps its token in expo-secure-store; the web has no equivalent, and a
 * httpOnly cookie needs a session endpoint the API does not have. localStorage is the
 * honest choice here rather than pretending to a security property we do not have.
 */

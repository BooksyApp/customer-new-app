"use client";

import { useCallback, useEffect, useState } from "react";

import { syncPreferredLocale } from "./preferredLocale";
import { announce, CHANGED, EMAIL_KEY, NAME_KEY, REFRESH_KEY, TOKEN_KEY } from "./sessionStore";

export function useSession() {
  const [token, setToken] = useState<string | null>(null);
  const [name, setName] = useState<string>("");
  const [email, setEmail] = useState<string>("");
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const read = () => {
      try {
        setToken(localStorage.getItem(TOKEN_KEY));
        setName(localStorage.getItem(NAME_KEY) ?? "");
        setEmail(localStorage.getItem(EMAIL_KEY) ?? "");
      } catch {
        // Private mode, or storage blocked: treat it as signed out rather than crashing.
      }
    };
    read();
    setReady(true);
    // Same tab (another component signed in or out) and other tabs (`storage` fires
    // only in the tabs that did not make the change).
    const onStorage = (e: StorageEvent) => {
      if (e.key === null || e.key === TOKEN_KEY || e.key === NAME_KEY || e.key === EMAIL_KEY) read();
    };
    window.addEventListener(CHANGED, read);
    window.addEventListener("storage", onStorage);
    return () => {
      window.removeEventListener(CHANGED, read);
      window.removeEventListener("storage", onStorage);
    };
  }, []);

  const signIn = useCallback((next: { token: string; fullName: string; email: string; refreshToken?: string }) => {
    try {
      localStorage.setItem(TOKEN_KEY, next.token);
      if (next.refreshToken) localStorage.setItem(REFRESH_KEY, next.refreshToken);
      else localStorage.removeItem(REFRESH_KEY);
      localStorage.setItem(NAME_KEY, next.fullName ?? "");
      localStorage.setItem(EMAIL_KEY, next.email ?? "");
    } catch {
      // Nothing to do — the session simply will not survive a reload.
    }
    setToken(next.token);
    setName(next.fullName ?? "");
    setEmail(next.email ?? "");
    announce();
    syncPreferredLocale(undefined, next.token);
  }, []);

  const signOut = useCallback(() => {
    try {
      localStorage.removeItem(TOKEN_KEY);
      localStorage.removeItem(NAME_KEY);
      localStorage.removeItem(EMAIL_KEY);
      localStorage.removeItem(REFRESH_KEY);
    } catch {
      // Ignore.
    }
    setToken(null);
    setName("");
    setEmail("");
    announce();
  }, []);

  return { token, name, email, ready, signIn, signOut };
}

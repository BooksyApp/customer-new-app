"use client";

import { useEffect, useState } from "react";

import { messagingApi } from "./api-messaging";
import { useSession } from "./session";

/** Unread customer messages for the nav badge: one cheap call on mount, then once a minute while the tab is visible. */
export function useUnread(): number {
  const { token } = useSession();
  const [n, setN] = useState(0);
  useEffect(() => {
    if (!token) { setN(0); return; }
    let live = true;
    const load = () => { if (document.visibilityState === "visible") void messagingApi.unread(token).then((r) => { if (live) setN(r.unread); }).catch(() => undefined); };
    load();
    const t = window.setInterval(load, 60_000);
    document.addEventListener("visibilitychange", load);
    return () => { live = false; window.clearInterval(t); document.removeEventListener("visibilitychange", load); };
  }, [token]);
  return n;
}

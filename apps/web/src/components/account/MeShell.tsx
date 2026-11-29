"use client";

import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

import { InMeShell } from "./AccountShell";
import { AccountSidebar } from "./AccountSidebar";
import { ACCOUNT_NAV } from "./nav";

/** The nav item a /me path belongs to: exact for the hub, longest prefix for the rest. */
export function activeHref(path: string): string {
  let best = "/me";
  for (const it of ACCOUNT_NAV) if (it.href !== "/me" && (path === it.href || path.startsWith(`${it.href}/`)) && it.href.length > best.length) best = it.href;
  return best;
}

/**
 * Persistent frame of every /me page (desktop): the account sidebar lives here, in the layout, so it stays mounted
 * across client navigation; only {children} (the right-hand content, and its loading.tsx skeleton) swaps. Below 900px
 * the sidebar is hidden and the page stands alone, as before. Pages draw no sidebar of their own inside this shell.
 */
export function MeShell({ children }: { children: ReactNode }) {
  const active = activeHref(usePathname() ?? "/me");
  return (
    <div className="me-shell">
      <div className="me-side"><AccountSidebar active={active} /></div>
      <div className="me-main"><InMeShell.Provider value>{children}</InMeShell.Provider></div>
    </div>
  );
}

"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";

import { track } from "@/lib/track";

/** Page views for the customer funnel: home, search and a salon page. The booking steps are sent from the booking flow. */
export function FunnelTracker() {
  const pathname = usePathname() ?? "/";
  useEffect(() => {
    try {
      if (pathname === "/") track("landing_view", pathname);
      else if (pathname === "/search" || pathname.startsWith("/search/")) track("search_view", pathname);
      else if (pathname.startsWith("/salon/")) track("salon_view", pathname);
    } catch {
      /* tracking never breaks a page */
    }
  }, [pathname]);
  return null;
}

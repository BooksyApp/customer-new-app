"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";

import { trackBookingSource } from "@/lib/bookingSource";

/** Remembers where the customer came from (?src=link|qr|booqi, or a referrer), for the booking they may make (lib/bookingSource). */
export function BookingSourceTracker() {
  const pathname = usePathname();
  useEffect(() => {
    trackBookingSource(pathname ?? "/", window.location.search, document.referrer, window.location.origin);
  }, [pathname]);
  return null;
}

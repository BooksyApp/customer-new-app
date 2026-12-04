"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";

/** Pages with no tab bar and no header of their own on phones: sign in, sign up, recovery, business landing, invites. */
const NEEDS_BACK = /^\/(signin|forgot-password|reset-password|for-business|delete-account|invite|gift)(\/|$)/;

/**
 * Phones only: a round back button at the top left of the pages above, so a visitor who tapped "Daxil ol" or "Hesab yarat"
 * is never stuck. It goes back in history when there is one, else to the home page. The business landing's own header
 * (logo) shifts right to make room (see glue.css, html[data-mback]).
 */
export function MobileBack() {
  const path = usePathname();
  const router = useRouter();
  const show = NEEDS_BACK.test(path);
  useEffect(() => {
    if (!show) return;
    document.documentElement.setAttribute("data-mback", "");
    return () => document.documentElement.removeAttribute("data-mback");
  }, [show]);
  if (!show) return null;
  return (
    <button
      type="button"
      aria-label="Geri"
      className="mback"
      onClick={() => { if (window.history.length > 1) router.back(); else router.push("/"); }}
    >
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="m15 5-7 7 7 7" /></svg>
    </button>
  );
}

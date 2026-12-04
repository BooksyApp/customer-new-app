"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";

/** Pages with no tab bar and no header of their own on phones: sign in, sign up, recovery, invites, gift cards, account deletion. */
const NEEDS_BACK = /^\/(signin|forgot-password|reset-password|delete-account|invite|gift)(\/|$)/;
/** Pages that draw the spec header with the logo: the logo must take you home. */
const LOGO_HOME = /^\/(for-business|signin|forgot-password|reset-password|delete-account|invite|gift)(\/|$)/;

/**
 * Phones only.
 * - A round back button at the top left of the pages above, so nobody is stuck after "Daxil ol" / "Hesab yarat". It goes back
 *   only when the previous page is a different page of this site; otherwise (opened from a link, a new tab, a reload, or the
 *   previous page is another sign-in step) it goes straight to the home page. Never a dead tap.
 * - On the business landing the header logo becomes a real link to the home page.
 */
export function MobileBack() {
  const path = usePathname();
  const router = useRouter();
  const show = NEEDS_BACK.test(path);

  // Desktop header of the auth pages draws a round back arrow next to the logo that is wired to nothing: hide it (CSS, glue.css).
  useEffect(() => {
    if (!NEEDS_BACK.test(path)) return;
    document.documentElement.setAttribute("data-authhdr", "");
    return () => document.documentElement.removeAttribute("data-authhdr");
  }, [path]);

  useEffect(() => {
    if (!LOGO_HOME.test(path)) return;
    const wire = () => {
      document.querySelectorAll<HTMLElement>(".mhd img, .mhd .logo, .hd .logo, .hd > .row > img, .hd > div > img").forEach((el) => {
        if (el.getAttribute("data-home")) return;
        el.setAttribute("data-home", "1");
        el.setAttribute("role", "link");
        el.setAttribute("tabindex", "0");
        el.setAttribute("aria-label", "booqi, ana səhifə");
        el.style.cursor = "pointer";
        el.addEventListener("click", () => router.push("/"));
        el.addEventListener("keydown", (e) => { if ((e as KeyboardEvent).key === "Enter") router.push("/"); });
      });
    };
    wire();
    const t = setInterval(wire, 700);
    const stop = setTimeout(() => clearInterval(t), 6000);
    return () => { clearInterval(t); clearTimeout(stop); };
  }, [path, router]);

  if (!show) return null;
  const goBack = () => {
    let sameSite = false;
    try {
      const ref = document.referrer ? new URL(document.referrer) : null;
      sameSite = !!ref && ref.origin === location.origin && ref.pathname !== location.pathname && !NEEDS_BACK.test(ref.pathname);
    } catch { /* no usable referrer */ }
    if (sameSite && window.history.length > 1) router.back();
    else router.push("/");
  };
  return (
    <button type="button" aria-label="Geri" className="mback" onClick={goBack}>
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="m15 5-7 7 7 7" /></svg>
    </button>
  );
}

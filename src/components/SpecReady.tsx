"use client";

import { useEffect, useLayoutEffect } from "react";

import { restore } from "@/lib/spec/skeleton";

const useLayout = typeof window === "undefined" ? useEffect : useLayoutEffect;

/**
 * Lifts the skeleton once the page's data is in: `booqi:ready` (sent by SpecHydrate when its fetches settle) or, for
 * frames that fill themselves (sign-in, booking steps), a short beat. A hard stop keeps a slow API from holding the page back.
 */
export function SpecReady({ wait }: { wait: boolean }) {
  useLayout(() => {
    // restore only what is on screen; the display:none twin keeps its blanks and loads no photos until the viewport crosses 900px
    const vis = () => Array.from(document.querySelectorAll<HTMLElement>("[data-spec]")).filter((r) => r.getClientRects().length > 0);
    vis().forEach((r) => restore(r));
    const mq = window.matchMedia("(max-width:899px)"); const swap = () => vis().forEach((r) => restore(r)); mq.addEventListener("change", swap);
    const lift = () => document.querySelectorAll<HTMLElement>("[data-pending]").forEach((r) => r.removeAttribute("data-pending"));
    const h = () => window.setTimeout(lift, 60);
    window.addEventListener("booqi:ready", h);
    const t = window.setTimeout(lift, wait ? 2500 : 150);
    return () => { mq.removeEventListener("change", swap); window.removeEventListener("booqi:ready", h); window.clearTimeout(t); };
  }, [wait]);
  return null;
}

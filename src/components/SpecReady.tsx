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
    const roots = Array.from(document.querySelectorAll<HTMLElement>("[data-pending]"));
    roots.forEach((r) => restore(r));
    const lift = () => document.querySelectorAll<HTMLElement>("[data-pending]").forEach((r) => r.removeAttribute("data-pending"));
    const h = () => window.setTimeout(lift, 60);
    window.addEventListener("booqi:ready", h);
    const t = window.setTimeout(lift, wait ? 2500 : 150);
    return () => { window.removeEventListener("booqi:ready", h); window.clearTimeout(t); };
  }, [wait]);
  return null;
}

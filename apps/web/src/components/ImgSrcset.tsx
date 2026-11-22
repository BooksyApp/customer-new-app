"use client";

import { useEffect } from "react";

import { brandFallback, isStock } from "@/lib/brandFallback";
import { USE_MOCKS } from "@/lib/mocks";

const UP = /\/api\/public\/uploads\/[^?]+$/;
/** Upload photos get a 1x/2x srcset (?w= widths 480/900/1800) wherever they appear, including images the spec hydrators write later. */
export function ImgSrcset() {
  useEffect(() => {
    const fix = (im: HTMLImageElement) => {
      const src = im.getAttribute("src") ?? "";
      if (!USE_MOCKS && isStock(src)) { const small = (im.clientWidth || 999) <= 140; im.removeAttribute("srcset"); im.setAttribute("src", brandFallback(im.alt, small || !im.alt)); return; } // live mode: no design-spec stock photos
      if (!UP.test(src) || im.dataset.ss === src) return;
      im.dataset.ss = src;
      const small = (im.clientWidth || 999) <= 240;
      const [a, b] = small ? [480, 900] : [900, 1800];
      im.srcset = `${src}?w=${a} 1x, ${src}?w=${b} 2x`;
    };
    const scan = (root: ParentNode) => root.querySelectorAll<HTMLImageElement>("img").forEach(fix);
    scan(document);
    const bad = (e: Event) => { const im = e.target; if (im instanceof HTMLImageElement && !im.src.startsWith("data:") && im.dataset.fb !== "1") { im.dataset.fb = "1"; im.removeAttribute("srcset"); im.src = brandFallback(im.alt, !im.alt); } };
    document.addEventListener("error", bad, true);
    const mo = new MutationObserver((ms) => ms.forEach((m) => {
      if (m.type === "attributes") { if (m.target instanceof HTMLImageElement) fix(m.target); }
      else m.addedNodes.forEach((n) => { if (n instanceof HTMLImageElement) fix(n); else if (n instanceof HTMLElement) scan(n); });
    }));
    mo.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["src"] });
    return () => { mo.disconnect(); document.removeEventListener("error", bad, true); };
  }, []);
  return null;
}

"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

import { api, salonPath, type PublicSalon } from "@/lib/api";
import { realCover } from "@/lib/format";
import { useSession } from "@/lib/session";

const NAV = ["/", "/search", "/looks", "/bookings", "/me"];
/** Visible label -> route. Only text and navigation are attached; markup and classes of the spec frame are never touched. */
const TEXT: Record<string, string> = {
  "Daxil ol": "/signin", "Biznes üçün": "/for-business", "Hesab yarat": "/signin?mode=up", "Rezervlərimə bax": "/bookings", "Kəşfə qayıt": "/", "Hamısı": "/search", "Hamısına bax": "/search",
  "Şifrəni unutdum": "/forgot-password", "Bağla": "/", "Axtarışa qayıt": "/search", "Ana səhifə": "/", "Kəşfə başla": "/search", "Yenidən yoxla": "",
};
const num = (v: number) => v.toFixed(1).replace(".", ",");

/**
 * Attaches live behaviour to a spec frame by selector: links, real salon names/ratings/covers on repeated cards.
 * `salonHref` lets a page route "Vaxt seç" style buttons to a real booking.
 */
export function SpecHydrate({ id, salonHref }: { id: string; salonHref?: Record<string, string> }) {
  const router = useRouter();
  const { token, name, ready } = useSession();
  useEffect(() => {
    if (!ready) return;
    const roots = Array.from(document.querySelectorAll<HTMLElement>(`[data-spec="${id}"]`));
    const go = (el: Element, href: string) => { if (!href) return; el.setAttribute("data-go", href); el.setAttribute("tabindex", "0"); el.setAttribute("role", "link"); (el as HTMLElement).style.cursor = "pointer"; };
    for (const r of roots) {
      r.querySelectorAll<HTMLElement>(".hd .rt").forEach((rt) => {
        const me = rt.querySelector(".me");
        if (token && me) { const b = me.querySelector("b"); if (b) b.textContent = name.split(" ")[0]; const ring = me.querySelector(".ring span, .ring img"); if (ring && ring.tagName === "IMG") ring.replaceWith(Object.assign(document.createElement("span"), { textContent: (name || "?").charAt(0).toUpperCase(), style: "width:34px;height:34px" })); }
        if (!token && me) { rt.querySelector(".circ")?.remove(); me.outerHTML = '<span class="btn btn-ol s">Daxil ol</span>'; }
      });
      r.querySelectorAll(".nav a").forEach((a, i) => go(a, NAV[i]));
      r.querySelectorAll(".tabs .tab").forEach((a, i) => go(a, NAV[i]));
      r.querySelectorAll(".logo, .mhd > img").forEach((a) => go(a, "/"));
      r.querySelectorAll(".hd .me").forEach((a) => go(a, "/me"));
      r.querySelectorAll(".srch, .srch .go, .chips .chip, .cat, .look").forEach((a) => go(a, "/search"));
      r.querySelectorAll(".look").forEach((a) => go(a, "/looks"));
      r.querySelectorAll("a, .btn, .vt, .chip").forEach((a) => {
        const t = (a.textContent ?? "").replace(/\s+/g, " ").trim();
        if (TEXT[t]) go(a, TEXT[t]);
        if (salonHref?.[t]) go(a, salonHref[t]);
      });
    }
    let live = true;
    api.salons().then((salons: PublicSalon[]) => {
      if (!live || !salons.length) return;
      for (const r of roots) {
        r.querySelectorAll<HTMLElement>(".sc").forEach((card, i) => {
          const s = salons[i % salons.length];
          go(card, salonPath(s));
          const nm = card.querySelector(".nm"); if (nm) nm.textContent = s.name;
          const rt = card.querySelector(".rt");
          if (rt && s.ratingAverage) rt.innerHTML = `<span class="star">★</span> ${num(s.ratingAverage)} <small>(${s.reviewCount})</small>`;
          const cover = realCover(s.coverImageUrl);
          const im = card.querySelector<HTMLImageElement>("img"); if (cover && im) im.src = cover;
        });
      }
    }).catch(() => {});
    const click = (e: Event) => {
      const el = (e.target as Element | null)?.closest("[data-go]");
      if (!el || !roots.some((r) => r.contains(el))) return;
      e.preventDefault(); router.push(el.getAttribute("data-go")!);
    };
    const key = (e: KeyboardEvent) => { if (e.key === "Enter") click(e); };
    document.addEventListener("click", click); document.addEventListener("keydown", key);
    return () => { live = false; document.removeEventListener("click", click); document.removeEventListener("keydown", key); };
  }, [id, router, salonHref, token, name, ready]);
  return null;
}

"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";

import { api } from "@/lib/api";
import { offeredCategories } from "@/lib/api-discovery";
import { loadSalons } from "@/lib/spec/live";

/**
 * The footer's "Populyar axtarışlar" block, filled from real data: the categories with the most salons, each a link to its
 * search. With no salons yet the block is hidden (never made-up examples). Runs on every page; the footer is spec markup that
 * may be re-injected, so it retries for a few seconds.
 */
export function PopularSearches() {
  const path = usePathname();
  useEffect(() => {
    let dead = false;
    let items: { href: string; text: string }[] | null = null;
    const apply = () => {
      if (items === null) return;
      document.querySelectorAll<HTMLElement>(".ft h5, .ft b, .ft div, .ft span").forEach((h) => {
        if (h.children.length || (h.textContent ?? "").trim() !== "Populyar axtarışlar") return;
        const list = h.nextElementSibling as HTMLElement | null;
        if (!list) return;
        if (!items!.length) { h.style.display = "none"; list.style.display = "none"; return; }
        h.style.display = ""; list.style.display = "";
        const sig = items!.map((i) => i.href).join("|");
        if (list.getAttribute("data-pop") === sig) return;
        const pill = list.tagName === "UL" ? null : (list.firstElementChild as HTMLElement | null);
        list.innerHTML = "";
        for (const it of items!) {
          const el = pill ? (pill.cloneNode(false) as HTMLElement) : document.createElement("li");
          el.textContent = it.text;
          el.setAttribute("data-go", it.href); el.setAttribute("role", "link"); el.setAttribute("tabindex", "0"); el.style.cursor = "pointer";
          list.appendChild(el);
        }
        list.setAttribute("data-pop", sig);
      });
    };
    void Promise.all([api.categories("az"), loadSalons()]).then(([cats, salons]) => {
      if (dead) return;
      const top = offeredCategories(cats as { name: string; slug?: string; label?: string }[], salons).slice(0, 5);
      items = top.map((c) => ({ href: `/search?category=${encodeURIComponent(c.name)}`, text: `Bakı: ${c.label || c.name}` }));
      apply();
    }).catch(() => undefined);
    const t = setInterval(apply, 900);
    const stop = setTimeout(() => clearInterval(t), 12000);
    return () => { dead = true; clearInterval(t); clearTimeout(stop); };
  }, [path]);
  return null;
}

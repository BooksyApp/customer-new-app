"use client";

import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { useMemo, useState } from "react";

import { money } from "@/lib/format";
import type { Look } from "@/lib/mocks";
import { Chip } from "./Chip";
import { Icon } from "./Icon";
import { Sheet } from "./Sheet";

/** W02 feed (photo-first grid, category chips) + W03 detail (sheet: the look, its service, times, book). */
export function LooksView({ looks }: { looks: Look[] }) {
  const t = useTranslations("n.looks");
  const tc = useTranslations("n.common");
  const locale = useLocale();
  const [cat, setCat] = useState("");
  const [open, setOpen] = useState<Look | null>(null);
  const cats = useMemo(() => Array.from(new Set(looks.map((l) => l.category).filter((c): c is string => !!c))), [looks]);
  const list = looks.filter((l) => !cat || l.category === cat);
  return (
    <div className="wrap py-5 md:py-8">
      <h1 className="h1">{t("title")}</h1>
      <p className="sub mt-1">{t("sub")}</p>
      {cats.length > 0 && <div className="no-bar -mx-4 mt-4 flex gap-2 overflow-x-auto px-4 md:mx-0 md:px-0"><Chip active={!cat} onClick={() => setCat("")}>{t("all")}</Chip>{cats.map((c) => <Chip key={c} active={cat === c} onClick={() => setCat(c)}>{c}</Chip>)}</div>}
      {list.length === 0 ? (
        <div className="mt-8 rounded-card bg-fill p-10 text-center"><Icon n="looks" s={32} className="mx-auto text-vtext" /><p className="mt-3 text-[18px] font-extrabold">{t("emptyTitle")}</p><p className="sub mt-1">{t("emptyBody")}</p></div>
      ) : (
        <ul className="mt-6 columns-2 gap-3 md:columns-3 md:gap-4 xl:columns-4">
          {list.map((l, i) => (
            <li key={l.id} className="mb-3 break-inside-avoid md:mb-4">
              <button type="button" onClick={() => setOpen(l)} className={`group relative block w-full overflow-hidden rounded-card bg-fill shadow-photo ${i % 3 === 0 ? "aspect-[3/4]" : i % 3 === 1 ? "aspect-square" : "aspect-[4/5]"}`}>
                <img src={l.photoUrl} alt={l.title} loading="lazy" className="h-full w-full object-cover transition duration-500 group-hover:scale-[1.04]" />
                <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/70 to-transparent p-3 pt-10 text-left text-white"><span className="block text-[14px] font-extrabold leading-tight">{l.title}</span><span className="block truncate text-[12px] opacity-90">{l.salonName}</span></span>
              </button>
            </li>
          ))}
        </ul>
      )}
      <Sheet open={!!open} onClose={() => setOpen(null)} title={open?.title ?? ""}>
        {open && (
          <div>
            <img src={open.photoUrl} alt={open.title} className="aspect-[4/5] w-full rounded-card object-cover" />
            <p className="mt-4 font-extrabold">{open.salonName}{open.staffName ? ` · ${open.staffName}` : ""}</p>
            <p className="text-[14px] text-muted">{open.priceFrom != null ? tc("from", { price: money(open.priceFrom, locale) }) : ""} · {t("booked", { n: open.weekBookings })}</p>
            <div className="mt-3 flex flex-wrap gap-2">{open.times.map((x) => <Link key={x} href={`/salon/${open.salonSlug ?? open.salonId}`} className="inline-flex h-10 items-center rounded-full bg-vsoft px-4 text-[14px] font-bold text-vtext">{x}</Link>)}</div>
            <Link href={`/salon/${open.salonSlug ?? open.salonId}`} className="mt-5 inline-flex h-[52px] w-full items-center justify-center rounded-full bg-violet text-[16px] font-bold text-white shadow-cta">{tc("book")}</Link>
          </div>
        )}
      </Sheet>
    </div>
  );
}

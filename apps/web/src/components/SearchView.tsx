"use client";

import dynamic from "next/dynamic";
import { useRouter, useSearchParams } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { useCallback, useEffect, useMemo, useState } from "react";

import { api, type PublicSalon } from "@/lib/api";
import { sortByTopRated } from "@/lib/api-discovery";
import { money } from "@/lib/format";
import { Chip } from "./Chip";
import { Icon } from "./Icon";
import { SalonCard } from "./SalonCard";
import { SalonCardSkeleton } from "./Skeletons";

const SearchMap = dynamic(() => import("./SearchMap"), { ssr: false, loading: () => <div className="h-full min-h-[360px] animate-pulse rounded-card bg-fill" /> });

/** Results for ?q / ?category with a list-or-map toggle. Generic salon cards: no times (a service is not chosen yet). */
export function SearchView() {
  const t = useTranslations("n.search");
  const tc = useTranslations("n.common");
  const locale = useLocale();
  const sp = useSearchParams();
  const router = useRouter();
  const q = sp.get("q") ?? "", category = sp.get("category") ?? "";
  const [rows, setRows] = useState<PublicSalon[] | null>(null);
  const [cats, setCats] = useState<{ name: string; label: string }[]>([]);
  const [text, setText] = useState(q);
  const [view, setView] = useState<"list" | "map">("list");
  const [openNow, setOpenNow] = useState(false), [rated, setRated] = useState(false), [deals, setDeals] = useState(sp.get("deals") === "1");

  useEffect(() => { api.categories().then(setCats); }, []);
  useEffect(() => {
    let live = true; setRows(null);
    api.salons({ q: q || undefined, category: category || undefined, openNow: openNow || undefined }).then((r) => live && setRows(r)).catch(() => live && setRows([]));
    return () => { live = false; };
  }, [q, category, openNow]);

  const shown = useMemo(() => {
    let r = rows ?? [];
    if (deals) r = r.filter((s) => s.discountPercent);
    if (rated) r = r.filter((s) => (s.ratingAverage ?? 0) >= 4.5);
    return sp.get("sort") === "rating" ? sortByTopRated(r) : r;
  }, [rows, deals, rated, sp]);
  const go = useCallback((patch: Record<string, string>) => {
    const n = new URLSearchParams(sp.toString());
    Object.entries(patch).forEach(([k, v]) => (v ? n.set(k, v) : n.delete(k)));
    router.replace(`/search?${n.toString()}`);
  }, [sp, router]);
  const price = useCallback((s: PublicSalon) => (s.minPrice != null ? money(s.minPrice, locale) : "—"), [locale]);

  return (
    <div className="wrap py-5 md:py-8">
      <form role="search" onSubmit={(e) => { e.preventDefault(); go({ q: text.trim() }); }} className="flex items-center gap-2 rounded-full bg-surface p-1.5 pl-5 shadow-card">
        <Icon n="search" s={20} className="shrink-0 text-muted" />
        <input value={text} onChange={(e) => setText(e.target.value)} placeholder={t("ph")} aria-label={t("ph")} className="h-11 min-w-0 flex-1 bg-transparent text-[16px] outline-none placeholder:text-ink3" />
        <button className="h-11 rounded-full bg-violet px-6 text-[15px] font-bold text-white">{t("go")}</button>
      </form>
      <div className="no-bar -mx-4 mt-4 flex gap-2 overflow-x-auto px-4 md:mx-0 md:px-0">
        <Chip active={openNow} onClick={() => setOpenNow(!openNow)}>{t("openNow")}</Chip>
        <Chip active={rated} onClick={() => setRated(!rated)}><Icon n="star" s={14} fill />4,5+</Chip>
        <Chip active={deals} onClick={() => setDeals(!deals)}>{t("deals")}</Chip>
        {cats.slice(0, 10).map((c) => <Chip key={c.name} active={category === c.name} onClick={() => go({ category: category === c.name ? "" : c.name })}>{c.label}</Chip>)}
      </div>
      <div className="mt-5 flex items-center justify-between">
        <p className="text-[14px] font-bold text-muted" aria-live="polite">{rows === null ? tc("loading") : t("count", { n: shown.length })}</p>
        <div className="flex rounded-full bg-fill p-1 lg:hidden" role="group">
          {(["list", "map"] as const).map((v) => <button key={v} onClick={() => setView(v)} aria-pressed={view === v} className={`flex h-9 items-center gap-1.5 rounded-full px-4 text-[13px] font-bold ${view === v ? "bg-surface shadow-card" : "text-muted"}`}><Icon n={v === "map" ? "map" : "looks"} s={15} />{t(v)}</button>)}
        </div>
      </div>
      <div className="mt-4 grid gap-6 lg:grid-cols-[1fr_minmax(380px,40%)]">
        <div className={view === "map" ? "hidden lg:block" : ""}>
          {rows === null ? <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3">{Array.from({ length: 6 }, (_, i) => <SalonCardSkeleton key={i} />)}</div>
            : shown.length === 0 ? <div className="rounded-card bg-fill p-10 text-center"><p className="text-[18px] font-extrabold">{t("emptyTitle")}</p><p className="sub mt-1">{t("emptyBody")}</p></div>
            : <div className="grid grid-cols-1 gap-x-5 gap-y-7 sm:grid-cols-2 xl:grid-cols-3 [&>a]:w-full">{shown.map((s) => <SalonCard key={s.id} salon={s} locale={locale} from={s.minPrice != null ? tc("from", { price: money(s.minPrice, locale) }) : undefined} />)}</div>}
        </div>
        <div className={`${view === "list" ? "hidden lg:block" : ""} h-[70dvh] lg:sticky lg:top-24 lg:h-[calc(100dvh-8rem)]`}>{rows && <SearchMap salons={shown} currency={price} />}</div>
      </div>
    </div>
  );
}

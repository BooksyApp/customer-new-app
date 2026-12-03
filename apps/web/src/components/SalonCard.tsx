import { brandFallback } from "@/lib/brandFallback";
import Link from "next/link";

import { realCover } from "@/lib/format";
import { formatServicePrice } from "@booqi/shared/price";
import { salonPath, type PublicSalon } from "@/lib/api";
import { Icon } from "./Icon";
import { categoryText, salonCategories } from "@/lib/salon-categories";

/**
 * A salon in a shelf or grid. No time pills here by rule: times show only once a service is known.
 * `sponsored` is the only place the "Sponsorlu" badge may appear (the sponsored rail).
 */
export function SalonCard({ salon, locale, photo, sponsored, sponsoredLabel, meta, from, saved, className }: {
  salon: PublicSalon; locale: string; photo?: string | null; sponsored?: boolean; sponsoredLabel?: string;
  meta?: string; from?: string; saved?: boolean; className?: string;
}) {
  const img = photo ?? realCover(salon.coverImageUrl);
  return (
    <Link href={salonPath(salon)} className={`group block w-[260px] shrink-0 snap-start md:w-[300px] ${className ?? ""}`}>
      <div className="relative aspect-[4/3] overflow-hidden rounded-card bg-fill shadow-card">
        {img ? <img src={img} alt="" loading="lazy" className="h-full w-full object-cover transition duration-500 group-hover:scale-[1.04]" /> : <img src={brandFallback(salon.name, false, salon.category)} alt="" loading="lazy" className="h-full w-full object-cover" />}
        {sponsored && <span className="absolute left-3 top-3 rounded-full bg-surface/95 px-2.5 py-1 text-[11px] font-bold text-ink shadow-card">{sponsoredLabel}</span>}
        {salon.discountPercent ? <span className="absolute right-3 top-3 rounded-full bg-guava px-2.5 py-1 text-[12px] font-extrabold text-white">−{salon.discountPercent}%</span> : null}
        {saved && <span className="absolute bottom-3 right-3 flex h-8 w-8 items-center justify-center rounded-full bg-surface text-guava"><Icon n="heart" s={16} fill /></span>}
      </div>
      <div className="mt-2.5 px-0.5">
        <div className="flex items-start justify-between gap-2">
          <h3 className="truncate text-[16px] font-extrabold leading-tight">{salon.name}</h3>
          {salon.ratingAverage ? (
            <span className="flex shrink-0 items-center gap-1 text-[14px] font-bold"><Icon n="star" s={14} fill className="text-star" />{salon.ratingAverage.toFixed(1)}<span className="font-medium text-muted">({salon.reviewCount})</span></span>
          ) : null}
        </div>
        <div className="mt-1 flex items-center gap-1.5 overflow-hidden text-[13px] text-muted">
          {salonCategories(salon).slice(0, 3).map((c) => <span key={c} className="shrink-0 whitespace-nowrap rounded-full bg-fill px-2 py-0.5 text-[12px] font-semibold text-ink">{categoryText(c)}</span>)}
          {(meta ?? salon.city) && <span className="min-w-0 truncate">{meta ?? salon.city}</span>}
        </div>
        {(from ?? (salon.minPrice != null ? formatServicePrice({ price: salon.minPrice, priceType: "FROM", currency: salon.currency }, locale) : null)) && (
          <p className="mt-1 text-[13px] font-bold text-vtext">{from ?? formatServicePrice({ price: salon.minPrice, priceType: "FROM", currency: salon.currency }, locale)}</p>
        )}
      </div>
    </Link>
  );
}

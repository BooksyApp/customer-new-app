import Link from "next/link";

import { money } from "@/lib/format";
import type { Look } from "@/lib/mocks";
import { Icon } from "./Icon";

/** A look: a photo of a finished result. It knows its service, so times are allowed here. */
export function LookCard({ look, locale, bookLabel, className }: { look: Look; locale: string; bookLabel: string; className?: string }) {
  return (
    <Link href={`/salon/${look.salonSlug ?? look.salonId}`} className={`group relative block aspect-[3/4] w-[220px] shrink-0 snap-start overflow-hidden rounded-card bg-fill shadow-photo md:w-[260px] ${className ?? ""}`}>
      <img src={look.photoUrl} alt={look.title} loading="lazy" className="h-full w-full object-cover transition duration-500 group-hover:scale-[1.04]" />
      <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/75 via-black/30 to-transparent p-3.5 pt-14 text-white">
        <p className="text-[15px] font-extrabold leading-tight">{look.title}</p>
        <p className="mt-0.5 flex items-center gap-1.5 truncate text-[12px] opacity-90">{look.salonName}{look.rating ? <><Icon n="star" s={11} fill className="text-star" />{look.rating.toFixed(1)}</> : null}</p>
        <div className="mt-2 flex items-center justify-between gap-2">
          <span className="text-[13px] font-bold">{look.priceFrom != null ? money(look.priceFrom, locale) : ""}</span>
          <span className="rounded-full bg-white px-3 py-1 text-[12px] font-extrabold text-ink">{look.times[0] ?? bookLabel}</span>
        </div>
      </div>
    </Link>
  );
}

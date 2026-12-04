"use client";

import { useCategoryLabel } from "./useCategoryLabel";

/** A salon category as a small chip, shown in the visitor's language (the card itself stays a server component). */
export function CatChip({ raw }: { raw: string }) {
  const label = useCategoryLabel();
  return <span className="shrink-0 whitespace-nowrap rounded-full bg-fill px-2 py-0.5 text-[12px] font-semibold text-ink">{label(raw)}</span>;
}

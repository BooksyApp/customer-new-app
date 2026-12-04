"use client";

import { useLocale } from "next-intl";
import { useEffect, useState } from "react";

import { categoryLabel, loadCategoryLabels } from "@/lib/category-labels";

/** `label("barbershop")` -> "Bərbərxana" in the visitor's language; re-renders once the catalog has loaded. */
export function useCategoryLabel() {
  const locale = useLocale();
  const [, tick] = useState(0);
  useEffect(() => { let live = true; void loadCategoryLabels(locale).then(() => live && tick((n) => n + 1)); return () => { live = false; }; }, [locale]);
  return (raw: string) => categoryLabel(raw, locale);
}

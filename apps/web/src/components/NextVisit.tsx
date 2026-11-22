"use client";

import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useState } from "react";

import { api, type CustomerBooking } from "@/lib/api";
import { formatWith } from "@/lib/dates";
import { useSession } from "@/lib/session";

/** Signed-in only: the next confirmed visit, with a way back into it. Renders nothing otherwise. */
export function NextVisit() {
  const t = useTranslations("n.home");
  const locale = useLocale();
  const { token } = useSession();
  const [b, setB] = useState<CustomerBooking | null>(null);
  useEffect(() => {
    if (!token) return;
    api.myBookings(token).then((rows) => {
      const now = Date.now();
      const next = rows.filter((r) => ["CONFIRMED", "PENDING"].includes(r.status) && new Date(r.startAt).getTime() > now).sort((a, c) => a.startAt.localeCompare(c.startAt))[0];
      setB(next ?? null);
    }).catch(() => setB(null));
  }, [token]);
  if (!b) return null;
  return (
    <div className="wrap -mt-5 md:-mt-7">
      <div className="relative z-10 flex flex-wrap items-center justify-between gap-4 rounded-card bg-ink p-5 text-canvas shadow-photo">
        <div className="min-w-0">
          <p className="text-[11px] font-extrabold uppercase tracking-wider opacity-70">{t("next")}</p>
          <p className="mt-1 text-[20px] font-extrabold">{formatWith(b.startAt, locale, { weekday: "short", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" })}</p>
          <p className="truncate text-[14px] opacity-80">{[b.serviceName, b.companyName, b.staffName].filter(Boolean).join(" · ")}</p>
        </div>
        <Link href={`/bookings/${b.id}`} className="inline-flex h-11 items-center rounded-full bg-white px-6 text-[14px] font-bold text-[#1d1730]">{t("viewBooking")}</Link>
      </div>
    </div>
  );
}

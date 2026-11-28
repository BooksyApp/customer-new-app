"use client";

import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useState } from "react";

import { api, mergeVisits, type CustomerBooking } from "@/lib/api";
import { groupOf, type BookingGroup } from "@/lib/booking-status";
import { formatWith } from "@/lib/dates";
import { useSession } from "@/lib/session";
import { Icon } from "./Icon";
import { SignInGate } from "./SignInGate";
import { Tabs } from "./Tabs";
import { Sk } from "./Skeletons";

/** W12: upcoming / past / cancelled. The newest upcoming visit leads as a hero card. */
export function BookingsList() {
  const t = useTranslations("n.bookings");
  const locale = useLocale();
  const { token, ready } = useSession();
  const [rows, setRows] = useState<CustomerBooking[] | null>(null);
  const [tab, setTab] = useState<BookingGroup>("upcoming");
  useEffect(() => { if (token) api.myBookings(token).then((r) => setRows(mergeVisits(r))).catch(() => setRows([])); }, [token]);
  if (!ready) return null;
  if (!token) return <SignInGate title={t("gateTitle")} body={t("gateBody")} />;
  const list = (rows ?? []).filter((b) => groupOf(b) === tab).sort((a, b) => (tab === "upcoming" ? a.startAt.localeCompare(b.startAt) : b.startAt.localeCompare(a.startAt)));
  return (
    <div className="wrap max-w-3xl py-5 md:py-8">
      <h1 className="h1">{t("title")}</h1>
      <Tabs className="mt-4" value={tab} onChange={setTab} tabs={(["upcoming", "past", "cancelled"] as const).map((id) => ({ id, label: t(id) }))} />
      <ul className="mt-5 space-y-3">
        {rows === null && [0, 1, 2].map((i) => <li key={i}><Sk className="h-28 w-full !rounded-card" /></li>)}
        {list.map((b, i) => (
          <li key={b.id}>
            <Link href={`/bookings/${b.id}`} className={`block rounded-card p-5 shadow-card transition hover:brightness-[.98] ${tab === "upcoming" && i === 0 ? "bg-ink text-canvas" : "bg-surface"}`}>
              <p className="text-[12px] font-extrabold uppercase tracking-wider opacity-70">{formatWith(b.startAt, locale, { weekday: "short", day: "numeric", month: "long" })} · {formatWith(b.startAt, locale, { hour: "2-digit", minute: "2-digit" })}</p>
              <p className="mt-1 text-[18px] font-extrabold">{(b.visitServices?.length ? b.visitServices : [b.serviceName]).filter(Boolean).join(" + ")}</p>
              <p className="mt-0.5 flex items-center gap-1.5 text-[14px] opacity-80"><Icon n="pin" s={14} />{b.companyName}{b.staffName ? ` · ${b.staffName}` : ""}</p>
            </Link>
          </li>
        ))}
        {rows && list.length === 0 && <li className="rounded-card bg-fill p-10 text-center"><p className="text-[18px] font-extrabold">{t(`empty.${tab}`)}</p>{tab === "upcoming" && <Link href="/search" className="mt-4 inline-flex h-11 items-center rounded-full bg-violet px-6 text-[14px] font-bold text-white">{t("find")}</Link>}</li>}
      </ul>
    </div>
  );
}

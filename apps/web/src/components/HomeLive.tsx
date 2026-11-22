"use client";

import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";

import { api, type CustomerBooking } from "@/lib/api";
import { formatWith } from "@/lib/dates";
import { useSession } from "@/lib/session";

/** `.live` card of the spec: the next confirmed visit. Signed-in only; nothing otherwise. */
export function NextVisitCard() {
  const t = useTranslations("n.home");
  const locale = useLocale();
  const { token } = useSession();
  const [b, setB] = useState<CustomerBooking | null>(null);
  useEffect(() => {
    if (!token) { setB(null); return; }
    api.myBookings(token).then((rows) => {
      const now = Date.now();
      setB(rows.filter((r) => ["CONFIRMED", "PENDING"].includes(r.status) && new Date(r.startAt).getTime() > now).sort((a, c) => a.startAt.localeCompare(c.startAt))[0] ?? null);
    }).catch(() => setB(null));
  }, [token]);
  if (!b) return null;
  const days = Math.max(0, Math.round((new Date(b.startAt).getTime() - Date.now()) / 86400000));
  return (
    <div className="live" style={{ marginTop: 24, padding: "18px 20px" }}>
      <div className="k">{t("next").toUpperCase()} · {days}</div>
      <div style={{ fontSize: 26, fontWeight: 800, letterSpacing: "-.02em", marginTop: 2 }}>{formatWith(b.startAt, locale, { weekday: "short", day: "numeric", month: "long" })} · {formatWith(b.startAt, locale, { hour: "2-digit", minute: "2-digit" })}</div>
      <div className="sm" style={{ opacity: 0.85, fontWeight: 600 }}>{[b.serviceName, b.companyName, b.staffName].filter(Boolean).join(" · ")}</div>
      <div className="row gap8" style={{ marginTop: 14 }}><Link className="btn btn-wh s" href={`/bookings/${b.id}`}>{t("viewBooking")}</Link></div>
    </div>
  );
}

function Hello({ mobile }: { mobile?: boolean }) {
  const t = useTranslations("n.home");
  const { name } = useSession();
  const first = name.trim().split(/\s+/)[0];
  if (!first) return null;
  return mobile ? <small>{t("helloName", { name: first })}</small> : <div className="t-m b7" style={{ fontSize: 17 }}>{t("helloName", { name: first })}</div>;
}

/** The server markup leaves [data-slot] holes for the signed-in bits; this fills them after mount. */
export function Slots() {
  const [els, setEls] = useState<Record<string, Element | null>>({});
  useEffect(() => {
    const q = (k: string) => (document.querySelector(`.dsk [data-slot="${k}"], .mob [data-slot="${k}"]`) ? Array.from(document.querySelectorAll(`[data-slot="${k}"]`)) : []);
    const m: Record<string, Element | null> = {};
    for (const k of ["hello", "hello-m", "live", "live-m"]) m[k] = q(k).find((e) => (e as HTMLElement).offsetParent !== null) ?? null;
    setEls(m);
  }, []);
  return <>{els["hello"] && createPortal(<Hello />, els["hello"])}{els["hello-m"] && createPortal(<Hello mobile />, els["hello-m"])}{els["live"] && createPortal(<NextVisitCard />, els["live"])}{els["live-m"] && createPortal(<NextVisitCard />, els["live-m"])}</>;
}

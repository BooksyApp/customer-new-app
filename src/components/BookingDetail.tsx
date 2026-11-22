"use client";

import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useState } from "react";

import { api, type CustomerBooking } from "@/lib/api";
import { canCancel } from "@/lib/booking-status";
import { formatWith } from "@/lib/dates";
import { money } from "@/lib/format";
import { USE_MOCKS } from "@/lib/mocks";
import { useSession } from "@/lib/session";
import { Icon } from "./Icon";
import { Sheet } from "./Sheet";
import { SignInGate } from "./SignInGate";

/** W13: one visit with Gecikirəm (running late), directions, call and cancel. */
export function BookingDetail({ id }: { id: string }) {
  const t = useTranslations("n.bookings");
  const locale = useLocale();
  const { token, ready } = useSession();
  const [b, setB] = useState<CustomerBooking | null | undefined>(undefined);
  const [late, setLate] = useState(false), [mins, setMins] = useState(10), [sent, setSent] = useState(false);
  const [cancel, setCancel] = useState(false), [busy, setBusy] = useState(false), [err, setErr] = useState("");
  useEffect(() => { if (token) api.booking(token, id).then(setB).catch(() => setB(null)); }, [token, id]);
  if (!ready) return null;
  if (!token) return <SignInGate title={t("gateTitle")} body={t("gateBody")} />;
  if (b === undefined) return <div className="wrap max-w-2xl py-8"><div className="h-64 animate-pulse rounded-card bg-fill" /></div>;
  if (b === null) return <div className="wrap max-w-2xl py-16 text-center"><p className="h2">{t("notFound")}</p><Link href="/bookings" className="mt-4 inline-block font-bold text-vtext">{t("title")}</Link></div>;
  const doCancel = async () => {
    setBusy(true); setErr("");
    try { await api.cancelBooking(token, b.id); setB({ ...b, status: "CANCELLED" }); setCancel(false); } catch { setErr(t("cancelFailed")); } finally { setBusy(false); }
  };
  const Row = ({ k, v }: { k: string; v: string }) => <div className="flex justify-between gap-4 border-b border-line py-3 last:border-0"><dt className="text-muted">{k}</dt><dd className="text-right font-bold">{v}</dd></div>;
  const act = "flex h-12 flex-1 items-center justify-center gap-2 rounded-full bg-surface text-[14px] font-bold shadow-[inset_0_0_0_1px_var(--line)] hover:bg-fill";
  return (
    <div className="wrap max-w-2xl py-5 md:py-8">
      <Link href="/bookings" className="inline-flex items-center gap-1 text-[14px] font-bold text-muted"><Icon n="left" s={16} />{t("title")}</Link>
      <div className="mt-3 rounded-card bg-ink p-6 text-canvas shadow-photo">
        <span className="rounded-full bg-white/15 px-3 py-1 text-[12px] font-bold">{t(`status.${b.status}` as "status.CONFIRMED")}</span>
        <p className="mt-3 text-[26px] font-extrabold leading-tight">{formatWith(b.startAt, locale, { weekday: "long", day: "numeric", month: "long" })}</p>
        <p className="text-[18px] font-bold opacity-90">{formatWith(b.startAt, locale, { hour: "2-digit", minute: "2-digit" })}</p>
        <p className="mt-2 text-[14px] opacity-80">{b.companyName}</p>
      </div>
      <dl className="mt-4 rounded-card bg-surface px-5 py-1 shadow-card">
        <Row k={t("service")} v={(b.visitServices?.length ? b.visitServices : [b.serviceName ?? ""]).join(" + ")} />
        {b.staffName && <Row k={t("specialist")} v={b.staffName} />}
        {b.addressFull && <Row k={t("address")} v={b.addressFull} />}
        <Row k={t("price")} v={money(b.priceAfterDiscount ?? b.price ?? null, locale)} />
        <Row k={t("payment")} v={t("atSalon")} />
      </dl>
      {canCancel(b) && (
        <>
          <button type="button" onClick={() => setLate(true)} className="mt-4 flex h-[52px] w-full items-center justify-center gap-2 rounded-full bg-guava text-[16px] font-bold text-white"><Icon n="clock" s={18} />{t("late")}</button>
          <div className="mt-3 flex gap-3">
            {b.latitude != null && <a href={`https://www.google.com/maps/dir/?api=1&destination=${b.latitude},${b.longitude}`} target="_blank" rel="noopener noreferrer" className={act}><Icon n="route" s={17} />{t("directions")}</a>}
            <Link href={`/salon/${b.companyId}`} className={act}>{t("rebook")}</Link>
          </div>
          <button type="button" onClick={() => setCancel(true)} className="mt-6 w-full text-center text-[14px] font-bold text-gink">{t("cancel")}</button>
        </>
      )}
      <Sheet open={late} onClose={() => { setLate(false); setSent(false); }} title={t("late")}>
        {sent ? <p role="status" className="rounded-2xl bg-oksoft p-4 font-bold text-ok">{t("lateSent", { n: mins })}</p> : (
          <>
            <p className="sub">{t("lateBody", { salon: b.companyName })}</p>
            <div className="mt-4 grid grid-cols-4 gap-2">{[5, 10, 15, 20].map((m) => <button key={m} onClick={() => setMins(m)} aria-pressed={mins === m} className={`h-12 rounded-full text-[15px] font-bold ${mins === m ? "bg-ink text-canvas" : "bg-fill"}`}>{m}′</button>)}</div>
            {/* MOCK: needs backend POST /api/customer/bookings/{id}/late {minutes}; with mocks off the salon is reached by phone. */}
            {USE_MOCKS ? <button onClick={() => setSent(true)} className="mt-5 h-[52px] w-full rounded-full bg-violet text-[16px] font-bold text-white shadow-cta">{t("lateSend")}</button>
              : <p className="mt-5 rounded-2xl bg-fill p-4 text-[14px]">{t("lateCall")}</p>}
          </>
        )}
      </Sheet>
      <Sheet open={cancel} onClose={() => setCancel(false)} title={t("cancel")}>
        <p className="sub">{t("cancelBody")}</p>
        {err && <p role="alert" className="mt-3 font-bold text-gink">{err}</p>}
        <button onClick={doCancel} disabled={busy} className="mt-5 h-[52px] w-full rounded-full bg-guava text-[16px] font-bold text-white disabled:opacity-60">{t("cancelYes")}</button>
        <button onClick={() => setCancel(false)} className="mt-2 h-12 w-full rounded-full font-bold">{t("cancelNo")}</button>
      </Sheet>
    </div>
  );
}

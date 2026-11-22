"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { useCallback, useEffect, useMemo, useState } from "react";

import { api, ApiError, type PublicSalonProfile } from "@/lib/api";
import { bookingSource } from "@/lib/bookingSource";
import { formatWith } from "@/lib/dates";
import { money } from "@/lib/format";
import { useSession } from "@/lib/session";
import { Icon } from "./Icon";

type Step = "service" | "staff" | "time" | "review" | "done";
const STEPS: Step[] = ["service", "staff", "time", "review"];
const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

/**
 * service -> specialist -> time -> review. The choice lives in the URL (?service&staff&date&time), so a guest
 * who signs in lands on the same booking. Booking needs an account; payment is at the salon.
 */
export function BookingFlow({ profile: p }: { profile: PublicSalonProfile }) {
  const t = useTranslations("n.booking");
  const tc = useTranslations("n.common");
  const locale = useLocale();
  const router = useRouter();
  const path = usePathname();
  const sp = useSearchParams();
  const { token, ready } = useSession();
  const svcId = sp.get("service"), staffId = sp.get("staff"), date = sp.get("date"), time = sp.get("time");
  const svc = p.services.find((s) => String(s.id) === svcId) ?? null;
  const [slots, setSlots] = useState<string[] | null>(null);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [done, setDone] = useState<string | null>(null);

  const set = useCallback((patch: Record<string, string | null>) => {
    const q = new URLSearchParams(sp.toString());
    Object.entries(patch).forEach(([k, v]) => (v === null ? q.delete(k) : q.set(k, v)));
    router.replace(`${path}?${q.toString()}`, { scroll: false });
  }, [sp, router, path]);

  const step: Step = done ? "done" : !svc ? "service" : staffId === null ? "staff" : !date || !time ? "time" : "review";
  const staffList = useMemo(() => (svc ? p.staff.filter((m) => !m.serviceIds || m.serviceIds.map(String).includes(String(svc.id))) : []), [p.staff, svc]);
  const staff = staffList.find((m) => String(m.id) === staffId) ?? null;
  const days = useMemo(() => Array.from({ length: 14 }, (_, i) => { const d = new Date(); d.setDate(d.getDate() + i); return d; }), []);
  const day = date ?? iso(days[0]);

  useEffect(() => {
    if (step !== "time" || !svc) return;
    let live = true;
    setSlots(null);
    api.slots(token, p.id, svc.id, day, staffId && staffId !== "any" ? staffId : undefined).then((r) => live && setSlots(r));
    return () => { live = false; };
  }, [step, svc, day, staffId, p.id, token]);

  const here = `${path}?${sp.toString()}`;
  const confirm = async () => {
    if (!token || !svc || !date || !time) return;
    setBusy(true); setErr("");
    try {
      const r = await api.createBooking(token, {
        businessId: p.id, serviceId: svc.id, staffId: staffId && staffId !== "any" ? staffId : undefined,
        appointmentDate: date, startTime: time, notes: note.trim() || undefined,
        paymentPreference: "SALON", locale, source: bookingSource(),
      });
      setDone(String((r as { id?: unknown }).id ?? ""));
    } catch (e) {
      setErr(e instanceof ApiError ? e.message : t("failed"));
    } finally { setBusy(false); }
  };

  const idx = STEPS.indexOf(step as Step);
  const back = () => {
    if (step === "review") set({ time: null });
    else if (step === "time") set({ staff: null, date: null, time: null });
    else if (step === "staff") set({ service: null });
    else router.push(`/salon/${p.slug ?? p.id}`);
  };
  const Row = ({ label, value, onEdit }: { label: string; value: string; onEdit?: () => void }) => (
    <div className="flex items-center justify-between gap-3 border-b border-line py-3 last:border-0">
      <div className="min-w-0"><p className="text-[12px] font-bold uppercase tracking-wider text-muted">{label}</p><p className="truncate font-bold">{value}</p></div>
      {onEdit && <button type="button" onClick={onEdit} className="shrink-0 text-[13px] font-bold text-vtext">{t("change")}</button>}
    </div>
  );

  if (step === "done") return (
    <div className="wrap flex min-h-[70dvh] max-w-xl flex-col items-center justify-center py-12 text-center">
      <span className="flex h-20 w-20 items-center justify-center rounded-full bg-oksoft text-ok"><Icon n="check" s={38} /></span>
      <h1 className="h1 mt-6 !text-[28px]">{t("doneTitle")}</h1>
      <p className="sub mt-2">{svc?.name} · {p.name}</p>
      <p className="mt-1 text-[18px] font-extrabold">{date && time && formatWith(`${date}T${time}`, locale, { weekday: "long", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" })}</p>
      <p className="sub mt-3">{t("payAtSalon")}</p>
      <div className="mt-7 flex w-full flex-col gap-3 sm:flex-row sm:justify-center">
        <Link href="/bookings" className="inline-flex h-[52px] items-center justify-center rounded-full bg-violet px-8 text-[16px] font-bold text-white shadow-cta">{t("myBookings")}</Link>
        <Link href="/" className="inline-flex h-[52px] items-center justify-center rounded-full bg-surface px-8 text-[16px] font-bold shadow-[inset_0_0_0_1px_var(--line)]">{t("home")}</Link>
      </div>
    </div>
  );

  return (
    <div className="wrap max-w-2xl pb-28 pt-4 md:pt-8">
      <div className="flex items-center gap-3">
        <button type="button" onClick={back} aria-label={t("back")} className="flex h-10 w-10 items-center justify-center rounded-full bg-surface shadow-card"><Icon n="left" s={20} /></button>
        <div className="min-w-0"><p className="truncate text-[13px] text-muted">{p.name}</p><h1 className="text-[22px] font-extrabold leading-tight">{t(`step.${step}`)}</h1></div>
      </div>
      <div className="mt-4 flex gap-1.5" role="progressbar" aria-valuemin={1} aria-valuemax={4} aria-valuenow={idx + 1}>{STEPS.map((s, i) => <span key={s} className={`h-1.5 flex-1 rounded-full ${i <= idx ? "bg-violet" : "bg-line"}`} />)}</div>

      <div className="mt-6">
        {step === "service" && (
          <ul className="space-y-2.5">{p.services.map((s) => (
            <li key={s.id}><button type="button" onClick={() => set({ service: String(s.id) })} className="flex w-full items-center justify-between gap-4 rounded-2xl bg-surface p-4 text-left shadow-card hover:bg-fill">
              <span className="min-w-0"><span className="block font-extrabold">{s.name}</span><span className="text-[13px] text-muted">{s.durationMinutes} {t("min")}</span></span>
              <span className="font-extrabold">{money(s.price ?? null, locale)}</span></button></li>))}</ul>
        )}
        {step === "staff" && (
          <ul className="space-y-2.5">
            {[{ id: "any", name: t("anyone"), role: t("anyoneSub"), avatarUrl: null }, ...staffList].map((m) => (
              <li key={m.id}><button type="button" onClick={() => set({ staff: String(m.id) })} className="flex w-full items-center gap-4 rounded-2xl bg-surface p-4 text-left shadow-card hover:bg-fill">
                <span className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-full bg-vsoft text-[18px] font-extrabold text-vtext">{m.avatarUrl ? <img src={m.avatarUrl} alt="" className="h-full w-full object-cover" /> : m.id === "any" ? <Icon n="user" /> : m.name.charAt(0)}</span>
                <span className="min-w-0"><span className="block font-extrabold">{m.name}</span><span className="text-[13px] text-muted">{m.role}</span></span></button></li>
            ))}
          </ul>
        )}
        {step === "time" && (
          <>
            <div className="no-bar -mx-4 flex gap-2 overflow-x-auto px-4 pb-1 md:mx-0 md:px-0" role="tablist">
              {days.map((d) => { const on = iso(d) === day; return (
                <button key={iso(d)} role="tab" aria-selected={on} onClick={() => set({ date: iso(d), time: null })} className={`flex h-[72px] w-16 shrink-0 flex-col items-center justify-center rounded-2xl text-[12px] font-bold transition ${on ? "bg-violet text-white shadow-cta" : "bg-surface shadow-card"}`}>
                  <span className="opacity-80">{formatWith(d, locale, { weekday: "short" })}</span><span className="text-[20px] font-extrabold">{d.getDate()}</span></button>); })}
            </div>
            <div className="mt-6 grid grid-cols-3 gap-2.5 sm:grid-cols-4">
              {slots === null ? Array.from({ length: 8 }, (_, i) => <span key={i} className="h-12 animate-pulse rounded-full bg-fill" />) : slots.map((s) => (
                <button key={s} onClick={() => set({ date: day, time: s })} className="h-12 rounded-full bg-surface text-[15px] font-bold shadow-[inset_0_0_0_1px_var(--line)] transition hover:bg-vsoft hover:text-vtext">{s}</button>))}
            </div>
            {slots?.length === 0 && <p className="mt-6 rounded-2xl bg-fill p-5 text-center text-muted">{t("noSlots")}</p>}
          </>
        )}
        {step === "review" && svc && date && time && (
          <>
            <div className="rounded-card bg-surface px-5 py-2 shadow-card">
              <Row label={t("service")} value={`${svc.name} · ${money(svc.price ?? null, locale)}`} onEdit={() => set({ service: null, staff: null, date: null, time: null })} />
              <Row label={t("specialist")} value={staff?.name ?? t("anyone")} onEdit={() => set({ staff: null, date: null, time: null })} />
              <Row label={t("when")} value={formatWith(`${date}T${time}`, locale, { weekday: "long", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" })} onEdit={() => set({ date: null, time: null })} />
              <Row label={t("where")} value={p.businessAddress ?? p.name} />
            </div>
            <label className="mt-4 block"><span className="text-[13px] font-bold text-muted">{t("note")}</span>
              <textarea value={note} onChange={(e) => setNote(e.target.value)} rows={2} maxLength={300} className="mt-1.5 w-full rounded-2xl bg-surface p-4 text-[15px] shadow-[inset_0_0_0_1px_var(--line)] outline-none focus:shadow-[inset_0_0_0_2px_var(--violet)]" /></label>
            <p className="mt-4 flex items-start gap-2 rounded-2xl bg-oksoft p-4 text-[13.5px] font-medium text-ok"><Icon n="check" s={18} className="mt-0.5 shrink-0" />{t("payAtSalon")}</p>
            {err && <p role="alert" className="mt-3 rounded-2xl bg-gsoft p-4 text-[14px] font-bold text-gink">{err}</p>}
          </>
        )}
      </div>

      {step === "review" && ready && (
        <div className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-surface p-3 pb-[max(12px,env(safe-area-inset-bottom))] shadow-photo">
          <div className="mx-auto max-w-2xl px-1">
            {token ? <button onClick={confirm} disabled={busy} className="h-[52px] w-full rounded-full bg-violet text-[16px] font-bold text-white shadow-cta disabled:opacity-60">{busy ? tc("loading") : t("confirm")}</button>
              : <><Link href={`/signin?next=${encodeURIComponent(here)}`} className="inline-flex h-[52px] w-full items-center justify-center rounded-full bg-violet text-[16px] font-bold text-white shadow-cta">{t("signInToConfirm")}</Link><p className="mt-2 text-center text-[12px] text-muted">{t("needAccount")}</p></>}
          </div>
        </div>
      )}
    </div>
  );
}

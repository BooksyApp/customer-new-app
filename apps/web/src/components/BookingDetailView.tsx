"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";

import { api, ApiError, salonPath, type CustomerBooking as B, type PublicSalonProfile as SalonProfile } from "@/lib/api";
import { downloadBookingIcs } from "@/lib/api-booking";
import { bookingErrorText } from "@/lib/booking-errors";
import { cancelWindowText } from "@/lib/booking-pricing";
import { canCancel, groupOf } from "@/lib/booking-status";
import { dayDiff, isoDay, loadVisits, upcomingOf, visitTitle } from "@/lib/bookings-view";
import { useSession } from "@/lib/session";
import { Icon } from "./Icon";
import { Sheet } from "./Sheet";
import { btnOutline, btnPrimary, cover, dayLong, directionsHref, hm, money, StatusPill, timeRange, VisitMap, type Geo } from "./bookings-ui";

/** Reasons the customer can give for a cancellation (the salon sees the chosen one). Same four as the mobile app. */
const REASONS = ["Planım dəyişdi", "Xəstələndim", "Başqa vaxt lazımdır", "Başqa salon seçdim"];
const WD = ["Bazar", "B.e.", "Ç.a.", "Çərşənbə", "C.a.", "Cümə", "Şənbə"];
const SHORT_MONTHS = ["yan", "fev", "mar", "apr", "may", "iyn", "iyl", "avq", "sen", "okt", "noy", "dek"];
const linePrice = (x: B) => { const m = money(x); return m || "—"; };
const same = (x: B, id: string) => x.id === id || !!x.visitItems?.some((i) => i.id === id);

const chip = (on: boolean) => `inline-flex h-9 items-center rounded-full px-3.5 text-[13px] font-bold transition ${on ? "bg-violet text-white" : "bg-fill2 text-ink hover:bg-fill"}`;

function Row({ icon, label, children }: { icon: string; label: string; children: ReactNode }) {
  return (
    <div className="flex items-start gap-3.5 py-3">
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-vsoft text-vtext"><Icon n={icon} s={18} /></span>
      <div className="min-w-0 flex-1">
        <p className="text-[12px] font-bold uppercase tracking-wide text-muted">{label}</p>
        <div className="mt-0.5 text-[15.5px] font-bold leading-snug text-ink">{children}</div>
      </div>
    </div>
  );
}

const Skeleton = () => (
  <div className="mx-auto w-full max-w-[1100px] px-4 pt-8 md:px-6 md:pt-12" aria-busy="true">
    <div className="h-8 w-48 animate-pulse rounded-full bg-fill" />
    <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1fr)_440px]"><div className="h-[420px] animate-pulse rounded-[28px] bg-fill" /><div className="h-[420px] animate-pulse rounded-[28px] bg-fill" /></div>
  </div>
);

/**
 * /bookings/[id] for a visit that is still ahead: details, prices, the salon on a real map and the actions, in React blocks.
 * A visit that is over or cancelled keeps the spec frame (`past`), which fills itself from the same booking.
 */
export function BookingDetailView({ id, past }: { id: string; past: ReactNode }) {
  const router = useRouter();
  const { token, ready } = useSession();
  const [list, setList] = useState<B[] | null>(null);
  const [cur, setCur] = useState<B | null>(null);
  const [profile, setProfile] = useState<SalonProfile | null>(null);
  const [panel, setPanel] = useState<"late" | "resched" | "cancel" | null>(null);
  const [mins, setMins] = useState(10);
  const [lateDone, setLateDone] = useState(false);
  const [days, setDays] = useState<string[]>([]);
  const [day, setDay] = useState("");
  const [slots, setSlots] = useState<Record<string, string[]>>({});
  const [time, setTime] = useState<string | null>(null);
  const [reason, setReason] = useState(REASONS[0]);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");

  const pick = useCallback((rows: B[]) => (id === "current" ? (upcomingOf(rows).find((b) => dayDiff(b.startAt) === 0) ?? upcomingOf(rows)[0] ?? null) : (rows.find((b) => same(b, id)) ?? null)), [id]);
  useEffect(() => {
    if (!ready) return;
    if (!token) { router.replace(`/signin?next=${encodeURIComponent(`/bookings/${id}`)}`); return; }
    let dead = false;
    loadVisits(token).catch(() => [] as B[]).then((rows) => {
      if (dead) return;
      const b = pick(rows);
      if (!b) { router.replace("/bookings"); return; }
      setList(rows); setCur(b);
      const d0 = new Date(); setDays(Array.from({ length: 7 }, (_, i) => { const d = new Date(d0); d.setDate(d.getDate() + i); return isoDay(d); })); setDay(isoDay(d0));
      if (groupOf(b) === "upcoming" && dayDiff(b.startAt) === 0 && new URLSearchParams(window.location.search).get("late") === "1") setPanel("late");
      api.salonProfile(b.companyId).then((p) => { if (!dead) setProfile(p); }).catch(() => undefined);
    });
    return () => { dead = true; };
  }, [ready, token, id, router, pick]);

  const combo = useMemo(() => { const m: Record<string, string> = {}; profile?.services.forEach((s) => { if (s.combo) m[s.id] = s.name; }); return m; }, [profile]);
  const geo: Geo = cur && (cur.latitude ?? profile?.latitude) != null && (cur.longitude ?? profile?.longitude) != null
    ? { lat: (cur.latitude ?? profile?.latitude) as number, lng: (cur.longitude ?? profile?.longitude) as number } : null;

  const loadSlots = useCallback(async (d: string, b: B) => {
    const parts = (b.visitItems?.length ? b.visitItems : [b]).filter((x) => x.serviceId);
    if (!parts.length) { setSlots((s) => ({ ...s, [d]: [] })); return; }
    const items = parts.map((x) => ({ serviceId: x.serviceId as string, staffId: x.staffAutoAssigned ? null : x.staffId ?? null }));
    const r = await api.basketSlots(b.companyId, { date: d, items }, { excludeBookingId: b.id, token }).catch(() => null);
    setSlots((s) => ({ ...s, [d]: r ? r.slots.map((x) => x.startTime) : [] }));
  }, [token]);

  if (!ready || !token || !cur || !list) return <Skeleton />;
  if (groupOf(cur) !== "upcoming") return <>{past}<HideChrome /></>;

  const b = cur;
  const items = b.visitItems?.length ? b.visitItems : [b];
  const title = visitTitle(b, combo);
  const d = dayDiff(b.startAt);
  const today = d === 0 && canCancel(b);
  const can = canCancel(b);
  const when = d === 0 ? "Bu gün" : d === 1 ? "Sabah" : "";
  const windowText = cancelWindowText(profile?.cancellationWindowHours);
  const multi = !!b.visitId && (b.visitItems?.length ?? 0) > 1;
  const paid = /PAID/i.test(b.paymentStatus ?? "") && !/UNPAID/i.test(b.paymentStatus ?? "");

  const open = (p: "late" | "resched" | "cancel") => { setMsg(""); setPanel(p); if (p === "resched") { setTime(null); void loadSlots(day, b); } };
  const close = () => { setPanel(null); setMsg(""); };
  const refresh = async () => { const rows = await loadVisits(token); setList(rows); setCur(rows.find((x) => same(x, b.id)) ?? b); setSlots({}); };
  const sendLate = () => {
    if (busy || lateDone) return;
    setBusy(true); setMsg("");
    api.lateBooking(token, (b.visitItems?.[0] ?? b).id, mins).then(() => { setBusy(false); setLateDone(true); })
      .catch((e) => { setBusy(false); setMsg(e instanceof ApiError && e.status === 409 ? "Gecikmə yalnız rezervin günündə və ləğv edilməmiş rezerv üçün bildirilir." : bookingErrorText(e, "Xəbər göndərilmədi, salona zəng edin.")); });
  };
  const doResched = () => {
    if (!time || busy) return;
    setBusy(true); setMsg("");
    // A multi-service visit moves as a whole; a single booking on its own.
    const p = multi && b.visitId ? api.rescheduleVisit(token, b.visitId, { appointmentDate: day, startTime: time }) : api.rescheduleBooking(token, b.id, day, time);
    p.then(refresh).then(() => { setBusy(false); setPanel(null); }).catch((e) => { setBusy(false); setMsg(bookingErrorText(e, "Alınmadı, bir az sonra yenidən cəhd edin.")); });
  };
  const doCancel = () => {
    if (busy) return;
    setBusy(true); setMsg("");
    // A multi-service visit goes as a whole (one call); a single booking on its own.
    const p = multi && b.visitId ? api.cancelVisit(token, b.visitId, reason) : api.cancelBooking(token, b.id, reason);
    p.then(async () => { const rows = await loadVisits(token); setList(rows); setCur(rows.find((x) => same(x, b.id)) ?? { ...b, status: "CANCELLED" }); setBusy(false); setPanel(null); })
      .catch((e) => { setBusy(false); setMsg(bookingErrorText(e, "Alınmadı, bir az sonra yenidən cəhd edin.")); });
  };

  const tile = "flex h-[68px] min-w-0 flex-col items-center justify-center gap-1 rounded-[18px] border border-line bg-surface px-2 text-center text-[12.5px] font-bold leading-tight text-ink transition hover:bg-fill";
  const err = msg && <p role="alert" className="mt-3 text-[13px] font-bold text-[#e83e63]">{msg}</p>;

  return (
    <div className="mx-auto w-full max-w-[1100px] px-4 pb-28 pt-5 md:px-6 md:pb-24 md:pt-10">
      <Link href="/bookings" className="inline-flex items-center gap-1 text-[14px] font-bold text-muted hover:text-ink"><Icon n="back" s={16} />Rezervlərim</Link>
      <div className="mt-4 grid gap-6 lg:grid-cols-[minmax(0,1fr)_440px] lg:gap-8">
        <div className="min-w-0 space-y-5">
          <section className="rounded-[28px] border border-line bg-surface p-5 shadow-card md:p-7" aria-label="Rezerv">
            <div className="flex flex-wrap items-center gap-2">
              {when && <span className="inline-flex h-7 items-center rounded-full bg-violet px-3 text-[12px] font-extrabold uppercase tracking-wide text-white">{when}</span>}
              <StatusPill b={b} />
              <span className="ml-auto text-[12.5px] font-semibold text-muted">Rezerv № {b.id.slice(0, 8).toUpperCase()}</span>
            </div>
            <h1 className="mt-3 text-[26px] font-extrabold leading-tight tracking-tight text-ink md:text-[32px]">{title}</h1>
            <div className="mt-3 divide-y divide-line border-t border-line">
              <Link href={salonPath({ id: b.companyId })} className="flex items-center gap-3.5 py-3 transition hover:opacity-80">
                <img src={cover(b)} alt="" className="h-10 w-10 shrink-0 rounded-full object-cover" />
                <div className="min-w-0 flex-1"><p className="text-[12px] font-bold uppercase tracking-wide text-muted">Salon</p><p className="mt-0.5 truncate text-[15.5px] font-bold text-ink">{b.companyName}</p></div>
                <Icon n="chev" s={16} className="shrink-0 text-ink3" />
              </Link>
              {b.staffName && <Row icon="user" label="Usta">{b.staffName}</Row>}
              <Row icon="cal" label="Tarix və vaxt">{dayLong(b.startAt)} · {timeRange(b)}</Row>
            </div>
          </section>

          <section className="rounded-[28px] border border-line bg-surface p-5 shadow-card md:p-7" aria-label="Qiymət">
            <h2 className="text-[17px] font-extrabold tracking-tight text-ink">Xidmətlər və qiymət</h2>
            <ul className="mt-3 space-y-2.5">
              {items.map((x) => (
                <li key={x.id} className={`flex items-baseline justify-between gap-4 text-[15px] font-semibold ${x.status === "CANCELLED" ? "text-muted line-through opacity-60" : "text-ink"}`}>
                  <span className="min-w-0">{x.serviceName ?? title}</span><span className="shrink-0 font-bold">{linePrice(x)}</span>
                </li>
              ))}
            </ul>
            <div className="mt-4 flex items-baseline justify-between gap-4 border-t border-line pt-4">
              <span className="text-[16px] font-extrabold text-ink">Cəmi</span><span className="text-[22px] font-extrabold text-ink">{money(b) || "—"}</span>
            </div>
            <p className="mt-4 flex items-center gap-2 rounded-[16px] bg-fill2 px-4 py-3 text-[13.5px] font-semibold text-muted"><Icon n="cash" s={17} className="shrink-0" />{paid ? "Ödənilib" : "Ödəniş salonda"}</p>
          </section>
        </div>

        <aside className="min-w-0 lg:sticky lg:top-24 lg:self-start" aria-label="Ünvan və əməliyyatlar">
          <div className="overflow-hidden rounded-[28px] border border-line bg-surface shadow-card">
            {geo && <VisitMap b={b} geo={geo} className="h-[240px] md:h-[280px]" />}
            <div className="p-5">
              {b.addressFull && <p className="flex items-start gap-2 text-[14.5px] font-bold leading-snug text-ink"><Icon n="pin" s={17} className="mt-0.5 shrink-0 text-vtext" />{b.addressFull}</p>}
              {today && <button type="button" className={`${btnPrimary} mt-4 w-full`} onClick={() => open("late")}><Icon n="timer" s={17} />Gecikirəm</button>}
              <div className={`grid grid-cols-2 gap-2 ${b.addressFull || today ? "mt-4" : ""} ${can ? "sm:grid-cols-4 lg:grid-cols-4" : "sm:grid-cols-2"}`}>
                <button type="button" className={tile} onClick={() => window.open(directionsHref(b, geo), "_blank", "noopener")}><Icon n="route" s={19} />Marşrut</button>
                <button type="button" className={tile} onClick={() => void downloadBookingIcs(token, b.id)}><Icon n="cal" s={19} />Təqvim</button>
                {can && <button type="button" className={tile} onClick={() => open("resched")}><Icon n="refresh" s={19} />Vaxtı dəyiş</button>}
                {can && <button type="button" className={`${tile} text-[#b91c1c]`} onClick={() => open("cancel")}><Icon n="x" s={19} />Ləğv et</button>}
              </div>
              {!today && can && <p className="mt-3 text-[12.5px] font-medium text-muted">Gecikirəm düyməsi görüş günü görünür</p>}
              {b.businessPhone && <a href={`tel:${b.businessPhone}`} className={`${btnOutline} mt-4 w-full`}><Icon n="phone" s={16} />{b.businessPhone}</a>}
            </div>
          </div>
        </aside>
      </div>

      <Sheet open={panel === "late"} onClose={close} title="Gecikirsiniz?">
        <p className="text-[14px] font-medium leading-relaxed text-muted">Salona əvvəlcədən xəbər verək ki, {b.staffName ?? "usta"} planını tənzimləsin. Qərarı salon verir.</p>
        <div className="mt-4 grid grid-cols-3 gap-2">
          {[5, 10, 15].map((m) => (
            <button key={m} type="button" onClick={() => { setMins(m); setLateDone(false); }} className={`flex h-[64px] flex-col items-center justify-center rounded-[18px] border text-ink ${mins === m ? "border-violet shadow-[inset_0_0_0_1px_var(--violet)]" : "border-line"}`}>
              <b className="text-[20px] font-extrabold">{m === 15 ? "15+" : m}</b><span className="text-[11.5px] font-semibold text-muted">dəq</span>
            </button>
          ))}
        </div>
        <button type="button" disabled={busy || lateDone} onClick={sendLate} className={`${btnPrimary} mt-4 w-full ${busy || lateDone ? "opacity-70" : ""}`}>{lateDone ? "Salona xəbər getdi ✓" : `Salona xəbər ver: ${mins >= 15 ? "15+" : mins} dəq`}</button>
        {err}
        <button type="button" onClick={() => open("resched")} className="mt-4 flex w-full items-center gap-3 rounded-[18px] border border-line p-3.5 text-left hover:bg-fill">
          <Icon n="cal" s={18} /><span className="flex-1"><b className="block text-[14.5px]">Vaxtı dəyiş</b><span className="text-[12.5px] font-medium text-muted">Başqa boş vaxt seçin</span></span><Icon n="chev" s={16} className="text-ink3" />
        </button>
        {b.businessPhone && <a href={`tel:${b.businessPhone}`} className="mt-2 flex items-center gap-3 rounded-[18px] border border-line p-3.5 hover:bg-fill"><Icon n="phone" s={18} /><span className="flex-1"><b className="block text-[14.5px]">Salona zəng et</b><span className="text-[12.5px] font-medium text-muted">{b.businessPhone}</span></span><Icon n="chev" s={16} className="text-ink3" /></a>}
      </Sheet>

      <Sheet open={panel === "resched"} onClose={close} title="Vaxtı dəyiş">
        <p className="text-[14px] font-medium text-muted">{title}{b.staffName ? ` · ${b.staffName}` : ""}. Yalnız boş vaxtlar görünür.</p>
        <div className="mt-4 flex flex-wrap gap-2">
          {days.map((x) => { const dt = new Date(`${x}T12:00:00`); const df = dayDiff(`${x}T12:00:00`); return (
            <button key={x} type="button" className={chip(x === day)} onClick={() => { setDay(x); setTime(null); if (!slots[x]) void loadSlots(x, b); }}>{df === 0 ? "Bu gün" : df === 1 ? "Sabah" : `${dt.getDate()} ${SHORT_MONTHS[dt.getMonth()]}, ${WD[dt.getDay()]}`}</button>
          ); })}
        </div>
        <div className="mt-4 flex flex-wrap gap-2">
          {slots[day] === undefined ? <span className="text-[13px] text-muted">…</span> : slots[day].length ? slots[day].map((t) => <button key={t} type="button" className={chip(t === time)} onClick={() => setTime(t)}>{t}</button>) : <span className="text-[13.5px] font-semibold text-muted">Bu gün boş vaxt yoxdur.</span>}
        </div>
        <button type="button" disabled={!time || busy} onClick={doResched} className={`${btnPrimary} mt-5 w-full ${time && !busy ? "" : "opacity-55"}`}>{busy ? "…" : time ? `Təsdiqlə · ${time}` : "Vaxt seçin"}</button>
        {err}
        {can && <button type="button" onClick={() => open("cancel")} className="mt-3 w-full py-2 text-center text-[13.5px] font-bold text-[#b91c1c]">Rezervi ləğv et</button>}
      </Sheet>

      <Sheet open={panel === "cancel"} onClose={close} title="Rezervi ləğv edin">
        <p className="text-[14px] font-medium text-muted">{title}{multi ? ` · ${b.visitItems?.length} xidmətin hamısı ləğv ediləcək` : ""}</p>
        {windowText && <p className="mt-2 text-[13.5px] font-bold text-ink">{windowText}</p>}
        <p className="mt-4 text-[13px] font-bold text-muted">Səbəb</p>
        <div className="mt-2 flex flex-wrap gap-2">{REASONS.map((r) => <button key={r} type="button" className={chip(reason === r)} onClick={() => setReason(r)}>{r}</button>)}</div>
        <button type="button" disabled={busy} onClick={doCancel} className={`${btnBase2} mt-5 w-full ${busy ? "opacity-70" : ""}`}>{busy ? "…" : "Bəli, ləğv et"}</button>
        {err}
        <button type="button" onClick={close} className={`${btnOutline} mt-3 w-full`}>Geri</button>
      </Sheet>
    </div>
  );
}

const btnBase2 = "inline-flex h-11 items-center justify-center rounded-full bg-[#e83e63] px-5 text-[14px] font-bold text-white transition hover:brightness-95";

/** The spec frame draws its own header, footer and tab bar: hide the site's own so they do not double up. */
function HideChrome() {
  return <style>{"[data-chrome],.ftw{display:none!important}"}</style>;
}

"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";

import { type CustomerBooking as B } from "@/lib/api";
import { downloadBookingIcs } from "@/lib/api-booking";
import { canCancel, isClosedStatus, statusLabel } from "@/lib/booking-status";
import { fmtPrice } from "@/lib/booking-pricing";
import { brandFallback } from "@/lib/brandFallback";
import { dayDiff, loadComboNames, loadVisits, pastOf, upcomingOf, visitTitle } from "@/lib/bookings-view";
import { realCover } from "@/lib/format";
import { rebookHref } from "@/lib/rebook";
import { useSession } from "@/lib/session";
import { Icon } from "./Icon";

const MONTHS = ["yanvar", "fevral", "mart", "aprel", "may", "iyun", "iyul", "avqust", "sentyabr", "oktyabr", "noyabr", "dekabr"];
const WEEKDAYS = ["Bazar", "Bazar ertəsi", "Çərşənbə axşamı", "Çərşənbə", "Cümə axşamı", "Cümə", "Şənbə"];
const hm = (s: string) => s.slice(11, 16);
const dayShort = (s: string) => { const d = new Date(s); return `${d.getDate()} ${MONTHS[d.getMonth()]}`; };
const dayLong = (s: string) => `${WEEKDAYS[new Date(s).getDay()]}, ${dayShort(s)}`;
const cover = (b: B) => realCover(b.coverImageUrl) ?? brandFallback(b.companyName, true);
const money = (b: B) => { const v = b.priceAfterDiscount ?? b.price; return v != null ? fmtPrice(v, b.currency) : ""; };
const timeRange = (b: B) => (b.endAt && b.endAt !== b.startAt ? `${hm(b.startAt)}–${hm(b.endAt)}` : hm(b.startAt));
const mapsHref = (b: B) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(b.addressFull ?? b.companyName)}`;

/** Status pill, calm tones: a request still waiting for the salon must not look confirmed. */
function StatusPill({ b }: { b: B }) {
  const s = b.status.toUpperCase();
  const label = statusLabel(b.status);
  if (!label || s === "CONFIRMED") return s === "CONFIRMED" ? <span className="inline-flex h-6 items-center rounded-full bg-oksoft px-2.5 text-[11.5px] font-bold text-ok">{label}</span> : null;
  const tone = s === "PENDING" ? "bg-[#fef3c7] text-[#b45309]" : /CANCEL|DECLIN|REJECT/.test(s) ? "bg-[#fee2e2] text-[#b91c1c]" : "bg-fill2 text-muted";
  return <span className={`inline-flex h-6 items-center rounded-full px-2.5 text-[11.5px] font-bold ${tone}`}>{label}</span>;
}

const btnBase = "inline-flex h-11 items-center justify-center gap-1.5 rounded-full px-5 text-[14px] font-bold transition";
const btnPrimary = `${btnBase} bg-violet text-white shadow-cta hover:brightness-95`;
const btnOutline = `${btnBase} border border-line bg-surface text-ink hover:bg-fill`;

function Hero({ b, title, token }: { b: B; title: string; token: string }) {
  const d = dayDiff(b.startAt);
  const when = d === 0 ? "Bu gün" : d === 1 ? "Sabah" : `${d} gün sonra`;
  const late = d === 0 && canCancel(b);
  const staff = b.staffName;
  return (
    <section className="overflow-hidden rounded-[28px] border border-line bg-surface shadow-card" aria-label="Növbəti ziyarət">
      <Link href={`/bookings/${b.id}`} className="block bg-[color-mix(in_srgb,var(--vsoft)_70%,var(--surface))] p-5 pb-4 transition hover:brightness-[.98] md:p-6 md:pb-5">
        <div className="flex items-center justify-between gap-3">
          <span className="inline-flex h-7 items-center rounded-full bg-violet px-3 text-[12px] font-extrabold uppercase tracking-wide text-white">{when}</span>
          <StatusPill b={b} />
        </div>
        <div className="mt-4 flex items-start gap-4">
          <div className="min-w-0 flex-1">
            <p className="text-[28px] font-extrabold leading-none tracking-tight text-ink md:text-[34px]">{hm(b.startAt)}</p>
            <p className="mt-1.5 text-[14px] font-semibold text-vtext">{dayLong(b.startAt)}</p>
            <p className="mt-2.5 truncate text-[17px] font-extrabold text-ink">{b.companyName}</p>
          </div>
          <img src={cover(b)} alt="" className="h-[72px] w-[72px] shrink-0 rounded-[20px] object-cover md:h-[88px] md:w-[88px]" />
        </div>
      </Link>
      <div className="space-y-1.5 px-5 pb-5 pt-4 md:px-6 md:pb-6">
        <p className="text-[15px] font-bold leading-snug text-ink">{title}</p>
        <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[13.5px] font-semibold text-muted">
          {staff && <span className="inline-flex items-center gap-1"><Icon n="user" s={14} />{staff}</span>}
          <span className="inline-flex items-center gap-1"><Icon n="clock" s={14} />{timeRange(b)}</span>
          {money(b) && <span className="font-extrabold text-ink">{money(b)}</span>}
        </p>
        <div className="flex flex-wrap gap-2 pt-2">
          <button type="button" className={btnPrimary} onClick={() => window.open(mapsHref(b), "_blank", "noopener")}><Icon n="route" s={16} />Marşrut</button>
          <button type="button" className={btnOutline} onClick={() => void downloadBookingIcs(token, b.id)}><Icon n="cal" s={16} />Təqvim</button>
          {late && <Link href={`/bookings/${b.id}?late=1`} className={btnOutline}><Icon n="timer" s={16} />Gecikirəm</Link>}
        </div>
      </div>
    </section>
  );
}

function VisitCard({ b, title, past }: { b: B; title: string; past: boolean }) {
  const done = b.status.toUpperCase() === "COMPLETED";
  const closed = isClosedStatus(b.status);
  const canReview = done && b.reviewRating == null && !b.reviewed;
  const showActions = past && !closed && done;
  return (
    <article className={`overflow-hidden rounded-[22px] border border-line bg-surface shadow-card ${closed ? "opacity-90" : ""}`}>
      <Link href={`/bookings/${b.id}`} className="flex items-stretch gap-4 p-3 transition hover:bg-fill md:p-4">
        <img src={cover(b)} alt="" loading="lazy" className={`h-[96px] w-[96px] shrink-0 rounded-[16px] object-cover md:h-[112px] md:w-[112px] ${closed ? "grayscale-[.4]" : ""}`} />
        <div className="flex min-w-0 flex-1 flex-col py-0.5">
          <div className="flex items-start justify-between gap-2">
            <p className="line-clamp-2 text-[15.5px] font-extrabold leading-snug text-ink">{title}</p>
            <Icon n="chev" s={16} className="mt-1 shrink-0 text-ink3" />
          </div>
          <p className="mt-0.5 truncate text-[13.5px] font-semibold text-muted">{b.companyName}</p>
          <p className="mt-1.5 text-[13.5px] font-semibold text-ink">{dayShort(b.startAt)} · {hm(b.startAt)}</p>
          <div className="mt-auto flex items-center justify-between gap-2 pt-2">
            <StatusPill b={b} />
            {money(b) && <span className="text-[15px] font-extrabold text-ink">{money(b)}</span>}
          </div>
        </div>
      </Link>
      {showActions && (
        <div className="flex flex-wrap gap-2 border-t border-line px-3 py-3 md:px-4">
          <Link href={rebookHref(b)} className={`${btnPrimary} h-10 flex-1 sm:flex-none`}>Yenidən rezerv et</Link>
          {canReview && <Link href={`/bookings/${b.id}`} className={`${btnOutline} h-10 flex-1 sm:flex-none`}><Icon n="star" s={15} />Rəy yaz</Link>}
        </div>
      )}
    </article>
  );
}

function Empty({ title, body, cta }: { title: string; body: string; cta: boolean }) {
  return (
    <div className="mt-6 flex flex-col items-center rounded-[28px] border border-line bg-surface px-6 py-12 text-center shadow-card md:py-16">
      <span className="flex h-14 w-14 items-center justify-center rounded-full bg-vsoft text-vtext"><Icon n="cal" s={26} /></span>
      <h2 className="mt-5 text-[20px] font-extrabold tracking-tight text-ink">{title}</h2>
      <p className="mt-1.5 max-w-[320px] text-[14.5px] font-medium leading-relaxed text-muted">{body}</p>
      {cta && <Link href="/search" className={`${btnPrimary} mt-6 h-12 px-7 text-[15px]`}>Salon axtar</Link>}
    </div>
  );
}

const Skeleton = () => (
  <div className="mt-6 space-y-3" aria-busy="true">
    <div className="h-[260px] animate-pulse rounded-[28px] bg-fill" />
    {[0, 1].map((i) => <div key={i} className="h-[120px] animate-pulse rounded-[22px] bg-fill" />)}
  </div>
);

/** "Rezervlərim" in the app's blocks (mirrors apps/mobile bookings): tabs, next-visit hero, one card per visit. */
export function BookingsView() {
  const router = useRouter();
  const { token, ready } = useSession();
  const [rows, setRows] = useState<B[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [combo, setCombo] = useState<Record<string, string>>({});
  const [tab, setTab] = useState<"upcoming" | "past">("upcoming");

  useEffect(() => { if (new URLSearchParams(window.location.search).get("tab") === "past") setTab("past"); }, []);
  const load = useCallback(() => {
    if (!token) return;
    setFailed(false);
    loadVisits(token).then((r) => { setRows(r); void loadComboNames(r).then(setCombo); }).catch(() => { setRows([]); setFailed(true); });
  }, [token]);
  useEffect(() => {
    if (!ready) return;
    if (!token) { router.replace("/signin?next=%2Fbookings"); return; }
    load();
  }, [ready, token, router, load]);

  const up = useMemo(() => upcomingOf(rows ?? []), [rows]);
  const past = useMemo(() => pastOf(rows ?? []), [rows]);
  if (!ready || !token) return null;
  const next = up[0];
  const later = up.slice(1);
  const title = (b: B) => visitTitle(b, combo);
  const has = (rows?.length ?? 0) > 0;

  return (
    <div className="mx-auto w-full max-w-[760px] px-4 pb-28 pt-5 md:px-6 md:pb-24 md:pt-12">
      <h1 className="text-[30px] font-extrabold leading-tight tracking-tight text-ink md:text-[38px]">Rezervlərim</h1>
      <div role="tablist" className="mt-4 flex rounded-full bg-fill2 p-1 md:mt-6">
        {(["upcoming", "past"] as const).map((k) => (
          <button key={k} role="tab" aria-selected={tab === k} type="button" onClick={() => setTab(k)}
            className={`h-10 flex-1 rounded-full text-[14px] font-bold transition ${tab === k ? "bg-surface text-ink shadow-card" : "text-muted hover:text-ink"}`}>
            {k === "upcoming" ? (rows ? `Gələcək · ${up.length}` : "Gələcək") : "Keçmiş"}
          </button>
        ))}
      </div>

      {rows === null ? <Skeleton /> : failed ? (
        <div className="mt-6 rounded-[28px] border border-line bg-surface px-6 py-10 text-center shadow-card">
          <h2 className="text-[18px] font-extrabold text-ink">Rezervləri yükləmək alınmadı</h2>
          <p className="mt-1.5 text-[14px] text-muted">İnterneti yoxlayıb yenidən cəhd edin.</p>
          <button type="button" onClick={load} className={`${btnPrimary} mt-5`}>Yenidən yoxla</button>
        </div>
      ) : !has ? (
        <Empty title="Hələ rezerviniz yoxdur" body="İlk rezervinizi edin, burada hər şey bir yerdə olacaq." cta />
      ) : tab === "upcoming" ? (
        next ? (
          <div className="mt-6 space-y-6 md:mt-8">
            <Hero b={next} title={title(next)} token={token} />
            {later.length > 0 && (
              <div>
                <h2 className="mb-3 text-[17px] font-extrabold tracking-tight text-ink">Sonra</h2>
                <ul className="space-y-3">{later.map((b) => <li key={b.id}><VisitCard b={b} title={title(b)} past={false} /></li>)}</ul>
              </div>
            )}
          </div>
        ) : <Empty title="Gələcək rezerv yoxdur" body="Növbəti ziyarətinizi indi planlayın." cta />
      ) : past.length === 0 ? (
        <Empty title="Keçmiş rezerv yoxdur" body="Tamamlanan və ləğv edilən rezervlər burada görünəcək." cta={false} />
      ) : (
        <ul className="mt-6 space-y-3 md:mt-8">{past.map((b) => <li key={b.id}><VisitCard b={b} title={title(b)} past /></li>)}</ul>
      )}
    </div>
  );
}

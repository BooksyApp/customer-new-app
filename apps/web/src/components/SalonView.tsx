"use client";

import { brandFallback, initialsFallback } from "@/lib/brandFallback";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useMemo, useState } from "react";

import { api, assetUrl, type BusinessHoursItem, type PublicSalonProfile, type PublicService, type StaffWorkPhoto } from "@/lib/api";
import { openStatus } from "@/lib/api-discovery";
import { formatWith } from "@/lib/dates";
import { money, realCover } from "@/lib/format";
import { mockWeekBookings } from "@/lib/mocks";
import { Icon } from "./Icon";
import { Sheet } from "./Sheet";
import { Tabs } from "./Tabs";

type Tab = "services" | "team" | "works" | "reviews" | "about";
const todayIso = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
const dur = (m?: number | null) => (m ? (m >= 60 ? `${Math.floor(m / 60)} s${m % 60 ? ` ${m % 60} dəq` : ""}` : `${m} dəq`) : "");

export function SalonView({ profile: p, portfolio, hours }: { profile: PublicSalonProfile; portfolio: StaffWorkPhoto[]; hours: BusinessHoursItem[] }) {
  const t = useTranslations("n.salon");
  const tc = useTranslations("n.common");
  const locale = useLocale();
  const [tab, setTab] = useState<Tab>("services");
  const [svc, setSvc] = useState<PublicService | null>(p.services[0] ?? null);
  const [cat, setCat] = useState<string>("");
  const [slots, setSlots] = useState<string[] | null>(null);
  const [gallery, setGallery] = useState(false);

  const photos = useMemo(() => {
    const own = [...p.photos, ...portfolio.map((w) => w.url)].map((u) => realCover(assetUrl(u))).filter((u): u is string => !!u);
    const cover = realCover(p.coverImageUrl);
    const all = [...(cover ? [cover] : []), ...own.filter((u) => u !== cover)];
    return all;
  }, [p, portfolio]);
  const status = openStatus(hours, new Date(), p.timezone);
  const cats = useMemo(() => Array.from(new Set(p.services.map((s) => s.category).filter((c): c is string => !!c))), [p.services]);
  const list = p.services.filter((s) => !cat || s.category === cat);
  const week = mockWeekBookings(p.id);

  useEffect(() => {
    setSlots(null);
    if (!svc || !p.onlineBookingEnabled) return;
    let live = true;
    api.slots(null, p.id, svc.id, todayIso()).then((r) => live && setSlots(r)).catch(() => live && setSlots([]));
    return () => { live = false; };
  }, [svc, p.id, p.onlineBookingEnabled]);

  const bookHref = `/booking/${p.id}${svc ? `?service=${svc.id}` : ""}`;
  const goTab = (v: Tab) => { setTab(v); document.getElementById(`s-${v}`)?.scrollIntoView({ behavior: "smooth", block: "start" }); };
  const avg = p.reviews.length ? p.reviews.reduce((a, r) => a + (r.rating ?? 0), 0) / p.reviews.length : null;

  const card = (
    <div className="rounded-card bg-surface p-5 shadow-card">
      <p className="text-[12px] font-extrabold uppercase tracking-wider text-muted">{t("yourBooking")}</p>
      {svc ? (
        <>
          <div className="mt-2 flex items-start justify-between gap-3">
            <div className="min-w-0"><p className="font-extrabold leading-tight">{svc.name}</p><p className="text-[13px] text-muted">{dur(svc.durationMinutes)}</p></div>
            <p className="shrink-0 font-extrabold">{money(svc.price ?? null, locale)}</p>
          </div>
          {p.onlineBookingEnabled && (
            <div className="mt-4">
              <p className="text-[13px] font-bold">{t("todayFree")}</p>
              <div className="mt-2 flex flex-wrap gap-2">
                {slots === null ? <span className="h-10 w-48 animate-pulse rounded-full bg-fill" /> : slots.length === 0 ? <span className="text-[13px] text-muted">{t("noToday")}</span> :
                  slots.slice(0, 3).map((s) => <Link key={s} href={`${bookHref}&time=${s}&date=${todayIso()}`} className="inline-flex h-10 items-center rounded-full bg-vsoft px-4 text-[14px] font-bold text-vtext hover:brightness-95">{s}</Link>)}
                {slots && slots.length > 3 && <Link href={bookHref} className="inline-flex h-10 items-center rounded-full px-3 text-[14px] font-bold text-muted">+{slots.length - 3}</Link>}
              </div>
            </div>
          )}
        </>
      ) : <p className="mt-2 text-[14px] text-muted">{t("pickService")}</p>}
      {p.onlineBookingEnabled ? (
        <Link href={bookHref} className="mt-5 inline-flex h-[52px] w-full items-center justify-center rounded-full bg-violet text-[16px] font-bold text-white shadow-cta">{tc("book")}</Link>
      ) : p.phone ? <a href={`tel:${p.phone}`} className="mt-5 inline-flex h-[52px] w-full items-center justify-center gap-2 rounded-full bg-violet text-[16px] font-bold text-white"><Icon n="phone" s={18} />{t("call")}</a> : null}
      <p className="mt-3 text-center text-[12.5px] text-muted">{t("payAtSalon")}</p>
      <Link href={`/gift?salon=${p.id}`} className="mt-4 flex items-center justify-center gap-2 border-t border-line pt-4 text-[14px] font-bold text-vtext"><Icon n="gift" s={18} />{t("giftCard")}</Link>
    </div>
  );

  return (
    <div className="pb-24 lg:pb-0">
      <div className="wrap pt-4 md:pt-6">
        <nav aria-label="breadcrumb" className="mb-3 hidden text-[13px] text-muted md:block"><Link href="/" className="hover:text-ink">{t("crumbHome")}</Link> / {p.category && <><Link href={`/search?category=${encodeURIComponent(p.category)}`} className="hover:text-ink">{p.category}</Link> / </>}<span className="text-ink">{p.name}</span></nav>
        <div className="-mx-4 grid gap-2 md:mx-0 md:grid-cols-4 md:grid-rows-2 md:overflow-hidden md:rounded-card">
          <div className="relative aspect-[4/3] overflow-hidden bg-fill md:col-span-2 md:row-span-2 md:aspect-auto md:h-[420px]">
            {photos[0] ? <img src={photos[0]} alt={p.name} className="h-full w-full object-cover" fetchPriority="high" /> : <img src={brandFallback(p.name, false, p.category)} alt={p.name} className="h-full w-full object-cover" />}
            {photos.length > 1 && <button type="button" onClick={() => setGallery(true)} className="absolute bottom-3 right-3 rounded-full bg-surface px-4 py-2 text-[13px] font-bold shadow-card md:hidden">{t("allPhotos", { n: photos.length })}</button>}
          </div>
          {[1, 2, 3, 4].map((i) => (
            <button key={i} type="button" onClick={() => setGallery(true)} aria-label={t("allPhotos", { n: photos.length })} className="relative hidden overflow-hidden bg-fill md:block">
              {photos[i] ? <img src={photos[i]} alt="" loading="lazy" className="h-full w-full object-cover transition duration-500 hover:scale-105" /> : <img src={brandFallback(p.name, true)} alt="" loading="lazy" className="h-full w-full object-cover" />}
              {i === 4 && photos.length > 5 && <span className="absolute inset-0 flex items-center justify-center bg-black/45 text-[15px] font-extrabold text-white">{t("allPhotos", { n: photos.length })}</span>}
            </button>
          ))}
        </div>
      </div>

      <div className="wrap mt-5 grid gap-8 lg:grid-cols-[1fr_380px]">
        <div className="min-w-0">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <h1 className="h1 flex flex-wrap items-center gap-2 !text-[26px] md:!text-[36px]">{p.name}{p.verified && <Icon n="verified" s={24} className="text-vtext" />}</h1>
              <p className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[14px]">
                {avg !== null && <span className="flex items-center gap-1 font-bold"><Icon n="star" s={15} fill className="text-star" />{avg.toFixed(1)}<span className="font-medium text-muted">· {p.reviews.length} {t("reviews")}</span></span>}
                {status && <span className={`font-bold ${status.open ? "text-ok" : "text-muted"}`}>{status.open ? t("openUntil", { time: status.time }) : status.kind === "closed" ? t("closed") : t("opensAt", { time: status.time })}</span>}
                {(p.city || p.businessAddress) && <span className="flex items-center gap-1 text-muted"><Icon n="pin" s={14} />{p.city ?? p.businessAddress}</span>}
              </p>
              {week !== null && <p className="mt-2 inline-flex rounded-full bg-gsoft px-3 py-1 text-[12.5px] font-bold text-gink">{t("weekBooked", { n: week })}</p>}
            </div>
          </div>

          <div className="sticky top-14 z-30 -mx-4 mt-5 bg-canvas/95 px-4 backdrop-blur md:top-[68px] md:mx-0 md:px-0">
            <Tabs value={tab} onChange={goTab} tabs={[{ id: "services", label: t("tabs.services") }, { id: "team", label: t("tabs.team") }, { id: "works", label: t("tabs.works") }, { id: "reviews", label: t("tabs.reviews") }, { id: "about", label: t("tabs.about") }]} />
          </div>

          <section id="s-services" className="scroll-mt-32 pt-6">
            <h2 className="h2 mb-3">{t("tabs.services")}</h2>
            {cats.length > 1 && <div className="no-bar mb-4 flex gap-2 overflow-x-auto"><button onClick={() => setCat("")} className={`h-9 shrink-0 rounded-full px-4 text-[13px] font-bold ${!cat ? "bg-ink text-canvas" : "bg-surface shadow-[inset_0_0_0_1px_var(--line)]"}`}>{t("all")}</button>{cats.map((c) => <button key={c} onClick={() => setCat(c)} className={`h-9 shrink-0 rounded-full px-4 text-[13px] font-bold ${cat === c ? "bg-ink text-canvas" : "bg-surface shadow-[inset_0_0_0_1px_var(--line)]"}`}>{c}</button>)}</div>}
            <ul className="space-y-2.5">
              {list.map((s) => (
                <li key={s.id}>
                  <button type="button" onClick={() => setSvc(s)} aria-pressed={svc?.id === s.id} className={`flex w-full items-center justify-between gap-4 rounded-2xl bg-surface p-4 text-left shadow-card transition ${svc?.id === s.id ? "ring-2 ring-violet" : "hover:bg-fill"}`}>
                    <span className="min-w-0"><span className="block font-extrabold leading-tight">{s.name}</span><span className="mt-0.5 block text-[13px] text-muted">{dur(s.durationMinutes)}{s.description ? ` · ${s.description}` : ""}</span></span>
                    <span className="shrink-0 text-right">{s.originalPrice ? <span className="block text-[12px] text-muted line-through">{money(s.originalPrice, locale)}</span> : null}<span className="font-extrabold">{money(s.price ?? null, locale)}</span></span>
                  </button>
                </li>
              ))}
              {list.length === 0 && <li className="text-muted">{tc("empty")}</li>}
            </ul>
          </section>

          {p.staff.length > 0 && (
            <section id="s-team" className="scroll-mt-32 pt-10">
              <h2 className="h2 mb-3">{t("tabs.team")}</h2>
              <div className="no-bar -mx-4 flex gap-3 overflow-x-auto px-4 md:mx-0 md:px-0">
                {p.staff.map((m) => (
                  <div key={m.id} className="w-[120px] shrink-0 text-center">
                    <div className="mx-auto h-24 w-24 overflow-hidden rounded-full bg-vsoft shadow-card">{m.avatarUrl ? <img src={assetUrl(m.avatarUrl) ?? ""} alt="" loading="lazy" className="h-full w-full object-cover" /> : <img src={initialsFallback(m.name)} alt="" loading="lazy" className="h-full w-full object-cover" />}</div>
                    <p className="mt-2 truncate text-[14px] font-extrabold">{m.name}</p>
                    <p className="truncate text-[12px] text-muted">{m.role}</p>
                    {m.nextFree && <p className="mt-0.5 text-[11.5px] font-bold text-ok">{formatWith(m.nextFree, locale, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}</p>}
                  </div>
                ))}
              </div>
            </section>
          )}

          {photos.length > 1 && (
            <section id="s-works" className="scroll-mt-32 pt-10">
              <h2 className="h2 mb-3">{t("tabs.works")}</h2>
              <div className="grid grid-cols-2 gap-2 md:grid-cols-3">
                {photos.slice(0, 6).map((u, i) => <button key={u + i} type="button" onClick={() => setGallery(true)} className="aspect-square overflow-hidden rounded-2xl bg-fill"><img src={u} alt="" loading="lazy" className="h-full w-full object-cover transition duration-500 hover:scale-105" /></button>)}
              </div>
            </section>
          )}

          <section id="s-reviews" className="scroll-mt-32 pt-10">
            <h2 className="h2 mb-3 flex items-center gap-2">{t("tabs.reviews")}{avg !== null && <span className="flex items-center gap-1 text-[18px]"><Icon n="star" s={18} fill className="text-star" />{avg.toFixed(1)} · {p.reviews.length}</span>}</h2>
            {p.reviews.length === 0 ? <p className="text-muted">{t("noReviews")}</p> : (
              <ul className="grid gap-3 md:grid-cols-2">
                {p.reviews.slice(0, 6).map((r) => (
                  <li key={r.id} className="rounded-card bg-surface p-5 shadow-card">
                    <div className="flex items-center justify-between"><span className="font-extrabold">{r.authorName ?? t("guest")}</span><span className="flex items-center gap-1 text-[14px] font-bold"><Icon n="star" s={14} fill className="text-star" />{r.rating}</span></div>
                    {r.comment && <p className="mt-2 text-[14.5px] leading-relaxed">{r.comment}</p>}
                    {r.reply && <p className="mt-3 rounded-xl bg-fill p-3 text-[13px] text-muted"><b className="text-ink">{p.name}:</b> {r.reply}</p>}
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section id="s-about" className="scroll-mt-32 pt-10">
            <h2 className="h2 mb-3">{t("tabs.about")}</h2>
            {p.about && <p className="max-w-2xl whitespace-pre-line text-[15px] leading-relaxed">{p.about}</p>}
            {hours.length > 0 && (
              <dl className="mt-5 max-w-sm space-y-1.5 text-[14px]">
                {hours.map((h) => <div key={h.dayOfWeek} className="flex justify-between"><dt className="font-bold">{formatWith(new Date(2024, 0, ["MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY", "SATURDAY", "SUNDAY"].indexOf(h.dayOfWeek.toUpperCase()) + 1), locale, { weekday: "long" })}</dt><dd className="text-muted">{h.isOpen ? `${h.openTime?.slice(0, 5)}–${h.closeTime?.slice(0, 5)}` : t("closed")}</dd></div>)}
              </dl>
            )}
            {p.businessAddress && <p className="mt-5 flex items-start gap-2 text-[14px]"><Icon n="pin" s={18} className="mt-0.5 shrink-0 text-vtext" />{p.businessAddress}</p>}
          </section>
        </div>
        <aside className="hidden lg:block"><div className="sticky top-24">{card}</div></aside>
      </div>

      <div className="fixed inset-x-0 bottom-16 z-30 border-t border-line bg-surface p-3 shadow-photo lg:hidden">
        <div className="mx-auto flex max-w-lg items-center gap-3">
          <div className="min-w-0 flex-1">{svc ? <><p className="truncate text-[14px] font-extrabold">{svc.name}</p><p className="text-[13px] text-muted">{money(svc.price ?? null, locale)}</p></> : <p className="text-[14px] font-bold">{t("pickService")}</p>}</div>
          {p.onlineBookingEnabled && <Link href={bookHref} className="inline-flex h-12 shrink-0 items-center rounded-full bg-violet px-7 text-[15px] font-bold text-white shadow-cta">{tc("book")}</Link>}
        </div>
      </div>

      <Sheet open={gallery} onClose={() => setGallery(false)} title={p.name}>
        <div className="grid grid-cols-2 gap-2">{photos.map((u, i) => <img key={u + i} src={u} alt="" loading="lazy" className="aspect-square w-full rounded-xl object-cover" />)}</div>
      </Sheet>
    </div>
  );
}

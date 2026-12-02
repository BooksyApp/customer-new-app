"use client";

import { useEffect, useRef, useState } from "react";

import { api, type CustomerBooking as B } from "@/lib/api";
import { statusLabel } from "@/lib/booking-status";
import { fmtPrice } from "@/lib/booking-pricing";
import { brandFallback } from "@/lib/brandFallback";
import { realCover } from "@/lib/format";
import { mountMap } from "@/lib/spec/livemap";

/** Shared pieces of the bookings list and the booking detail: formatting, status pill, button styles, the salon map. */
const MONTHS = ["yanvar", "fevral", "mart", "aprel", "may", "iyun", "iyul", "avqust", "sentyabr", "oktyabr", "noyabr", "dekabr"];
const WEEKDAYS = ["Bazar", "Bazar ertəsi", "Çərşənbə axşamı", "Çərşənbə", "Cümə axşamı", "Cümə", "Şənbə"];
export const hm = (s: string) => s.slice(11, 16);
export const dayShort = (s: string) => { const d = new Date(s); return `${d.getDate()} ${MONTHS[d.getMonth()]}`; };
export const dayLong = (s: string) => `${WEEKDAYS[new Date(s).getDay()]}, ${dayShort(s)}`;
export const cover = (b: B) => realCover(b.coverImageUrl) ?? brandFallback(b.companyName, true);
export const money = (b: B, locale = "az") => { const v = b.priceAfterDiscount ?? b.price; return v != null ? fmtPrice(v, b.currency, b.priceType, b.priceMax, false, locale) : ""; };
export const timeRange = (b: B) => (b.endAt && b.endAt !== b.startAt ? `${hm(b.startAt)}–${hm(b.endAt)}` : hm(b.startAt));

export type Geo = { lat: number; lng: number } | null;
/** Turn-by-turn directions to the salon's position, else a search for its address. */
export const directionsHref = (b: B, geo: Geo) =>
  geo ? `https://www.google.com/maps/dir/?api=1&destination=${geo.lat},${geo.lng}` : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(b.addressFull ?? b.companyName)}`;

/** The salon's position: from the booking row, else from the salon profile. null when the salon has none. */
export function useVisitGeo(b: B | null | undefined): Geo {
  const own = b && b.latitude != null && b.longitude != null ? { lat: b.latitude, lng: b.longitude } : null;
  const [fetched, setFetched] = useState<{ id: string; geo: Geo } | null>(null);
  const cid = b?.companyId;
  useEffect(() => {
    if (!cid || own) return;
    let dead = false;
    api.salonProfile(cid).then((p) => { if (!dead) setFetched({ id: cid, geo: p.latitude != null && p.longitude != null ? { lat: p.latitude, lng: p.longitude } : null }); }).catch(() => undefined);
    return () => { dead = true; };
  }, [cid, own?.lat, own?.lng]); // eslint-disable-line react-hooks/exhaustive-deps
  return own ?? (fetched && fetched.id === cid ? fetched.geo : null);
}

/** Real map (MapLibre + OpenFreeMap, same helper as the salon page) with the salon's photo pin. */
export function VisitMap({ b, geo, className = "" }: { b: B; geo: NonNullable<Geo>; className?: string }) {
  const host = useRef<HTMLDivElement>(null);
  const photo = cover(b);
  useEffect(() => {
    const el = host.current; if (!el) return;
    let dead = false; let ctl: Awaited<ReturnType<typeof mountMap>> | null = null;
    mountMap(el, { points: [{ id: "salon", lat: geo.lat, lng: geo.lng, label: b.companyName, cover: photo }], photoPin: true, scrollHint: true, dark: document.body.classList.contains("dk") })
      .then((c) => { if (dead) c.destroy(); else ctl = c; }).catch(() => undefined);
    return () => { dead = true; ctl?.destroy(); };
  }, [geo.lat, geo.lng, photo, b.companyName]);
  return <div ref={host} role="img" aria-label={b.companyName} className={`relative overflow-hidden bg-fill ${className}`} />;
}

/** Status pill, calm tones: a request still waiting for the salon must not look confirmed. */
export function StatusPill({ b }: { b: B }) {
  const s = b.status.toUpperCase();
  const label = statusLabel(b.status);
  if (!label) return null;
  const tone = s === "CONFIRMED" ? "bg-oksoft text-ok" : s === "PENDING" ? "bg-[#fef3c7] text-[#b45309]" : /CANCEL|DECLIN|REJECT/.test(s) ? "bg-[#fee2e2] text-[#b91c1c]" : "bg-fill2 text-muted";
  return <span className={`inline-flex h-6 items-center rounded-full px-2.5 text-[11.5px] font-bold ${tone}`}>{label}</span>;
}

export const btnBase = "inline-flex h-11 items-center justify-center gap-1.5 rounded-full px-5 text-[14px] font-bold transition";
export const btnPrimary = `${btnBase} bg-violet text-white shadow-cta hover:brightness-95`;
export const btnOutline = `${btnBase} border border-line bg-surface text-ink hover:bg-fill`;

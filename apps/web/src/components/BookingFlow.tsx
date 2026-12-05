"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useLocale } from "next-intl";
import { useCallback, useEffect, useMemo, useState } from "react";

import { accountApi } from "@/lib/api-account";
import { api, ApiError, assetUrl, type BasketSlotItem, type PublicSalonProfile, type PublicService, type SalonAddon } from "@/lib/api";
import { bookingSource } from "@/lib/bookingSource";
import { realCover } from "@/lib/format";
import { cancelWindowText, fmtPrice, fmtTotal, linePrice } from "@/lib/booking-pricing";
import { bookingErrorText } from "@/lib/booking-errors";
import { useSession } from "@/lib/session";
import { track } from "@/lib/track";
import { Block, BookNav, Cta, Ring, SectionHead, StepBar } from "./blocks";
import { Icon } from "./Icon";
import { TimeGridSkeleton } from "./Skeletons";

type Step = "service" | "addons" | "time" | "review" | "done";
const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const dur = (m?: number | null) => (m ? (m >= 60 ? `${Math.floor(m / 60)} saat${m % 60 ? ` ${m % 60} dəq` : ""}` : `${m} dəq`) : "");
const rate = (n: number) => n.toFixed(1).replace(".", ",");
// Fixed Azerbaijani names (not Intl): the server and the browser must print the same text on hydration.
const WD_SHORT = ["B.", "B.e.", "Ç.a.", "Ç.", "C.a.", "C.", "Ş."];
const WD_LONG = ["bazar", "bazar ertəsi", "çərşənbə axşamı", "çərşənbə", "cümə axşamı", "cümə", "şənbə"];
const MONTHS = ["yanvar", "fevral", "mart", "aprel", "may", "iyun", "iyul", "avqust", "sentyabr", "oktyabr", "noyabr", "dekabr"];
const dayOf = (date: string) => new Date(`${date}T00:00:00`);
const shortDay = (date: string) => { const d = dayOf(date); return `${WD_SHORT[d.getDay()]}, ${d.getDate()} ${MONTHS[d.getMonth()]}`; };
const longDay = (date: string) => { const d = dayOf(date); return `${WD_LONG[d.getDay()]}, ${d.getDate()} ${MONTHS[d.getMonth()]}`; };

/**
 * The booking flow in the app's blocks: services (basket), add-ons, master and time, the review with the summary,
 * the sign-in gate, the success and failure screens. Desktop keeps the basket in a sticky card on the right.
 * The choice lives in the URL (?service&staff&date&time), so signing in returns to the same booking.
 */
export function BookingFlow({ profile: p }: { profile: PublicSalonProfile }) {
  const router = useRouter();
  const path = usePathname();
  const sp = useSearchParams();
  const locale = useLocale();
  const { token, name, email } = useSession();
  const svcIds = (sp.get("service") ?? "").split(",").filter(Boolean), staffId = sp.get("staff") ?? "any", date = sp.get("date"), time = sp.get("time");
  /** W06 basket: one or more services, back to back. */
  const svcs = svcIds.map((i) => p.services.find((s) => String(s.id) === i)).filter((s): s is PublicService => !!s);
  const svc = svcs[0] ?? null;
  const [catSel, setCatSel] = useState<string | null>(null);
  const cats = Array.from(new Set(p.services.map((s) => s.category).filter((c): c is string => !!c)));
  const activeCat = cats.length ? (catSel ?? svc?.category ?? cats[0]) : null;
  const multi = svcs.length > 1;
  /** Several services: the master per service lives in `st=serviceId:staffId,...` ("any" = missing). */
  const stMap = Object.fromEntries((sp.get("st") ?? "").split(",").filter(Boolean).map((x) => { const k = x.indexOf(":"); return [x.slice(0, k), x.slice(k + 1)]; })) as Record<string, string>;
  const staffOf = (sid: string | number) => (multi ? stMap[String(sid)] ?? "any" : staffId);
  const itemsFor = () => svcs.map((s) => { const v = s.combo ? "any" : staffOf(s.id); return { serviceId: s.id, staffId: v === "any" ? null : v }; });
  const stKey = multi ? svcs.map((s) => `${s.id}:${staffOf(s.id)}`).join(",") : "";
  const [picks, setPicks] = useState<string[]>(svcIds);
  /** W07 add-ons of the salon (single service only: the cart API has no add-ons). `ad` in the URL = the step is done ("-" = none). */
  const [addons, setAddons] = useState<SalonAddon[] | null>(null);
  const adIds = (sp.get("ad") ?? "").split(",").filter((x) => x && x !== "-");
  const [adPick, setAdPick] = useState<string[]>(adIds);
  const [basket, setBasket] = useState<Record<string, BasketSlotItem[]>>({});
  /** Slots the server had to run in another order than ticked (by start time). */
  const [reorder, setReorder] = useState<Record<string, boolean>>({});
  /** The chosen services in the order the slot runs them (the server may reorder a chain). */
  const slotOrder = (list: PublicService[]) => {
    const its = basket[time ?? ""] ?? [];
    const at = (s: PublicService) => { const k = its.findIndex((i) => (s.combo ? String(i.packageId) === String(s.id) : String(i.serviceId) === String(s.id))); return k < 0 ? Number.MAX_SAFE_INTEGER : k; };
    return [...list].sort((a, b) => at(a) - at(b));
  };
  useEffect(() => { api.salonAddons(p.id).then(setAddons).catch(() => setAddons([])); }, [p.id]);
  const chosenAdd = (addons ?? []).filter((a) => adIds.includes(String(a.id)));
  // A combo is one basket item: it goes through the basket (no add-ons, no master picker).
  const addonStep = !!svc && !multi && !svc.combo && !!addons?.length && !sp.has("ad");
  const [pickTime, setPickTime] = useState<string | null>(time);
  const [slots, setSlots] = useState<string[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [done, setDone] = useState<string | null>(null);
  /** The salon still has to confirm: the success screen says the request was sent. */
  const [pending, setPending] = useState(false);
  const [gate, setGate] = useState(false);
  /** W20: the request itself did not get through (network / server), as opposed to a refusal with a message. */
  const [failed, setFailed] = useState(false);
  const [note, setNote] = useState("");
  const [mail, setMail] = useState("");
  /** Answers to the salon's questions, per service: serviceId -> question text -> answer. */
  const [answers, setAnswers] = useState<Record<string, Record<string, string>>>({});
  /** Required questions left empty on the last confirm: `${serviceId}|${question}`. */
  const [missing, setMissing] = useState<Record<string, boolean>>({});
  const answerList = (s: PublicService) => (s.questions ?? []).map((q) => ({ question: q.text, answer: (answers[s.id]?.[q.text] ?? "").trim() })).filter((a) => a.answer);
  const days = useMemo(() => Array.from({ length: 7 }, (_, i) => { const d = new Date(); d.setDate(d.getDate() + i); return d; }), []);
  /** Which strip days have free times (null = still asking). */
  const [avail, setAvail] = useState<Record<string, boolean> | null>(null);
  /** No `date` in the URL and today is full: the nearest day that is not. */
  const [autoDay, setAutoDay] = useState<string | null>(null);
  const day = date ?? autoDay ?? iso(days[0]);

  const set = useCallback((patch: Record<string, string | null>) => {
    const q = new URLSearchParams(sp.toString());
    Object.entries(patch).forEach(([k, v]) => (v === null ? q.delete(k) : q.set(k, v)));
    router.replace(`${path}?${q.toString()}`, { scroll: false });
  }, [sp, router, path]);

  const step: Step = done ? "done" : !svc ? "service" : addonStep ? "addons" : !date || !time ? "time" : "review";
  const staffList = useMemo(() => (svc && !multi && !svc.combo ? p.staff.filter((m) => !m.serviceIds || m.serviceIds.map(String).includes(String(svc.id))) : []), [p.staff, svc, multi]);
  const staff = staffList.find((m) => String(m.id) === staffId) ?? null;
  const here = `${path}?${sp.toString()}`;

  const availKey = `${svcIds.join(",")}|${staffId}|${stKey}`;
  useEffect(() => {
    if (step !== "time" || !svc) return;
    let live = true;
    setAvail(null);
    const one = !multi && !svc.combo && staffId !== "any" ? staffId : null;
    api.basketSlotsRange(p.id, { from: iso(days[0]), days: days.length, items: multi ? itemsFor() : svcs.map((s) => ({ serviceId: s.id, staffId: one })) },
      !multi && !svc.combo ? (d) => api.slots(token, p.id, svc.id, d, one ?? undefined, chosenAdd.reduce((a, x) => a + (x.duration || 0), 0) || undefined).then((r) => r.length > 0) : undefined)
      .then((r) => { if (!live) return; setAvail(r); setAutoDay(!date && r[iso(days[0])] === false ? (days.map(iso).find((d) => r[d]) ?? null) : null); })
      .catch(() => { if (live) { setAvail({}); setAutoDay(null); } });
    return () => { live = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step === "time", availKey, p.id]);
  // Waiting for the week strip only matters when the first day may be full (then it jumps to the next free day).
  // When that day's own times are already here, show them; the strip's dots fill in when the range lands.
  const resolving = step === "time" && !date && avail === null && !(slots && slots.length);
  const noWeek = !date && !!avail && Object.keys(avail).length > 0 && days.every((d) => avail[iso(d)] === false);

  useEffect(() => {
    // The review step of a basket also needs the slot's per-item masters (deep link with ?time).
    const needBasket = step === "review" && (multi || !!svc?.combo) && !basket[time ?? ""];
    if ((step !== "time" && !gate && !needBasket) || !svc) return;
    let live = true;
    setSlots(null);
    if (multi || svc.combo) {
      api.basketSlots(p.id, { date: day, items: itemsFor() }).then((r) => { if (!live) return; setBasket(Object.fromEntries(r.slots.map((x) => [x.startTime, x.items]))); setReorder(Object.fromEntries(r.slots.map((x) => [x.startTime, x.reordered]))); setSlots(r.issues.length ? [] : r.slots.map((x) => x.startTime)); }).catch(() => live && setSlots([]));
    } else {
      const extra = chosenAdd.reduce((a, x) => a + (x.duration || 0), 0);
      api.slots(token, p.id, svc.id, day, staffId !== "any" ? staffId : undefined, extra || undefined).then((r) => live && setSlots(r)).catch(() => live && setSlots([]));
    }
    return () => { live = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step, gate, svcIds.join(","), day, staffId, stKey, p.id, token, adIds.join(",")]);

  const confirm = useCallback(async () => {
    if (!token) { setGate(true); return; }
    if (!svc || !date || !time) return;
    // A required question left empty stops the booking here, with the message under that question.
    const gaps: Record<string, boolean> = {};
    svcs.forEach((s) => (s.questions ?? []).forEach((q) => { if (q.required && !(answers[s.id]?.[q.text] ?? "").trim()) gaps[`${s.id}|${q.text}`] = true; }));
    setMissing(gaps);
    if (Object.keys(gaps).length) { setErr("Məcburi suallara cavab verin."); return; }
    setBusy(true); setErr("");
    try {
      if (multi || svc.combo) {
        const its = basket[time] ?? [];
        // A combo goes as one item with no master (the server plans its steps); the others carry the master of the slot shown ("any" = auto).
        const r = await api.createCartBooking(token, { businessId: p.id, appointmentDate: date, startTime: time, items: slotOrder(svcs).map((s) => {
          if (s.combo) return { serviceId: s.id, answers: answerList(s) };
          const it = its.find((i) => String(i.serviceId) === String(s.id));
          return { serviceId: s.id, staffId: it?.staffId ?? undefined, staffAutoAssigned: !!it?.staffId && staffOf(s.id) === "any", answers: answerList(s) };
        }), notes: note.trim() || undefined, paymentPreference: "SALON", locale, source: bookingSource() });
        // PENDING = the salon still has to confirm. Read it from the answer, else from the list right after.
        const rows = r.items ?? [];
        let st = rows.some((i) => String((i as { status?: unknown }).status ?? "").toUpperCase() === "PENDING") ? "PENDING" : "";
        if (!st && rows.length === 0) {
          try { const mine = (await api.myBookings(token)).filter((x) => x.visitId === r.visitId); st = mine.some((x) => x.status.toUpperCase() === "PENDING") ? "PENDING" : ""; } catch { /* unknown: treated as confirmed */ }
        }
        setPending(st === "PENDING");
        setDone(r.visitId);
        track("booking_created");
      } else {
        const r = await api.createBooking(token, { businessId: p.id, serviceId: svc.id, staffId: staffId !== "any" ? staffId : undefined, appointmentDate: date, startTime: time, notes: note.trim() || undefined, paymentPreference: "SALON", locale, source: bookingSource(), addonIds: adIds.length ? adIds : undefined, answers: answerList(svc) });
        setPending(String((r as { status?: unknown }).status ?? "").toUpperCase() === "PENDING");
        setDone(String((r as { id?: unknown }).id ?? ""));
        track("booking_created");
      }
    } catch (e) { if (e instanceof ApiError && e.status < 500) setErr(bookingErrorText(e, "Rezerv edilmədi. Yenidən cəhd edin.")); else setFailed(true); } finally { setBusy(false); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token, svc, svcs, multi, basket, adIds, date, time, staffId, stKey, p.id, note, locale, answers]);


  // ---- view data (these values used to be painted into the frame) ----
  const cur = !p.currency || p.currency === "AZN" ? "₼" : p.currency;
  const logo = realCover(assetUrl(p.logoUrl)) ?? realCover(p.coverImageUrl);
  const addonP = (a: SalonAddon) => fmtPrice(a.price, cur, a.priceType, null, false, locale);
  const sel = (step === "service" ? picks.map((i) => p.services.find((s) => String(s.id) === i)) : slotOrder(svcs)).filter((s): s is PublicService => !!s);
  const adSel = step === "addons" ? (addons ?? []).filter((a) => adPick.includes(String(a.id))) : chosenAdd;
  const sumMin = sel.reduce((a, s) => a + (s.durationMinutes ?? 0), 0) + adSel.reduce((a, x) => a + (x.duration || 0), 0);
  // This service with the master it is booked with: the slot item's own price, else that master's price, else the list price.
  const itemOf = (sid: string) => (basket[time ?? ""] ?? []).find((i) => String(i.serviceId) === String(sid)) ?? null;
  const stepName = (sid: string, s?: PublicService) => p.services.find((x) => String(x.id) === String(sid))?.name ?? s?.steps?.find((x) => String(x.serviceId) === String(sid))?.name ?? "";
  /** The steps of one combo: the slot items that carry its packageId. */
  const stepsOf = (s: PublicService) => (basket[time ?? ""] ?? []).filter((i) => i.packageId != null && String(i.packageId) === String(s.id));
  const stepLines = (s: PublicService) => stepsOf(s).map((i) => `${stepName(i.serviceId, s)}${i.staffName ? ` · ${i.staffName}` : ""}${i.startTime ? ` · ${i.startTime}${i.endTime ? `–${i.endTime}` : ""}` : ""}`);
  // A combo is priced by its steps when the slot gives each one a price, else by its own list price.
  const priceOf = (s: PublicService) => {
    if (s.combo) { const st = stepsOf(s); return st.length && st.every((i) => i.price != null) ? st.reduce((a, i) => a + (i.price ?? 0), 0) : s.price ?? null; }
    return multi ? linePrice(p.staff, s, itemOf(s.id)?.staffId, itemOf(s.id)) : linePrice(p.staff, s, staff?.id ?? null);
  };
  // The top of a RANGE only goes with the list minimum, not with a master's own price.
  const lineOf = (s: PublicService) => { const v = priceOf(s); return { price: v, priceType: s.priceType, priceMax: v === s.price ? s.priceMax : null }; };
  const lineP = (s: PublicService) => { const l = lineOf(s); return fmtPrice(l.price, cur, l.priceType, l.priceMax, false, locale); };
  // FROM / RANGE lines make the total an estimate (`80 ₼-dan`, or a range sum when every variable line has a top).
  const total = sel.length ? fmtTotal([...sel.map(lineOf), ...adSel.map((a) => ({ price: a.price, priceType: a.priceType }))], cur, locale).text : "";
  const names = sel.map((s) => s.name).join(" + ");
  const itemStaff = Array.from(new Set((basket[time ?? ""] ?? []).map((i) => i.staffName).filter(Boolean))).join(", ");
  const when = date && time ? shortDay(date) : "";
  const staffName = multi ? itemStaff : staff?.name;
  const activeCatName = cats.length ? activeCat : null;
  const serviceCats = cats.length ? cats : ["Hamısı"];
  const groups: [string, string[]][] = slots ? [["Səhər", slots.filter((s) => s < "12:00")], ["Gündüz", slots.filter((s) => s >= "12:00" && s < "17:00")], ["Axşam", slots.filter((s) => s >= "17:00")]] : [];
  const [remind, setRemind] = useState(true);
  const salonHref = `/salon/${p.slug ?? p.id}`;
  const isGate = gate && step === "review";
  const isFail = failed && step === "review";
  const screen: "service" | "addons" | "time" | "review" | "gate" | "fail" | "done" = isFail ? "fail" : isGate ? "gate" : step;

  const setAns = (sid: string, q: string, v: string) => {
    setAnswers((a) => ({ ...a, [sid]: { ...(a[sid] ?? {}), [q]: v } }));
    setMissing((m) => (m[`${sid}|${q}`] ? { ...m, [`${sid}|${q}`]: false } : m));
  };

  /** Every tap in the flow: the same moves the frame's buttons made. */
  const act = (a: string, v = "") => {
    switch (a) {
      case "cat": setCatSel(v); break;
      case "svc": setPicks((x) => (x.includes(v) ? x.filter((i) => i !== v) : [...x, v])); break;
      case "ad": setAdPick((x) => (x.includes(v) ? x.filter((i) => i !== v) : [...x, v])); break;
      case "toTime": if (picks.length) set({ service: picks.join(","), staff: null, st: null, date: null, time: null, ad: null }); break;
      case "toTime2": set({ ad: adPick.join(",") || "-" }); break;
      case "skipAd": setAdPick([]); set({ ad: "-" }); break;
      case "staff": set({ staff: v, time: null }); setPickTime(null); break;
      case "staffSvc": { // v = "serviceId:staffId|any"
        const k = v.indexOf(":"), sid = v.slice(0, k), who = v.slice(k + 1);
        const next = { ...stMap, [sid]: who };
        const enc = svcs.filter((s) => !s.combo && next[String(s.id)] && next[String(s.id)] !== "any").map((s) => `${s.id}:${next[String(s.id)]}`).join(",");
        set({ st: enc || null, time: null }); setPickTime(null); break;
      }
      case "day": set({ date: v, time: null }); setPickTime(null); break;
      case "slot": setPickTime(v); track("slot_selected", `${p.id}|${day}|${v}`); break;
      case "toReview": if (pickTime) { set({ date: day, time: pickTime }); track("checkout_started", `${p.id}|${day}|${pickTime}`); } break;
      case "confirm": void confirm(); break;
      case "back":
        if (step === "review") set({ time: null });
        else if (step === "time") { if (!multi && addons?.length) set({ ad: null, staff: null, st: null, date: null, time: null }); else set({ service: null, ad: null, staff: null, st: null, date: null, time: null }); }
        else if (step === "addons") set({ service: null, ad: null });
        else router.push(salonHref);
        break;
      case "closegate": setGate(false); break;
      case "retry": setFailed(false); void confirm(); break;
      case "signin": case "signup":
        router.push(`/signin?next=${encodeURIComponent(here)}${a === "signup" ? "&mode=up" : ""}${mail ? `&email=${encodeURIComponent(mail)}` : ""}`);
        break;
      case "ics": if (token && done && !multi && !svc?.combo) void accountApi.downloadIcs(token, done).catch(() => undefined); else router.push("/bookings"); break;
      case "route": window.open(`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${p.name} ${(p as { address?: string | null }).address ?? ""}`.trim())}`, "_blank", "noopener"); break;
      case "share": { const u = `${location.origin}/salon/${p.slug ?? p.id}`; if (navigator.share) void navigator.share({ url: u, title: p.name }).catch(() => undefined); else void navigator.clipboard?.writeText(u); break; }
      default: break;
    }
  };

  const busyLabel = busy ? "…" : "Rezervi təsdiqlə";
  /** The one primary action of the step (bar on phone, card on desktop). */
  const primary: { label: string; disabled: boolean; onClick: () => void } | null =
    screen === "service" ? { label: "Davam et", disabled: sel.length === 0, onClick: () => act("toTime") }
    : screen === "addons" ? { label: "Davam et", disabled: false, onClick: () => act("toTime2") }
    : screen === "time" ? { label: "Davam et", disabled: !pickTime, onClick: () => act("toReview") }
    : screen === "review" ? { label: busyLabel, disabled: busy, onClick: () => act("confirm") }
    : null;

  const summaryCard = (
    <Block className="overflow-hidden shadow-card">
      <div className="flex items-center gap-3 border-b border-line p-5 pb-4">
        <Ring src={logo} name={p.name} size={44} />
        <div className="min-w-0">
          <p className="truncate font-extrabold leading-tight">{p.name}</p>
          <p className="truncate text-[12.5px] text-muted">{p.city ?? p.businessAddress ?? ""}</p>
        </div>
      </div>
      <div className="space-y-2.5 p-5">
        {sel.length === 0 && adSel.length === 0 && <p className="text-[14px] text-muted">Xidmət seçin</p>}
        {sel.map((s) => (
          <div key={s.id} className="flex justify-between gap-3 text-[14px]">
            <div className="min-w-0"><p className="font-bold leading-snug">{s.name}</p><p className="text-[12.5px] text-muted">{dur(s.durationMinutes)}</p></div>
            <b className="shrink-0">{lineP(s)}</b>
          </div>
        ))}
        {adSel.map((a) => (
          <div key={a.id} className="flex justify-between gap-3 text-[14px]"><span>{a.name} <span className="text-muted">+{a.duration} dəq</span></span><b className="shrink-0">{addonP(a)}</b></div>
        ))}
        {screen !== "service" && screen !== "addons" && when && time && (
          <div className="flex justify-between gap-3 border-t border-line pt-2.5 text-[13.5px]"><span className="text-muted">{`${staffName || "İstənilən usta"} · ${when}`}</span><b>{time}</b></div>
        )}
      </div>
      <div className="flex items-end justify-between border-t border-line p-5">
        <div><p className="text-[12.5px] text-muted">{sel.length + adSel.length} xidmət · {dur(sumMin)}</p><p className="text-[22px] font-extrabold">{total || "—"}</p></div>
      </div>
      {primary && (
        <div className="px-5 pb-5">
          <Cta onClick={primary.onClick} disabled={primary.disabled} className="w-full">{primary.label}</Cta>
        </div>
      )}
    </Block>
  );

  const bar = primary && (screen === "service" ? sel.length > 0 : true);
  const barDark = screen === "service";

  // ---- content of each screen ----
  const serviceScreen = (
    <>
      <BookNav title="Xidmətlər" sub={p.name} onBack={() => act("back")} />
      <StepBar done={1} />
      <p className="-mt-2 text-[14px] leading-relaxed text-muted">Bir və ya bir neçə xidmət seçin, sonra usta və vaxta keçin.</p>
      {sp.has("look") && (
        <div className="flex items-center gap-3 rounded-[20px] bg-vsoft p-3">
          {sp.get("lp") && <img src={sp.get("lp") ?? ""} alt="" className="h-12 w-[42px] rounded-[12px] object-cover" />}
          <div className="min-w-0 flex-1">
            <p className="text-[14.5px] font-bold">Görünüşdən gəldiniz</p>
            <p className="text-[13px] leading-snug text-muted">{sp.get("lt") ? `«${sp.get("lt")}» üçün xidmət və usta seçildi` : "Xidmət və usta seçildi"}</p>
          </div>
          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-surface text-violet"><Icon n="check" s={16} /></span>
        </div>
      )}
      <div className="no-bar -mx-4 flex gap-2 overflow-x-auto px-4 md:mx-0 md:px-0">
        {serviceCats.map((c) => { const on = (activeCatName ?? "Hamısı") === c; return (
          <button key={c} type="button" onClick={() => act("cat", c)} aria-pressed={on}
            className={`inline-flex h-11 shrink-0 items-center rounded-full px-4 text-[13.5px] font-bold transition ${on ? "bg-violet text-white" : "border border-line bg-surface text-ink hover:bg-fill"}`}>{c}</button>
        ); })}
      </div>
      <ul className="space-y-2.5">
        {p.services.filter((s) => !activeCat || s.category === activeCat).map((s) => {
          const on = picks.includes(String(s.id));
          return (
            <li key={s.id}>
              <button type="button" onClick={() => act("svc", String(s.id))} aria-pressed={on}
                className={`flex w-full items-center gap-3 rounded-[20px] border bg-surface p-3 text-left transition ${on ? "border-violet ring-1 ring-violet" : "border-line hover:bg-fill"}`}>
                {s.photoUrl && <img src={s.photoUrl} alt="" loading="lazy" className="h-[52px] w-[52px] shrink-0 rounded-[14px] object-cover" />}
                <span className="min-w-0 flex-1">
                  <span className="block font-extrabold leading-tight">{s.name}</span>
                  <span className="mt-0.5 block text-[13px] text-muted">{dur(s.durationMinutes)}{s.description ? ` · ${s.description}` : ""}</span>
                </span>
                <span className="shrink-0 text-right text-[15px] font-extrabold">{fmtPrice(s.price, cur, s.priceType, s.priceMax, false, locale)}</span>
                <span aria-hidden className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${on ? "bg-violet text-white" : "border border-line text-ink"}`}><Icon n={on ? "check" : "plus"} s={16} /></span>
              </button>
            </li>
          );
        })}
      </ul>
    </>
  );

  const addonsScreen = (
    <>
      <BookNav title="Əlavələr" sub={p.name} onBack={() => act("back")} />
      <StepBar done={1} />
      <p className="-mt-2 text-[14px] leading-relaxed text-muted">{`Yalnız ${p.name} salonunun təklif etdiyi əlavələr. İstəmirsinizsə, keçin.`}</p>
      <p className="text-[13px] font-bold text-muted">{`${svc?.name ?? ""} ilə`}</p>
      <ul className="space-y-2.5">
        {(addons ?? []).map((a) => {
          const on = adPick.includes(String(a.id));
          return (
            <li key={a.id}>
              <button type="button" onClick={() => act("ad", String(a.id))} aria-pressed={on}
                className={`flex w-full items-center gap-3 rounded-[20px] border bg-surface p-3.5 text-left transition ${on ? "border-violet ring-1 ring-violet" : "border-line hover:bg-fill"}`}>
                <span className="min-w-0 flex-1">
                  <span className="block font-extrabold leading-tight">{a.name}</span>
                  <span className="mt-0.5 block text-[13px] text-muted">{a.duration ? `+${a.duration} dəq` : ""}{a.description ? `${a.duration ? " · " : ""}${a.description}` : ""}</span>
                </span>
                <span className="shrink-0 text-[15px] font-extrabold">{addonP(a)}</span>
                <span aria-hidden className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${on ? "bg-violet text-white" : "border border-line text-ink"}`}><Icon n={on ? "check" : "plus"} s={16} /></span>
              </button>
            </li>
          );
        })}
      </ul>
      <button type="button" onClick={() => act("skipAd")} className="h-11 w-full rounded-full border border-line bg-surface text-[15px] font-bold text-ink">Əlavəsiz davam et</button>
    </>
  );

  const staffChoices = [
    { id: "any", name: "İstənilən", sub: "ən tez", src: null as string | null, on: staffId === "any" },
    ...staffList.map((m) => ({ id: String(m.id), name: m.name, sub: m.rating != null ? `★ ${rate(m.rating)}${m.reviewCount ? ` (${m.reviewCount})` : ""}` : (m.role ?? ""), src: m.avatarUrl ? assetUrl(m.avatarUrl) : null, on: staffId === String(m.id) })),
  ];
  const timeScreen = (
    <>
      <BookNav title="Usta və vaxt" onBack={() => act("back")} />
      <StepBar done={2} />
      <p className="-mt-2 text-[14px] leading-relaxed text-muted">Yalnız həqiqətən boş olan saatlar görünür.</p>
      {multi && (
        <>
          <SectionHead title="Kim?" />
          {svcs.map((s) => {
            if (s.combo) return <div key={s.id} className="mt-3"><p className="mb-1.5 text-[13px] font-bold text-muted">{s.name}</p><p className="flex items-center gap-2 rounded-[16px] bg-vsoft p-3 text-[13.5px] font-bold text-ink"><Icon n="spark" s={18} className="text-violet" />Ustanı sistem seçir</p></div>;
            const who = staffOf(s.id);
            const list = p.staff.filter((m) => !m.serviceIds || m.serviceIds.map(String).includes(String(s.id)));
            return (
              <div key={s.id} className="mt-3" data-testid={`staff-row-${s.id}`}>
                <p className="mb-1.5 text-[13px] font-bold text-muted">{`${s.name}${s.durationMinutes ? ` · ${dur(s.durationMinutes)}` : ""}`}</p>
                <div className="no-bar -mx-4 flex gap-3 overflow-x-auto px-4 md:mx-0 md:px-0">
                  {[{ id: "any", name: "İstənilən", src: null as string | null }, ...list.map((m) => ({ id: String(m.id), name: m.name, src: m.avatarUrl ? assetUrl(m.avatarUrl) : null }))].map((x) => {
                    const on = who === x.id;
                    return (
                      <button key={x.id} type="button" onClick={() => act("staffSvc", `${s.id}:${x.id}`)} aria-pressed={on} aria-label={`${s.name}: ${x.name}`} className="w-[66px] shrink-0 text-center">
                        <span className="relative inline-block">
                          {x.id === "any" ? <span className="flex h-[52px] w-[52px] items-center justify-center rounded-full bg-vsoft text-violet"><Icon n="spark" s={20} /></span> : <Ring src={x.src} name={x.name} size={52} seen={!on} />}
                          {on && <span className="absolute -bottom-0.5 -right-0.5 flex h-5 w-5 items-center justify-center rounded-full border-2 border-canvas bg-violet text-white"><Icon n="check" s={10} /></span>}
                        </span>
                        <span className="mt-1.5 block truncate text-[12.5px] font-bold">{x.id === "any" ? x.name : x.name.split(" ")[0]}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </>
      )}
      {!(multi || svc?.combo) && (
        <>
          <SectionHead title="Kim?" />
          <div className="no-bar -mx-4 flex gap-4 overflow-x-auto px-4 md:mx-0 md:px-0">
            {staffChoices.map((x) => (
              <button key={x.id} type="button" onClick={() => act("staff", x.id)} aria-pressed={x.on} className="w-[78px] shrink-0 text-center">
                <span className="relative inline-block">
                  {x.id === "any" ? <span className="flex h-[70px] w-[70px] items-center justify-center rounded-full bg-vsoft text-violet"><Icon n="spark" s={24} /></span> : <Ring src={x.src} name={x.name} size={70} seen={!x.on} />}
                  {x.on && <span className="absolute -bottom-0.5 -right-0.5 flex h-6 w-6 items-center justify-center rounded-full border-2 border-canvas bg-violet text-white"><Icon n="check" s={12} /></span>}
                </span>
                <span className="mt-2 block truncate text-[13.5px] font-bold">{x.name}</span>
                <span className="block truncate text-[12px] text-muted">{x.sub}</span>
              </button>
            ))}
          </div>
        </>
      )}
      {svc?.combo && <p className="flex items-center gap-2 rounded-[16px] bg-vsoft p-3 text-[13.5px] font-bold text-ink"><Icon n="spark" s={18} className="text-violet" />Ustanı sistem seçir</p>}

      <SectionHead title="Hansı gün?" />
      <div className="flex gap-1.5">
        {days.map((d) => {
          const on = iso(d) === day;
          return (
            <button key={iso(d)} type="button" onClick={() => act("day", iso(d))} aria-pressed={on}
              className={`flex flex-1 flex-col items-center rounded-[16px] py-2.5 ${on ? "bg-violet text-white shadow-cta" : "border border-line bg-surface"} ${!on && avail?.[iso(d)] === false ? "opacity-45" : ""}`}>
              <span className={`text-[11px] font-bold ${on ? "text-white/80" : "text-muted"}`}>{WD_SHORT[d.getDay()]}</span>
              <span className="text-[17px] font-extrabold">{d.getDate()}</span>
            </button>
          );
        })}
      </div>

      <SectionHead title="Hansı saat?" />
      {slots === null || resolving ? (
        <div aria-busy="true">
          <p role="status" className="mt-2 flex items-center gap-2 text-[13px] font-semibold text-muted">
            <span aria-hidden className="inline-block h-3.5 w-3.5 animate-spin rounded-full border-2 border-line border-t-violet" />
            {multi ? `${svcs.length} xidmət üçün uyğun vaxtlar yoxlanılır…` : "Boş vaxtlar yoxlanılır…"}
          </p>
          <TimeGridSkeleton />
        </div>
      ) : slots.length === 0 ? (
        <p className="mt-4 text-[14px] text-muted">{noWeek ? "Yaxın 7 gündə boş vaxt yoxdur. Başqa tarix seçin." : "Bu gün üçün boş vaxt yoxdur. Başqa gün seçin."}</p>
      ) : groups.filter(([, l]) => l.length).map(([label, list]) => (
        <div key={label} className="mt-4">
          <p className="mb-2 text-[13px] font-bold text-muted">{label}</p>
          <div className="grid grid-cols-4 gap-2">
            {list.map((x) => (
              <button key={x} type="button" onClick={() => act("slot", x)} aria-pressed={x === pickTime}
                className={`h-11 rounded-[14px] text-[15px] font-bold transition ${x === pickTime ? "bg-violet text-white shadow-cta" : "border border-line bg-surface text-ink hover:bg-fill"}`}>{x}</button>
            ))}
          </div>
        </div>
      ))}
    </>
  );

  const reviewScreen = (
    <>
      <BookNav title="Son addım" sub={p.name} onBack={() => act("back")} />
      <StepBar done={3} />
      <Block className="overflow-hidden">
        <div className="flex items-center gap-3 p-4">
          <Ring src={logo} name={p.name} size={46} />
          <div className="min-w-0">
            <p className="truncate font-extrabold">{p.name}</p>
            <p className="truncate text-[12.5px] text-muted">{[p.city, p.businessAddress].filter(Boolean).join(" · ")}</p>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3 border-t border-line p-4 text-[14px]">
          <div><p className="text-[11.5px] font-bold uppercase tracking-wider text-muted">Gün</p><p className="font-bold">{when}</p></div>
          <div><p className="text-[11.5px] font-bold uppercase tracking-wider text-muted">Saat</p><p className="font-bold">{time}</p></div>
          <div className="col-span-2 flex items-center gap-3">
            <Ring src={null} name={staffName || "İstənilən usta"} size={40} />
            <div><p className="font-bold">{staffName || "İstənilən usta"}</p><p className="text-[12.5px] text-muted">Usta</p></div>
          </div>
        </div>
        <div className="space-y-2 border-t border-line p-4 text-[14px]">
          {reorder[time ?? ""] && <p className="text-[12.5px] text-muted">Xidmətlərin ardıcıllığı boş vaxta görə dəyişdirildi</p>}
          {sel.map((s) => (
            <div key={s.id}>
              <div className="flex justify-between gap-3"><span className="font-semibold">{s.name}</span><b className="shrink-0">{lineP(s)}</b></div>
              {s.combo && stepLines(s).map((x, i) => <p key={i} className="pl-3 text-[12.5px] text-muted">{x}</p>)}
              {!s.combo && multi && (() => { const it = itemOf(s.id); return it ? <p className="pl-3 text-[12.5px] text-muted">{`${it.staffName ?? "İstənilən usta"}${it.startTime ? ` · ${it.startTime}${it.endTime ? `–${it.endTime}` : ""}` : ""}`}</p> : null; })()}
            </div>
          ))}
          {adSel.map((a) => <div key={a.id} className="flex justify-between gap-3"><span className="font-semibold">{a.name}</span><b className="shrink-0">{addonP(a)}</b></div>)}
          <div className="flex justify-between border-t border-line pt-3 text-[17px]"><b>Cəmi</b><b>{total}</b></div>
        </div>
        <div className="space-y-1 bg-oksoft p-4 text-[13px] font-semibold text-ok">
          <p>Ödəniş salonda, xidmətdən sonra.</p>
          <p className="font-medium">Saytda heç nə ödəmirsiniz.</p>
          {cancelWindowText(p.cancellationWindowHours) && <p className="pt-1 font-bold">{cancelWindowText(p.cancellationWindowHours)}</p>}
        </div>
      </Block>

      {sel.filter((s) => s.questions?.length).map((s) => (
        <Block key={s.id} className="space-y-4 p-4">
          <p className="font-extrabold leading-snug">{s.name}</p>
          {(s.questions ?? []).map((q) => {
            const bad = !!missing[`${s.id}|${q.text}`];
            return (
              <label key={q.text} className="block space-y-1.5">
                <span className="block text-[13.5px] leading-snug">{q.text}{q.required ? <span className="text-gink"> *</span> : <span className="text-muted"> (istəyə görə)</span>}</span>
                <textarea value={answers[s.id]?.[q.text] ?? ""} onChange={(e) => setAns(String(s.id), q.text, e.target.value)} rows={2} maxLength={1000}
                  className={`w-full resize-y rounded-[14px] border bg-canvas px-3.5 py-2.5 text-[14px] outline-none ${bad ? "border-gink" : "border-line"}`} />
                {bad && <span role="alert" className="block text-[12.5px] font-bold text-gink">Bu sual məcburidir.</span>}
              </label>
            );
          })}
        </Block>
      ))}

      <input value={note} onChange={(e) => setNote(e.target.value)} maxLength={300} placeholder="Salona qeyd (istəyə görə)" aria-label="Salona qeyd"
        className="w-full rounded-[16px] border border-line bg-surface px-4 py-3.5 text-[14px] outline-none" />
      <div className="rounded-[16px] bg-surface px-4 py-3 text-[14px]">
        {token ? (
          <><p className="font-bold">{name || email || ""}</p>{name && email && <p className="text-[12.5px] text-muted">{email}</p>}</>
        ) : (
          <><p className="font-bold">Daxil olmamısınız</p><p className="text-[12.5px] text-muted">Rezervi təsdiqləmək üçün daxil olun</p></>
        )}
      </div>
      {primary && <div className="hidden lg:block"><Cta onClick={primary.onClick} disabled={primary.disabled} className="w-full">{primary.label}</Cta></div>}
      {err && <p role="alert" className="text-[13.5px] font-bold text-gink">{err}</p>}
    </>
  );

  const gateScreen = (
    <>
      <BookNav title="Təsdiq" sub={p.name} onBack={() => act("back")} />
      <Block className="relative flex items-center gap-3 p-3">
        <Ring src={logo} name={staffName || p.name} size={52} />
        <div className="min-w-0 flex-1">
          <p className="truncate text-[14px] font-bold">{`${names} · ${total}`}</p>
          <p className="text-[12px] leading-snug text-muted">{`${staffName || "İstənilən usta"} · ${when}${time ? `, ${time}` : ""}`}</p>
        </div>
        <span className="absolute -top-2.5 right-3 flex h-6 items-center gap-1 rounded-full bg-[#1f9d5c] px-2.5 text-[11.5px] font-bold text-white"><Icon n="check" s={12} />Yadda saxlandı</span>
      </Block>
      <h2 className="text-[24px] font-extrabold leading-snug tracking-tight">Rezervi tamamlamaq üçün hesabınıza daxil olun</h2>
      <p className="text-[14px] leading-relaxed text-muted">Seçiminiz yadda qalır: daxil olduqdan və ya hesab yaratdıqdan sonra elə bu addıma qayıdırsınız.</p>
      <label className="block space-y-1.5">
        <span className="text-[13px] font-bold text-muted">E-poçt</span>
        <input type="email" autoComplete="email" value={mail} onChange={(e) => setMail(e.target.value)} placeholder="name@mail.com"
          className="h-12 w-full rounded-[16px] border border-line bg-surface px-4 text-[15px] outline-none" />
      </label>
      <Cta onClick={() => act("signin")} className="w-full">Davam et</Cta>
      <button type="button" data-flag="nosignup" onClick={() => act("signup")} className="h-12 w-full rounded-full border border-line bg-surface text-[15px] font-bold text-ink">Hesab yarat</button>
      <p className="text-center text-[12.5px] leading-relaxed text-muted">Davam etməklə <Link href="/legal" className="font-bold text-vtext">İstifadə şərtləri</Link> və <Link href="/legal" className="font-bold text-vtext">Məxfilik siyasəti</Link> ilə razılaşırsınız.</p>
    </>
  );

  const failScreen = (
    <>
      <BookNav title="Təsdiq" sub={p.name} onBack={() => act("back")} />
      <div className="pt-2 text-center">
        <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-full bg-gsoft text-gink"><Icon n="plus" s={36} className="rotate-45" /></div>
        <h2 className="mt-4 text-[26px] font-extrabold tracking-tight">Rezerv göndərilmədi</h2>
        <p className="mx-auto mt-2 max-w-sm text-[14.5px] leading-relaxed text-muted">Bağlantı yarımçıq kəsildi. Seçimləriniz itməyib — eyni saat hələ sizin üçün seçilidir.</p>
      </div>
      <Block className="flex items-center gap-3 p-4">
        <Ring src={logo} name={staffName || p.name} size={46} />
        <div className="min-w-0"><p className="truncate font-bold">{`${names} · ${total}`}</p><p className="text-[12.5px] text-muted">{`${staffName || "İstənilən usta"} · ${when}, ${time}`}</p></div>
      </Block>
      <Cta onClick={() => act("retry")} className="w-full">Yenidən cəhd et</Cta>
      {p.phone && <a href={`tel:${p.phone}`} className="flex h-12 w-full items-center justify-center rounded-full border border-line bg-surface text-[15px] font-bold text-ink">Salona zəng et</a>}
    </>
  );

  const groupedLines = sel.map((s) => [s.name, ...(s.combo ? stepLines(s) : [])].join(" · ")).join(" · ");
  const doneScreen = (
    <>
      <div className="pt-4 text-center md:pt-8">
        <div className={`mx-auto flex h-20 w-20 items-center justify-center rounded-full ${pending ? "bg-vsoft text-vtext" : "bg-oksoft text-ok"}`}><Icon n={pending ? "clock" : "check"} s={36} /></div>
        <h1 className="mt-4 text-[30px] font-extrabold tracking-tight">{pending ? "Sorğunuz göndərildi" : "Yazıldınız!"}</h1>
        <p className="mx-auto mt-2 max-w-sm text-[15px] leading-relaxed text-muted">
          {pending ? "Salon təsdiqləyən kimi xəbər verəcəyik" : <>{names} · {p.name}<br />{time && date ? `${longDay(date)}, ${time}` : ""}</>}
        </p>
      </div>
      <Block className="flex items-center gap-3 p-4">
        <Ring src={logo} name={p.name} size={44} />
        <div className="min-w-0"><p className="font-bold">{p.name}</p><p className="text-[12.5px] text-muted">{`${groupedLines} · ${total}, salonda`}</p></div>
      </Block>
      <div className="grid grid-cols-3 gap-2">
        {[{ l: "Təqvimə əlavə et", i: "clock", a: "ics" }, { l: "Yol tarifi", i: "route", a: "route" }, { l: "Dosta göndər", i: "share", a: "share" }].map((x) => (
          <button key={x.a} type="button" onClick={() => act(x.a)} className="flex flex-col items-center gap-2 rounded-[18px] border border-line bg-surface p-3 text-center text-[12.5px] font-bold">
            <span className="flex h-10 w-10 items-center justify-center rounded-full bg-vsoft text-vtext"><Icon n={x.i} s={18} /></span>{x.l}
          </button>
        ))}
      </div>
      <Block className="flex items-center justify-between gap-3 p-4">
        <div><p className="font-bold">Xatırlatma göndərək?</p><p className="text-[12.5px] text-muted">Görüşdən əvvəl e-poçtla xəbər edəcəyik.</p></div>
        <button type="button" role="switch" aria-checked={remind} onClick={() => setRemind((v) => !v)} className={`relative h-7 w-12 shrink-0 rounded-full transition ${remind ? "bg-violet" : "bg-fill2"}`}>
          <span className={`absolute top-0.5 h-6 w-6 rounded-full bg-white shadow transition ${remind ? "left-[22px]" : "left-0.5"}`} />
        </button>
      </Block>
      <Link href="/bookings" className="flex h-[52px] w-full items-center justify-center rounded-full bg-violet text-[16px] font-bold text-white shadow-cta">Rezervlərimə bax</Link>
      <Link href="/" className="flex h-12 w-full items-center justify-center text-[15px] font-bold text-vtext">Kəşfə qayıt</Link>
    </>
  );

  const screenBody = screen === "service" ? serviceScreen : screen === "addons" ? addonsScreen : screen === "time" ? timeScreen : screen === "review" ? reviewScreen : screen === "gate" ? gateScreen : screen === "fail" ? failScreen : doneScreen;
  const showSummary = screen !== "fail" && screen !== "done" && screen !== "gate" && screen !== "review";

  return (
    <div className={`pb-44 lg:pb-16 ${screen === "done" ? "" : ""}`}>
      <div className={`wrap pt-4 md:pt-8 ${showSummary ? "lg:grid lg:grid-cols-[1fr_380px] lg:items-start lg:gap-10 xl:gap-14" : "mx-auto max-w-2xl"}`}>
        <div className="min-w-0 space-y-5">{screenBody}</div>
        {showSummary && <aside className="hidden lg:block"><div className="sticky top-24">{summaryCard}</div></aside>}
      </div>

      {/* Phone bar: the app's dark pill on the services step, the white bar with the price on the others. */}
      {bar && primary && barDark && (
        <div className="fixed inset-x-3 bottom-[max(12px,env(safe-area-inset-bottom))] z-30 flex h-[70px] items-center gap-3 rounded-[24px] bg-ink pl-4 pr-2 text-canvas shadow-photo lg:hidden">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-vsoft text-[15px] font-extrabold text-ink">{sel.length + adSel.length}</div>
          <div className="min-w-0 flex-1">
            <p className="text-[12.5px] font-semibold text-[#cfc7e6]">{dur(sumMin)}</p>
            <p className="truncate text-[17px] font-extrabold text-white">{total}</p>
          </div>
          <Cta onClick={primary.onClick} disabled={primary.disabled} className="h-[52px] px-5">{primary.label}</Cta>
        </div>
      )}
      {bar && primary && !barDark && screen !== "gate" && (
        <div className="fixed inset-x-0 bottom-0 z-30 flex items-start gap-3 border-t border-line bg-surface px-4 pb-[max(12px,env(safe-area-inset-bottom))] pt-3 shadow-photo lg:hidden">
          <div className="min-w-0 flex-1">
            <p className="truncate text-[15px] font-bold">{screen === "time" && time ? `${when}, ${time}` : when || `${sel.length} xidmət`}</p>
            <p className="mt-0.5 truncate text-[12.5px] text-muted">{total} · {dur(sumMin)}</p>
          </div>
          <Cta onClick={primary.onClick} disabled={primary.disabled} className="h-[52px] shrink-0 px-6">{primary.label}</Cta>
        </div>
      )}
    </div>
  );
}

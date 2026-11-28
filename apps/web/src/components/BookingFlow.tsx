"use client";

import { initialsFallback } from "@/lib/brandFallback";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useLocale } from "next-intl";
import { useCallback, useEffect, useMemo, useState } from "react";

import { accountApi } from "@/lib/api-account";
import { api, ApiError, assetUrl, type BasketSlotItem, type PublicSalonProfile, type PublicService, type SalonAddon } from "@/lib/api";
import { bookingSource } from "@/lib/bookingSource";
import { formatWith } from "@/lib/dates";
import { money, realCover } from "@/lib/format";
import { cancelWindowText, fmtPrice, linePrice } from "@/lib/booking-pricing";
import { bookingErrorText } from "@/lib/booking-errors";
import { useSession } from "@/lib/session";
import { esc, ic } from "@/lib/spec/h";
import { SpecPage } from "./SpecPage";
import d06 from "@/spec-html/W06.desktop.html";
import m06 from "@/spec-html/W06.mobile.html";
import d07 from "@/spec-html/W07.desktop.html";
import m07 from "@/spec-html/W07.mobile.html";
import d20 from "@/spec-html/W20.desktop.html";
import d08 from "@/spec-html/W08.desktop.html";
import m08 from "@/spec-html/W08.mobile.html";
import d09 from "@/spec-html/W09.desktop.html";
import m09 from "@/spec-html/W09.mobile.html";
import d10 from "@/spec-html/W10.desktop.html";
import m10 from "@/spec-html/W10.mobile.html";
import d11 from "@/spec-html/W11.desktop.html";
import m11 from "@/spec-html/W11.mobile.html";

type Step = "service" | "addons" | "time" | "review" | "done";
const FR = { service: ["W06", d06, m06], addons: ["W07", d07, m07], time: ["W08", d08, m08], review: ["W10", d10, m10], done: ["W11", d11, m11], gate: ["W09", d09, m09], fail: ["W20", d20, d20] } as const;
const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const dur = (m?: number | null) => (m ? (m >= 60 ? `${Math.floor(m / 60)} saat${m % 60 ? ` ${m % 60} dəq` : ""}` : `${m} dəq`) : "");
const rate = (n: number) => n.toFixed(1).replace(".", ",");
const own = (el: Element) => Array.from(el.childNodes).filter((n) => n.nodeType === 3).map((n) => n.textContent).join("").trim();
const byText = (root: ParentNode, sel: string, text: string) => Array.from(root.querySelectorAll<HTMLElement>(sel)).find((e) => own(e) === text || (e.textContent ?? "").trim() === text);

/** The salon's questions of the chosen services (review step): a multiline box each; required ones carry a star. */
function questionsHtml(sel: PublicService[], answers: Record<string, Record<string, string>>) {
  return sel.map((s) => `<div class="card" style="margin-top:12px;padding:14px 16px"><b style="font-size:14px">${esc(s.name)}</b>${(s.questions ?? []).map((q) => `<label style="display:block;margin-top:10px"><span class="sm" style="display:block;margin-bottom:6px">${esc(q.text)}${q.required ? ' <b style="color:#e83e63">*</b>' : ' <span class="t-m">(istəyə görə)</span>'}</span><textarea data-ans data-sid="${esc(s.id)}" data-q="${esc(q.text)}" rows="2" maxlength="1000" style="width:100%;background:transparent;font:inherit;color:inherit;border:1px solid var(--line);border-radius:12px;padding:10px 12px;outline:0;resize:vertical">${esc(answers[s.id]?.[q.text] ?? "")}</textarea><span data-qerr data-sid="${esc(s.id)}" data-q="${esc(q.text)}" class="xs" style="display:none;color:#e83e63;margin-top:4px;font-weight:700">Bu sual məcburidir.</span></label>`).join("")}</div>`).join("");
}

/**
 * W06 / W08 / W10 / W11 (+ W09 gate) of the spec, rendered as the exact frame HTML; this component picks the frame for the
 * step and swaps in real data. The choice lives in the URL (?service&staff&date&time), so signing in returns to the same booking.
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
  const day = date ?? iso(days[0]);

  const set = useCallback((patch: Record<string, string | null>) => {
    const q = new URLSearchParams(sp.toString());
    Object.entries(patch).forEach(([k, v]) => (v === null ? q.delete(k) : q.set(k, v)));
    router.replace(`${path}?${q.toString()}`, { scroll: false });
  }, [sp, router, path]);

  const step: Step = done ? "done" : !svc ? "service" : addonStep ? "addons" : !date || !time ? "time" : "review";
  const staffList = useMemo(() => (svc && !multi && !svc.combo ? p.staff.filter((m) => !m.serviceIds || m.serviceIds.map(String).includes(String(svc.id))) : []), [p.staff, svc, multi]);
  const staff = staffList.find((m) => String(m.id) === staffId) ?? null;
  const here = `${path}?${sp.toString()}`;
  const [fid, fd, fm] = FR[failed && step === "review" ? "fail" : gate && step === "review" ? "gate" : step];

  useEffect(() => {
    if ((step !== "time" && !gate) || !svc) return;
    let live = true;
    setSlots(null);
    if (multi || svc.combo) {
      api.basketSlots(p.id, { date: day, items: svcs.map((s) => ({ serviceId: s.id, staffId: null })) }).then((r) => { if (!live) return; setBasket(Object.fromEntries(r.slots.map((x) => [x.startTime, x.items]))); setReorder(Object.fromEntries(r.slots.map((x) => [x.startTime, x.reordered]))); setSlots(r.issues.length ? [] : r.slots.map((x) => x.startTime)); }).catch(() => live && setSlots([]));
    } else {
      const extra = chosenAdd.reduce((a, x) => a + (x.duration || 0), 0);
      api.slots(token, p.id, svc.id, day, staffId !== "any" ? staffId : undefined, extra || undefined).then((r) => live && setSlots(r)).catch(() => live && setSlots([]));
    }
    return () => { live = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step, gate, svcIds.join(","), day, staffId, p.id, token, adIds.join(",")]);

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
          return { serviceId: s.id, staffId: it?.staffId ?? undefined, staffAutoAssigned: !!it?.staffId, answers: answerList(s) };
        }), notes: note.trim() || undefined, paymentPreference: "SALON", locale, source: bookingSource() });
        // PENDING = the salon still has to confirm. Read it from the answer, else from the list right after.
        const rows = r.items ?? [];
        let st = rows.some((i) => String((i as { status?: unknown }).status ?? "").toUpperCase() === "PENDING") ? "PENDING" : "";
        if (!st && rows.length === 0) {
          try { const mine = (await api.myBookings(token)).filter((x) => x.visitId === r.visitId); st = mine.some((x) => x.status.toUpperCase() === "PENDING") ? "PENDING" : ""; } catch { /* unknown: treated as confirmed */ }
        }
        setPending(st === "PENDING");
        setDone(r.visitId);
      } else {
        const r = await api.createBooking(token, { businessId: p.id, serviceId: svc.id, staffId: staffId !== "any" ? staffId : undefined, appointmentDate: date, startTime: time, notes: note.trim() || undefined, paymentPreference: "SALON", locale, source: bookingSource(), addonIds: adIds.length ? adIds : undefined, answers: answerList(svc) });
        setPending(String((r as { status?: unknown }).status ?? "").toUpperCase() === "PENDING");
        setDone(String((r as { id?: unknown }).id ?? ""));
      }
    } catch (e) { if (e instanceof ApiError && e.status < 500) setErr(bookingErrorText(e, "Rezerv edilmədi. Yenidən cəhd edin.")); else setFailed(true); } finally { setBusy(false); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token, svc, svcs, multi, basket, adIds, date, time, staffId, p.id, note, locale, answers]);

  /** Everything the frame shows that is data: swapped after each render, markup and classes untouched. */
  useEffect(() => { // header of the booking frames: the real person, never the frame's sample
    document.querySelectorAll<HTMLElement>("[data-spec] .hd .rt .me").forEach((me) => {
      const b = me.querySelector("b"); const first = (name || email || "").split(/[ @]/)[0];
      if (!token) { me.outerHTML = '<span class="btn btn-ol s" role="link" tabindex="0" data-act="go:/signin">Daxil ol</span>'; return; }
      if (b && first) b.textContent = first; const im = me.querySelector(".ring img"); if (im && first) im.replaceWith(Object.assign(document.createElement("span"), { textContent: first.charAt(0).toUpperCase(), style: "width:34px;height:34px" }));
    });
  });
  useEffect(() => {
    const cur = !p.currency || p.currency === "AZN" ? "₼" : p.currency;
    const price = (v?: number | null, from = false) => (v == null ? "" : `${money(v, locale)} ${cur}${from ? "-dan" : ""}`);
    const logo = realCover(assetUrl(p.logoUrl)) ?? realCover(p.coverImageUrl);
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
    const sumPrice = sel.reduce((a, s) => a + (priceOf(s) ?? 0), 0) + adSel.reduce((a, x) => a + (x.price || 0), 0);
    // FROM and RANGE prices: a total over them uses the minimums and ends with "-dan".
    const anyFrom = sel.some((s) => s.priceFrom || s.priceType === "FROM" || s.priceType === "RANGE");
    const lineP = (s: PublicService) => fmtPrice(priceOf(s), cur, s.priceType, s.priceMax);
    const chosen = sel[0] ?? null;
    const names = sel.map((s) => s.name).join(" + ");
    const itemStaff = Array.from(new Set((basket[time ?? ""] ?? []).map((i) => i.staffName).filter(Boolean))).join(", ");
    const when = date && time ? formatWith(`${date}T${time}`, locale, { weekday: "short", day: "numeric", month: "long" }) : "";
    const act = (el: Element | null | undefined, a: string, ok = true) => { if (!el) return; el.setAttribute("data-act", a); (el as HTMLElement).style.cursor = "pointer"; (el as HTMLElement).style.opacity = ok ? "" : ".55"; };
    const roots = Array.from(document.querySelectorAll<HTMLElement>(`[data-spec="${fid}"]`));
    for (const r of roots) {
      const desk = !!r.closest(".dsk");
      // header / back / close
      r.querySelectorAll(".hd > div:nth-child(2) .t-m, .row.sp > div .xs.t-m, .row.sp > div > .xs").forEach((e) => { if (/Mirvari/.test(e.textContent ?? "") || /Son addım|Mirvari/.test(e.textContent ?? "")) e.textContent = p.name; });
      r.querySelectorAll<HTMLElement>(".sm, .xs, .t-m").forEach((e) => { if (!e.children.length && /^\d+ xidmət · /.test((e.textContent ?? "").trim()) && sel.length) e.textContent = `${sel.length} xidmət · ${dur(sumMin)}`; });
      r.querySelectorAll<HTMLElement>(".row.sp.xs > span:first-child").forEach((e) => { if (/@mail\.az/.test(e.textContent ?? "")) e.textContent = email || name ? [name, email].filter(Boolean).join(" · ") : "Daxil olmamısınız"; });
      r.querySelectorAll(".circ").forEach((c) => { if (c.querySelector("use[href='#i-back']")) act(c, "back"); });
      r.querySelectorAll(".btn").forEach((b) => { if ((b.textContent ?? "").trim() === "Bağla") act(b, "close"); });
      // basket (.bsk with .li) — desktop right column
      const bsk = r.querySelector<HTMLElement>(".bsk:not(.mbar)");
      const total = sel.length ? fmtPrice(sumPrice, cur, null, null, anyFrom) : "";
      if (bsk) {
        const head = bsk.querySelector(".row.gap12"); if (head) head.innerHTML = `<img class="av" src="${esc(logo ?? "")}" alt="" style="width:44px;height:44px;border:2px solid rgba(255,255,255,.4)"><div><b>${esc(p.name)}</b><div class="xs" style="opacity:.75;font-weight:600">${esc(p.city ?? p.businessAddress ?? "")}</div></div>`;
        bsk.querySelectorAll(".li").forEach((l) => l.remove());
        const hr = bsk.querySelector(".hr");
        const li = (a: string, b: string, c = "") => `<div class="li"><span>${esc(a)}${c ? `<br><small style="opacity:.7">${esc(c)}</small>` : ""}</span><b>${esc(b)}</b></div>`;
        hr?.insertAdjacentHTML("afterend", (sel.length ? sel.map((s) => li(s.name, lineP(s), dur(s.durationMinutes))).join("") + adSel.map((a) => li(a.name, price(a.price), `+${a.duration} dəq`)).join("") : '<div class="li"><span style="opacity:.8">Xidmət seçin</span></div>') + (step !== "service" && when && time ? li(`${staff?.name ?? "İstənilən usta"} · ${when}`, time) : ""));
        const sum = bsk.querySelectorAll(".row.sp")[0]; if (sum) sum.innerHTML = `<span class="row gap12"><span class="cnt">${sel.length + adSel.length}</span><span class="sm" style="opacity:.85;font-weight:600">${esc(dur(sumMin))}</span></span><b style="font-size:26px">${esc(total)}</b>`;
      }
      // mobile bottom bar
      const mbar = r.querySelector(".mbar");
      if (mbar) { const c = mbar.querySelector(".cnt"); if (c) c.textContent = String(sel.length + adSel.length); const xs = mbar.querySelector(".xs"); if (xs) xs.textContent = step === "time" && pickTime ? `${staff?.name ?? "İstənilən usta"} · ${when || ""} · ${pickTime}` : dur(sumMin); const b = mbar.querySelector("b"); if (b) b.textContent = total; }
      // primary CTA
      r.querySelectorAll(".btn").forEach((b) => {
        const t = (b.textContent ?? "").trim();
        if (fid === "W09") return;
        if (t === "Davam et" || t === "Əlavəsiz davam et") { if (step === "service") act(b, "toTime", sel.length > 0); else if (step === "addons") act(b, t === "Əlavəsiz davam et" ? "skipAd" : "toTime2"); else act(b, "toReview", !!pickTime); }
        if (t === "Rezervi təsdiqlə" || t === "…") { act(b, "confirm", !busy); b.textContent = busy ? "…" : "Rezervi təsdiqlə"; }
      });

      if (step === "service") {
        const rows = r.querySelectorAll(".svc");
        const box = rows[0]?.parentElement;
        if (box) {
          rows.forEach((x) => x.remove());
          box.insertAdjacentHTML("beforeend", p.services.filter((s) => !activeCat || s.category === activeCat).map((s) => { const on = picks.includes(String(s.id)); return `<div class="svc" data-act="svc:${esc(String(s.id))}" style="cursor:pointer">${s.photoUrl ? `<img class="th" src="${esc(s.photoUrl)}" alt="">` : ""}<div class="tx"><b>${esc(s.name)}</b><span>${esc(dur(s.durationMinutes))}${s.description ? ` · ${esc(s.description)}` : ""}</span></div><span class="pr">${esc(fmtPrice(s.price, cur, s.priceType, s.priceMax))}</span><span class="add${on ? " on" : ""}">${ic(on ? "check" : "plus")}</span></div>`; }).join(""));
        }
        // "from a look" banner is a mock source: shown only when the URL says so
        const look = Array.from(r.querySelectorAll<HTMLElement>(".row.gap12")).find((x) => /Görünüşdən gəldiniz/.test(x.textContent ?? ""));
        if (look) {
          look.style.display = sp.get("look") ? "" : "none";
          const lt = sp.get("lt"), lp = sp.get("lp"); const tx = look.querySelector(".sm"); if (tx && lt) tx.textContent = `«${lt}» üçün xidmət və usta seçildi`; const li = look.querySelector("img"); if (li && lp) li.src = lp;
        }
        const chips = r.querySelector<HTMLElement>(".chips");
        if (chips) chips.innerHTML = (cats.length ? cats : ["Hamısı"]).map((c) => `<span class="chip ${(activeCat ?? "Hamısı") === c ? "on" : ""}" data-act="cat:${esc(c)}" style="cursor:pointer">${esc(c)}</span>`).join("");
        const sub = r.querySelector(".h1, .ttl")?.nextElementSibling; if (sub) sub.textContent = "Bir və ya bir neçə xidmət seçin, sonra usta və vaxta keçin.";
      }
      if (step === "addons") {
        const rows = r.querySelectorAll(".svc"); const box = rows[0]?.parentElement;
        if (box) { rows.forEach((x) => x.remove()); const ref = box.querySelector(".row.gap12, .vt"); const html = (addons ?? []).map((a) => { const on = adPick.includes(String(a.id)); return `<div class="svc" data-act="ad:${esc(String(a.id))}" style="cursor:pointer"><div class="tx"><b>${esc(a.name)}</b><span>${a.duration ? `+${a.duration} dəq` : ""}${a.description ? `${a.duration ? " · " : ""}${esc(a.description)}` : ""}</span></div><span class="pr">${esc(price(a.price))}</span><span class="add${on ? " on" : ""}">${ic(on ? "check" : "plus")}</span></div>`; }).join(""); if (ref) ref.insertAdjacentHTML("beforebegin", html); else box.insertAdjacentHTML("beforeend", html); }
        const sub = r.querySelector(".h1, .ttl")?.nextElementSibling; if (sub) sub.textContent = `Yalnız ${p.name} salonunun təklif etdiyi əlavələr. İstəmirsinizsə, keçin.`;
        r.querySelectorAll(".xs.t-m.b7").forEach((e) => { if (/ilə$/.test((e.textContent ?? "").trim())) e.textContent = `${svc?.name ?? ""} ilə`; });
        r.querySelectorAll<HTMLElement>(".vt").forEach((e) => { if ((e.textContent ?? "").trim() === "Əlavəsiz davam et") act(e, "skipAd"); });
      }
      if (step === "time" || (fid === "W09" && desk)) {
        const sub = r.querySelector(".h1, .ttl")?.nextElementSibling; if (sub) sub.textContent = `${names} · ${dur(sumMin)}. Yalnız həqiqətən boş olan saatlar görünür.`;
        const kim = byText(r, "b, .h3", "Kim?");
        const S = desk ? 70 : 50;
        const sc = (id: string, nm: string, sub2: string, photo: string | null, on: boolean) => `<div data-act="staff:${esc(id)}" style="text-align:center;width:${S + 16}px;cursor:pointer"><div style="position:relative;display:inline-block">${id === "any" ? `<div class="ring v"><span style="width:${S}px;height:${S}px">${ic("spark")}</span></div>` : photo ? `<div class="ring ${on ? "" : "seen"}"><img src="${esc(photo)}" alt="" style="width:${S}px;height:${S}px"></div>` : `<div class="ring ${on ? "" : "seen"}"><img src="${esc(initialsFallback(nm))}" alt="" style="width:${S}px;height:${S}px"></div>`}${on ? `<span style="position:absolute;right:0;bottom:2px;width:22px;height:22px;border-radius:50%;background:var(--violet);color:#fff;display:flex;align-items:center;justify-content:center;border:2px solid var(--canvas)">${ic("check")}</span>` : ""}</div><b style="display:block;font-size:14px;margin-top:6px">${esc(nm)}</b><span class="xs t-m b7">${esc(sub2)}</span></div>`;
        const row = kim?.nextElementSibling;
        if (multi || svc?.combo) {
          if (kim) kim.style.display = "none";
          if (row) (row as HTMLElement).style.display = "none";
          // A combo has no master to pick: the system assigns every step.
          if (svc?.combo && kim && !r.querySelector("[data-sys]")) kim.insertAdjacentHTML("beforebegin", '<div data-sys class="sm t-m b7" style="margin:0 0 8px">Ustanı sistem seçir</div>');
        }
        if (row) row.innerHTML = sc("any", "İstənilən", "ən tez", null, staffId === "any") + staffList.map((m) => sc(String(m.id), m.name, m.rating != null ? `★ ${m.rating.toFixed(1).replace(".", ",")}${m.reviewCount ? ` (${m.reviewCount})` : ""}` : (m.role ?? ""), m.avatarUrl ? assetUrl(m.avatarUrl) : null, staffId === String(m.id))).join("");
        const gun = byText(r, "b, .h3", "Hansı gün?");
        const dayRow = gun?.parentElement?.nextElementSibling ?? (fid === "W09" ? Array.from(r.querySelectorAll<HTMLElement>(".row[style*=\"gap:8px\"]")).find((x) => /^\S+\s*\d{1,2}/.test((x.textContent ?? "").trim())) : null);
        if (dayRow) {
          dayRow.innerHTML = days.map((d) => { const on = iso(d) === day; return `<div data-act="day:${iso(d)}" style="flex:1;border-radius:16px;padding:10px 0;text-align:center;cursor:pointer;${on ? "background:var(--ink);color:var(--canvas)" : "background:var(--surface);box-shadow:inset 0 0 0 1px var(--line)"}"><div class="xs b7" style="opacity:.8">${esc(formatWith(d, locale, { weekday: "short" }))}</div><b style="font-size:20px">${d.getDate()}</b></div>`; }).join("");
          let n = dayRow.nextElementSibling; while (n) { const x = n.nextElementSibling; n.remove(); n = x; }
          if (!gun) { let m = dayRow.parentElement?.nextElementSibling; while (m && (m.classList.contains("slots") || m.matches(".sm.b7.t-m"))) { const x = m.nextElementSibling; m.remove(); m = x; } }
          const g: [string, string[]][] = slots ? [["Səhər", slots.filter((s) => s < "12:00")], ["Gündüz", slots.filter((s) => s >= "12:00" && s < "17:00")], ["Axşam", slots.filter((s) => s >= "17:00")]] : [];
          dayRow.insertAdjacentHTML("afterend", slots === null ? '<div class="sm t-m" style="margin-top:14px">…</div>' : slots.length === 0 ? '<div class="sm t-m b7" style="margin-top:14px">Bu gün üçün boş vaxt yoxdur. Başqa gün seçin.</div>' : g.filter(([, l]) => l.length).map(([t, l]) => `<div class="sm b7 t-m" style="margin:14px 0 0">${t}</div><div class="slots" style="margin-top:8px">${l.map((x) => `<span class="slot${x === pickTime ? " on" : ""}" data-act="slot:${x}" style="cursor:pointer">${x}</span>`).join("")}</div>`).join(""));
        }
      }
      if (step === "review" || fid === "W09") {
        const tk = r.querySelector(".tk");
        if (tk && svc) {
          const t1 = tk.querySelector(".top .row"); if (t1) t1.innerHTML = `<img class="av" src="${esc(logo ?? "")}" alt="" style="width:46px;height:46px"><div><b style="font-size:${desk ? 18 : 16}px">${esc(p.name)}</b><div class="sm t-m b7">${esc([p.city, p.businessAddress].filter(Boolean).join(" · "))}</div></div>`;
          const vs = tk.querySelectorAll(".v"); if (vs[0]) vs[0].textContent = when; if (vs[1]) vs[1].textContent = time ?? "";
          const stf = tk.querySelectorAll(".row.gap12")[1]; if (stf) stf.innerHTML = `<div class="ring"><span style="width:34px;height:34px"><b style="font-size:13px">${esc((staff?.name ?? "?").charAt(0))}</b></span></div><div><b>${esc((multi ? itemStaff : staff?.name) || "İstənilən usta")}</b><div class="xs t-m b7">Usta</div></div>`;
          const rows = Array.from(tk.querySelectorAll<HTMLElement>(".row.sp")); const tot = rows[rows.length - 1];
          // A combo is one heading (its price) with its steps under it, grouped by packageId.
          // The running order of the slot, with the note when the server had to change the order ticked.
          const note = reorder[time ?? ""] ? `<div class="xs t-m b7" style="margin:4px 0 6px">Xidmətlərin ardıcıllığı boş vaxta görə dəyişdirildi</div>` : "";
          const lines = note + sel.map((s) => `<div class="row sp"><span>${esc(s.name)}</span><b>${esc(lineP(s))}</b></div>${s.combo ? stepLines(s).map((x) => `<div class="sm t-m b7" style="padding-left:12px;margin-top:-6px">${esc(x)}</div>`).join("") : ""}`).join("") + adSel.map((a) => `<div class="row sp"><span>${esc(a.name)}</span><b>${esc(price(a.price))}</b></div>`).join("");
          if (tot) { rows.slice(0, -1).forEach((x) => x.remove()); tot.insertAdjacentHTML("beforebegin", lines); tot.innerHTML = `<b style="font-size:18px">Cəmi</b><b style="font-size:22px">${esc(total)}</b>`; }
        }
        const fld = r.querySelector<HTMLElement>("label.fld b.ph");
        if (fld && !fld.querySelector("input")) { fld.innerHTML = `<input data-note value="" placeholder="${esc(fld.textContent ?? "")}" maxlength="300" style="width:100%;background:transparent;font:inherit;color:inherit;border:0;outline:0">`; fld.classList.remove("ph"); }
        // Salon questions of the chosen services: built once per service set (typing keeps its focus), error labels updated each render.
        if (fid === "W10" && tk) {
          const withQ = svcs.filter((s) => s.questions?.length);
          const qKey = withQ.map((s) => `${s.id}:${(s.questions ?? []).map((q) => `${q.text}${q.required ? "!" : ""}`).join("|")}`).join(";");
          let box = r.querySelector<HTMLElement>("[data-qs]");
          if (!withQ.length) box?.remove();
          else if (!box || box.dataset.qs !== qKey) {
            box?.remove();
            tk.insertAdjacentHTML("afterend", `<div data-qs="${esc(qKey)}">${questionsHtml(withQ, answers)}</div>`);
            box = r.querySelector<HTMLElement>("[data-qs]");
          }
          box?.querySelectorAll<HTMLElement>("[data-qerr]").forEach((e) => {
            const k = `${e.dataset.sid}|${e.dataset.q}`; const bad = !!missing[k];
            e.style.display = bad ? "block" : "none";
            const ta = e.parentElement?.querySelector<HTMLTextAreaElement>("textarea"); if (ta) ta.style.borderColor = bad ? "#e83e63" : "var(--line)";
          });
        }
        // The free-cancel rule of the salon, next to the summary (absent when the salon has none).
        if (fid === "W10" && tk) {
          const cw = cancelWindowText(p.cancellationWindowHours);
          const cwEl = r.querySelector<HTMLElement>("[data-cwin]");
          if (cw && !cwEl) tk.insertAdjacentHTML("afterend", `<div data-cwin class="sm" style="margin-top:10px;font-weight:700">${esc(cw)}</div>`);
          if (!cw) cwEl?.remove();
        }
        const you = r.querySelector(".card .row.gap12 > div:last-child"); if (you && !token) you.innerHTML = `<b>Daxil olmamısınız</b><div class="sm t-m">Rezervi təsdiqləmək üçün daxil olun</div>`; else if (you && (name || email)) you.innerHTML = `<b>${esc(name || email || "")}</b>${name ? `<div class="sm t-m">${esc(email ?? "")}</div>` : ""}`;
        if (err) { const c = r.querySelector(".btn-v.w"); if (c && !r.querySelector("[data-err]")) c.insertAdjacentHTML("afterend", `<div data-err class="xs" style="color:#e83e63;margin-top:8px;font-weight:700">${esc(err)}</div>`); }
      }
      if (fid === "W20") {
        const card = r.querySelector<HTMLElement>(".card.row.gap12");
        if (card) { const im = card.querySelector("img"); if (im && logo) im.src = logo; const bb = card.querySelector("b"); if (bb) bb.textContent = `${names} · ${total}`; const sm = card.querySelector(".sm"); if (sm) sm.textContent = [multi ? itemStaff : staff?.name, when && time ? `${when}, ${time}` : ""].filter(Boolean).join(" · "); }
        r.querySelectorAll<HTMLElement>(".xs.t-m.b7").forEach((e) => { if (/^Kod:/.test((e.textContent ?? "").trim())) e.style.display = "none"; });
        r.querySelectorAll<HTMLElement>(".btn").forEach((b) => { const t = (b.textContent ?? "").trim(); if (t === "Yenidən cəhd et") act(b, "retry"); if (t === "Salona zəng et") { if (p.phone) act(b, `call:${p.phone}`); else b.style.display = "none"; } });
      }
      if (fid === "W09") {
        r.querySelectorAll<HTMLElement>(".card.row.gap12").forEach((card) => { const im = card.querySelector("img"); if (im && logo) im.src = logo; const bb = card.querySelector("b"); if (bb) bb.textContent = `${names} · ${total}`; const sm = card.querySelector(".sm"); if (sm) sm.textContent = [multi ? itemStaff : staff?.name, when && time ? `${when}, ${time}` : ""].filter(Boolean).join(" · "); });
        const b = r.querySelector<HTMLElement>(".mdl label.fld b, .sheet label.fld b");
        if (b && !b.querySelector("input")) b.innerHTML = `<input data-mail type="email" autocomplete="email" value="${esc(mail)}" placeholder="name@mail.com" style="width:100%;background:transparent;font:inherit;color:inherit;border:0;outline:0">`;
        r.querySelectorAll(".mdl .btn, .sheet .btn").forEach((x) => { const t = (x.textContent ?? "").trim(); if (t === "Davam et") act(x, "signin"); if (t === "Hesab yarat") act(x, "signup"); });
        r.querySelectorAll(".scrim").forEach((x) => act(x, "closegate"));
      }
      if (step === "done") {
        const ttl = r.querySelector<HTMLElement>(".d1, .ttl"); const lead = ttl?.nextElementSibling;
        if (ttl && pending) ttl.textContent = "Sorğunuz göndərildi";
        if (lead && svc) lead.innerHTML = pending ? "Salon təsdiqləyən kimi xəbər verəcəyik" : `${esc(names)} · ${esc(p.name)}<br>${esc(formatWith(`${date}T${time}`, locale, { weekday: "long", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" }))}`;
        // Lines of the visit: a combo under its own name, its steps listed below it.
        const groupedLines = sel.map((s) => [s.name, ...(s.combo ? stepLines(s) : [])].join(" · ")).map((x) => esc(x)).join("<br>");
        const card = r.querySelector(".card"); const ln = card?.querySelector(".row.gap12"); if (ln && svc) ln.innerHTML = `<img class="av" src="${esc(logo ?? "")}" alt="" style="width:40px;height:40px"><div><b>${esc(p.name)}</b><div class="xs t-m b7">${groupedLines} · ${esc(total)}, salonda</div></div>`;
        r.querySelectorAll(".btn").forEach((b) => { const t = (b.textContent ?? "").trim(); if (t === "Rezervlərimə bax") act(b, "go:/bookings"); if (t === "Kəşfə qayıt") act(b, "go:/"); });
        r.querySelectorAll<HTMLElement>(".xs.b7").forEach((x) => { const t = (x.textContent ?? "").trim(); const c = x.previousElementSibling?.parentElement; if (!c) return; if (t === "Təqvimə əlavə et") act(c, "ics"); if (t === "Yol tarifi") act(c, "route"); if (t === "Dosta göndər") act(c, "share"); });
        r.querySelectorAll<HTMLElement>(".tg").forEach((x) => act(x, "tg"));
      }
    }
  });

  useEffect(() => {
    const click = (e: Event) => {
      const el = (e.target as Element | null)?.closest<HTMLElement>("[data-act]");
      if (!el) return;
      const [a, v] = [el.dataset.act!.split(":")[0], el.dataset.act!.slice(el.dataset.act!.indexOf(":") + 1)];
      if (a === "cat") setCatSel(v);
      else if (a === "svc") setPicks((x) => (x.includes(v) ? x.filter((i) => i !== v) : [...x, v]));
      else if (a === "ad") setAdPick((x) => (x.includes(v) ? x.filter((i) => i !== v) : [...x, v]));
      else if (a === "toTime") { if (picks.length) set({ service: picks.join(","), staff: null, date: null, time: null, ad: null }); }
      else if (a === "toTime2") set({ ad: adPick.join(",") || "-" });
      else if (a === "skipAd") { setAdPick([]); set({ ad: "-" }); }
      else if (a === "staff") { set({ staff: v, time: null }); setPickTime(null); }
      else if (a === "day") { set({ date: v, time: null }); setPickTime(null); }
      else if (a === "slot") setPickTime(v);
      else if (a === "toReview") { if (pickTime) set({ date: day, time: pickTime }); }
      else if (a === "confirm") void confirm();
      else if (a === "back") { if (step === "review") set({ time: null }); else if (step === "time") { if (!multi && addons?.length) set({ ad: null, staff: null, date: null, time: null }); else set({ service: null, ad: null, staff: null, date: null, time: null }); } else if (step === "addons") set({ service: null, ad: null }); else router.push(`/salon/${p.slug ?? p.id}`); }
      else if (a === "close") router.push(`/salon/${p.slug ?? p.id}`);
      else if (a === "closegate") setGate(false);
      else if (a === "retry") { setFailed(false); void confirm(); }
      else if (a === "call") window.location.href = `tel:${v}`;
      else if (a === "signin" || a === "signup") { const m = (document.querySelector("[data-mail]") as HTMLInputElement | null)?.value ?? mail; router.push(`/signin?next=${encodeURIComponent(here)}${a === "signup" ? "&mode=up" : ""}${m ? `&email=${encodeURIComponent(m)}` : ""}`); }
      else if (a === "go") router.push(v);
      else if (a === "ics") { if (token && done && !multi && !svc?.combo) void accountApi.downloadIcs(token, done).catch(() => undefined); else router.push("/bookings"); }
      else if (a === "route") window.open(`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${p.name} ${(p as { address?: string | null }).address ?? ""}`.trim())}`, "_blank", "noopener");
      else if (a === "share") { const u = `${location.origin}/salon/${p.slug ?? p.id}`; if (navigator.share) void navigator.share({ url: u, title: p.name }).catch(() => undefined); else void navigator.clipboard?.writeText(u); }
      else if (a === "tg") { const el = e.target as Element; const t = el.closest(".tg"); t?.classList.toggle("off"); }
    };
    const input = (e: Event) => {
      const t = e.target as HTMLInputElement;
      if (t.matches?.("[data-note]")) setNote(t.value);
      if (t.matches?.("[data-mail]")) setMail(t.value);
      if (t.matches?.("[data-ans]")) {
        const sid = t.dataset.sid ?? "", q = t.dataset.q ?? "";
        setAnswers((a) => ({ ...a, [sid]: { ...(a[sid] ?? {}), [q]: t.value } }));
        setMissing((m) => (m[`${sid}|${q}`] ? { ...m, [`${sid}|${q}`]: false } : m));
      }
    };
    document.addEventListener("click", click); document.addEventListener("input", input);
    return () => { document.removeEventListener("click", click); document.removeEventListener("input", input); };
  }, [failed, picks, adPick, multi, addons, pickTime, day, step, set, confirm, router, p.slug, p.id, here, mail, svc]);

  return <SpecPage plain key={`${fid}`} id={fid} desktop={fd} mobile={fm} />;
}

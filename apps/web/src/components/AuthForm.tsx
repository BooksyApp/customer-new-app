"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";

import { api, ApiError, isVerifyNeeded, wrongAccount, type AuthResponse } from "@/lib/api";
import { accountApi } from "@/lib/api-account";
import { safeNext } from "@/lib/safe-next";
import { useSession } from "@/lib/session";
import { track } from "@/lib/track";
import { esc } from "@/lib/spec/h";
import d16 from "@/spec-html/W16.desktop.html";
import m16 from "@/spec-html/W16.mobile.html";
import d17 from "@/spec-html/W17.desktop.html";
import m17 from "@/spec-html/W17.mobile.html";
import { EmailCodeForm } from "./EmailCodeForm";
import { SpecPage } from "./SpecPage";
import { SoonCard } from "./FlagsRoot";
import { useFeatures } from "@/lib/useFeatures";

/** ?email= prefill: trimmed, only if it looks like an email (never submitted automatically). */
const prefillEmail = (raw: string | null): string => { const e = (raw ?? "").trim(); return e.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e) ? e : ""; };

const own = (el: Element) => (el.textContent ?? "").trim();

/**
 * W16 sign-in / W17 sign-up of the spec (exact frame HTML). The `.fld b` placeholders become real inputs, buttons submit.
 * Email login; returns to ?next= (same-site paths only), e.g. the booking the guest left.
 */
export function AuthForm() {
  const sp = useSearchParams(); const feat = useFeatures();
  const router = useRouter();
  const { signIn } = useSession();
  const [mode, setMode] = useState<"in" | "up">(["up", "register"].includes(sp.get("mode") ?? "") ? "up" : "in");
  const [v, setV] = useState({ email: prefillEmail(sp.get("email")), pw: "", first: "", last: "", phone: "", ref: (sp.get("ref") ?? "").toUpperCase().slice(0, 40) });
  const [err, setErr] = useState(""), [busy, setBusy] = useState(false), [show, setShow] = useState(false);
  const next = safeNext(sp.get("next"), "/");
  // Email OTP: the code step after sign-up, or after signing in to an unverified account.
  useEffect(() => { if (mode === "up") track("signup_started", "up"); }, [mode]);
  const [verify, setVerify] = useState<{ from: "in" | "up"; resendAfter: number; notice?: string } | null>(null);

  /** Signed in: the sign-up's name/phone go onto the profile (sent after the session exists). */
  const finish = async (r: AuthResponse, fromSignup: boolean) => {
    let fullName = r.fullName;
    if (fromSignup && (v.first.trim() || v.last.trim() || v.phone.trim())) { const prof = await accountApi.updateProfile(r.token, { firstName: v.first.trim() || undefined, lastName: v.last.trim() || undefined, phone: v.phone.trim() || undefined }).catch(() => undefined); fullName = prof?.fullName || [v.first.trim(), v.last.trim()].filter(Boolean).join(" ") || fullName; }
    signIn({ ...r, fullName });
    router.replace(next);
  };

  const submit = async () => {
    if (busy) return;
    setBusy(true); setErr("");
    try {
      const r = mode === "in" ? await api.login({ email: v.email.trim(), password: v.pw }) : await api.register({ email: v.email.trim(), password: v.pw, referralCode: v.ref.trim() || undefined });
      if (mode === "up") track("signup_done");
      if (isVerifyNeeded(r)) { setVerify({ from: "up", resendAfter: r.resendAfterSeconds }); return; }
      await finish(r, mode === "up");
    } catch (x) {
      if (x instanceof ApiError && x.code === "EMAIL_NOT_VERIFIED") {
        const d = (x.data ?? {}) as { resendAfterSeconds?: number };
        setVerify({ from: "in", resendAfter: d.resendAfterSeconds ?? 60, notice: "Daxil olmaq üçün əvvəlcə e-poçtunuzu təsdiqləyin." });
        return;
      }
      setErr(wrongAccount(x) ? "Bu e-poçt biznes hesabıdır. Müştəri hesabı ilə daxil olun." : x instanceof ApiError && [400, 401, 403].includes(x.status) ? "E-poçt və ya şifrə yanlışdır." : x instanceof ApiError && x.message ? x.message : "Alınmadı, yenidən cəhd edin.");
    } finally { setBusy(false); }
  };

  useEffect(() => {
    if (verify) return;
    const keys = mode === "in" ? ["email", "pw"] : ["first", "last", "email", "pw", "phone"] as const;
    for (const r of Array.from(document.querySelectorAll<HTMLElement>(`[data-spec="${mode === "in" ? "W16" : "W17"}"]`))) {
      r.querySelectorAll<HTMLElement>("label.fld").forEach((l, i) => {
        const b = l.querySelector("b"); const k = keys[i] as keyof typeof v | undefined; if (!b || !k) return;
        let inp = b.querySelector("input");
        if (!inp) { const ph = b.classList.contains("ph") ? own(b) : ""; b.classList.remove("ph"); b.innerHTML = `<input data-k="${k}" value="" placeholder="${esc(ph)}" style="width:100%;background:transparent;font:inherit;color:inherit;border:0;outline:0">`; inp = b.querySelector("input"); }
        if (inp) { inp.type = k === "pw" && !show ? "password" : k === "email" ? "email" : k === "phone" ? "tel" : "text"; inp.autocomplete = k === "pw" ? (mode === "in" ? "current-password" : "new-password") : k === "email" ? "email" : k === "phone" ? "tel" : k === "first" ? "given-name" : k === "last" ? "family-name" : "off"; if (k === "phone") inp.inputMode = "tel"; if (document.activeElement !== inp && inp.value !== v[k]) inp.value = v[k]; }
      });
      if (mode === "up" && !r.querySelector('[data-k="ref"]')) {
        // Optional referral code: a copy of the last field, prefilled from ?ref=.
        const labels = r.querySelectorAll<HTMLElement>("label.fld"); const last = labels[labels.length - 1];
        const b = last?.querySelector("b");
        if (last && b) {
          const c = last.cloneNode(true) as HTMLElement; c.setAttribute("data-flag", "platform_referral"); c.querySelectorAll("span").forEach((x) => x.remove());
          const cb = c.querySelector("b"); if (cb) { cb.classList.remove("ph"); cb.innerHTML = `<input data-k="ref" value="${esc(v.ref)}" placeholder="Tövsiyə kodu (istəyə görə)" autocomplete="off" autocapitalize="characters" maxlength="40" style="width:100%;background:transparent;font:inherit;color:inherit;border:0;outline:0">`; }
          last.after(c);
        }
      }
      r.querySelectorAll<HTMLElement>(".fld > span").forEach((e) => { e.setAttribute("data-act", "eye"); e.style.cursor = "pointer"; });
      r.querySelectorAll<HTMLElement>(".btn, .vt").forEach((b) => {
        const t = own(b);
        const set = (a: string) => { b.setAttribute("data-act", a); b.style.cursor = "pointer"; };
        if (t === "Daxil ol") set("submit"); else if (t === "Hesab yarat və rezervə qayıt") set("submit"); else if (t === "Hesab yarat") { set(mode === "in" ? "toup" : "submit"); if (mode === "in") b.setAttribute("data-flag", "nosignup"); }
        else if (t === "Şifrəni unutmusunuz?") set("forgot"); else if (t.startsWith("Qonaq")) set("guest");
        if (b.getAttribute("data-act") === "submit") { b.style.opacity = busy ? ".6" : ""; }
      });
      // sign-up frame shows the booking summary only when we came from a booking
      const card = r.querySelector<HTMLElement>(".card.row.gap12"); if (card && mode === "up" && !next.startsWith("/booking")) { (card.parentElement as HTMLElement).style.display = "none"; }
      const old = r.querySelector("[data-err]"); old?.remove();
      if (err) r.querySelector(".btn-v.w")?.insertAdjacentHTML("beforebegin", `<div data-err class="sm" style="color:#e83e63;font-weight:700;margin-bottom:10px">${esc(err)}</div>`);
    }
  });
  useEffect(() => {
    if (verify) return;
    const click = (e: Event) => {
      const el = (e.target as Element | null)?.closest<HTMLElement>("[data-act]"); if (!el) return;
      const a = el.dataset.act;
      if (a === "submit") void submit(); else if (a === "toup") setMode("up"); else if (a === "forgot") router.push("/forgot-password"); else if (a === "guest") router.push(next === "/" || next.startsWith("/booking") ? "/" : next); else if (a === "eye") setShow((s) => !s);
    };
    const input = (e: Event) => { const t = e.target as HTMLInputElement; const k = t.dataset?.k; if (k) setV((x) => ({ ...x, [k]: t.value })); };
    const key = (e: KeyboardEvent) => { if (e.key === "Enter" && (e.target as HTMLElement).tagName === "INPUT") void submit(); };
    document.addEventListener("click", click); document.addEventListener("input", input); document.addEventListener("keydown", key);
    return () => { document.removeEventListener("click", click); document.removeEventListener("input", input); document.removeEventListener("keydown", key); };
  });
  if (verify) {
    return <EmailCodeForm email={v.email.trim()} mode="verify" resendAfter={verify.resendAfter} notice={verify.notice}
      onDone={(r) => finish(r, verify.from === "up")} onChangeEmail={() => { setVerify(null); setMode(verify.from); }} />;
  }
  if (mode === "up" && feat && !feat.customerSignupsOpen) return <SoonCard title="Qeydiyyat müvəqqəti bağlıdır" text="Mövcud hesabla daxil ola bilərsiniz."><button type="button" onClick={() => setMode("in")} className="h-11 rounded-full bg-violet px-6 font-bold text-white">Daxil ol</button></SoonCard>;
  return mode === "in" ? <SpecPage plain key="in" id="W16" desktop={d16} mobile={m16} /> : <SpecPage plain key="up" id="W17" desktop={d17} mobile={m17} />;
}

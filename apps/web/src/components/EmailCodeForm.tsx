"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";

import { api, ApiError, type AuthResponse } from "@/lib/api";

/**
 * Email OTP step: six boxes over one real input (autocomplete="one-time-code", so browser /
 * OS code autofill and a paste of "123 456" both work), resend with a countdown, "E-poçtu dəyiş".
 * `verify` = the sign-up code → session; `reset` = code + new password → session.
 */
export function EmailCodeForm({ email, mode, resendAfter, onDone, onChangeEmail, notice }: {
  email: string; mode: "verify" | "reset"; resendAfter: number;
  onDone: (r: AuthResponse) => void | Promise<void>; onChangeEmail: () => void; notice?: string;
}) {
  const [code, setCode] = useState(""), [pw, setPw] = useState(""), [show, setShow] = useState(false);
  const [err, setErr] = useState(""), [info, setInfo] = useState(notice ?? ""), [busy, setBusy] = useState(false);
  const [until, setUntil] = useState(() => Date.now() + resendAfter * 1000), [now, setNow] = useState(Date.now());
  const inp = useRef<HTMLInputElement>(null);
  const [focus, setFocus] = useState(false);
  const wait = Math.max(0, Math.ceil((until - now) / 1000));
  useEffect(() => { if (wait <= 0) return; const t = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(t); }, [wait]);
  useEffect(() => { inp.current?.focus(); }, []);

  const fail = (x: unknown) => {
    if (!(x instanceof ApiError) || x.status >= 500) { setErr("Bağlantı alınmadı. Yenidən cəhd edin."); return; }
    const d = (x.data ?? {}) as { attemptsLeft?: number; retryAfterSeconds?: number };
    if (x.code === "OTP_INVALID") setErr(`Kod səhvdir. ${d.attemptsLeft ?? ""} cəhd qaldı.`);
    else if (x.code === "OTP_EXPIRED") setErr("Kodun vaxtı bitib. Yeni kod istəyin.");
    else if (x.code === "OTP_TOO_MANY_ATTEMPTS") setErr("Çox səhv cəhd oldu. Yeni kod istəyin.");
    else if (x.code === "OTP_RESEND_COOLDOWN") { setUntil(Date.now() + (d.retryAfterSeconds ?? 60) * 1000); setNow(Date.now()); }
    else if (mode === "reset" && x.status === 400) setErr("Şifrə ən azı 8 simvol olmalıdır.");
    else setErr("Alınmadı, yenidən cəhd edin.");
  };
  const submit = async (c = code) => {
    if (busy) return;
    setInfo("");
    if (c.length !== 6) { setErr("6 rəqəmli kodu daxil edin."); return; }
    if (mode === "reset" && (pw.length < 8 || pw.length > 128)) { setErr("Şifrə 8–128 simvol olmalıdır."); return; }
    setBusy(true); setErr("");
    try {
      if (mode === "reset") { await api.resetPasswordWithCode(email, c, pw); await onDone(await api.login({ email, password: pw })); }
      else await onDone(await api.verifyEmail(email, c));
    } catch (x) { fail(x); } finally { setBusy(false); }
  };
  const resend = async () => {
    if (busy || wait > 0) return;
    setBusy(true); setErr(""); setInfo("");
    try {
      const after = mode === "reset" ? await api.forgotPasswordCode(email) : await api.resendEmailCode(email);
      setCode(""); setUntil(Date.now() + after * 1000); setNow(Date.now()); setInfo("Yeni kod göndərildi."); inp.current?.focus();
    } catch (x) { fail(x); } finally { setBusy(false); }
  };
  const onInput = (raw: string) => {
    const d = raw.replace(/\D/g, "").slice(0, 6);
    setCode(d); if (err) setErr("");
    if (d.length === 6 && mode === "verify") void submit(d);
  };

  return (
    <main className="min-h-[70vh] bg-canvas px-4 py-10 sm:py-16">
      <div className="mx-auto w-full max-w-[440px] rounded-card bg-surface p-6 shadow-card sm:p-8">
        <h1 className="text-[26px] font-extrabold tracking-tight text-ink">{mode === "reset" ? "Yeni şifrə təyin edin" : "E-poçtunuzu təsdiqləyin"}</h1>
        <p className="mt-2 text-[15px] leading-6 text-muted">
          {mode === "reset" ? <>Şifrəni yeniləmək üçün <b className="text-ink">{email}</b> ünvanına göndərdiyimiz kodu və yeni şifrəni daxil edin.</>
            : <><b className="text-ink">{email}</b> ünvanına 6 rəqəmli kod göndərdik. Kodu aşağıya daxil edin.</>}
        </p>
        <form className="mt-6 space-y-4" onSubmit={(e) => { e.preventDefault(); void submit(); }}>
          <div className="relative" onClick={() => inp.current?.focus()}>
            <div className="flex justify-between gap-2" aria-hidden>
              {Array.from({ length: 6 }).map((_, i) => {
                const active = focus && (i === code.length || (i === 5 && code.length === 6));
                return (
                  <div key={i} className={`flex h-14 flex-1 items-center justify-center rounded-[14px] border bg-surface text-2xl font-extrabold text-ink sm:h-16 ${err ? "border-gink" : active ? "border-violet ring-2 ring-vsoft" : "border-line"}`}>
                    {code[i] ?? ""}
                  </div>
                );
              })}
            </div>
            <input
              ref={inp} value={code} onChange={(e) => onInput(e.target.value)} onFocus={() => setFocus(true)} onBlur={() => setFocus(false)}
              name="one-time-code" autoComplete="one-time-code" inputMode="numeric" pattern="[0-9]*" maxLength={12} aria-label="6 rəqəmli kod"
              className="absolute inset-0 h-full w-full cursor-text opacity-[0.01] caret-transparent"
            />
          </div>
          {mode === "reset" && (
            <label className="flex h-[54px] items-center gap-2 rounded-2xl border border-line bg-surface px-4">
              <input type={show ? "text" : "password"} value={pw} onChange={(e) => { setPw(e.target.value); if (err) setErr(""); }} autoComplete="new-password" placeholder="Yeni şifrə (ən azı 8 simvol)"
                className="min-w-0 flex-1 bg-transparent text-[15px] text-ink outline-none placeholder:text-ink3" />
              <button type="button" onClick={() => setShow((s) => !s)} className="text-sm font-bold text-vtext">{show ? "Gizlət" : "Göstər"}</button>
            </label>
          )}
          {err && <p role="alert" className="text-sm font-bold text-gink">{err}</p>}
          {info && !err && <p className="text-sm text-ok">{info}</p>}
          <button type="submit" disabled={busy} className="h-[54px] w-full rounded-2xl bg-violet text-[16px] font-bold text-white disabled:opacity-60">
            {busy ? "…" : mode === "reset" ? "Şifrəni yenilə" : "Təsdiqlə"}
          </button>
        </form>
        <div className="mt-4 space-y-2 text-center text-sm">
          <button type="button" onClick={resend} disabled={wait > 0 || busy} className={wait > 0 ? "text-muted" : "font-bold text-vtext"}>
            {wait > 0 ? `Yeni kodu ${wait} saniyədən sonra istəyə bilərsiniz` : "Kodu yenidən göndər"}
          </button>
          <p className="text-muted">Məktub gəlmədisə, «Spam» qovluğunu yoxlayın.</p>
          <button type="button" onClick={onChangeEmail} className="font-bold text-vtext">E-poçtu dəyiş</button>
          {mode === "reset" && <p><Link href="/signin" className="text-muted underline">Daxil olmağa qayıt</Link></p>}
        </div>
      </div>
    </main>
  );
}

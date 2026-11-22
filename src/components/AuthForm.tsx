"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { useState } from "react";

import { api, ApiError, wrongAccount } from "@/lib/api";
import { safeNext } from "@/lib/safe-next";
import { useSession } from "@/lib/session";

/** Email sign-in / sign-up. Returns to ?next= (same-site paths only), e.g. the booking the guest left. */
export function AuthForm() {
  const t = useTranslations("n.auth");
  const sp = useSearchParams();
  const router = useRouter();
  const { signIn } = useSession();
  const [mode, setMode] = useState<"in" | "up">(sp.get("mode") === "up" ? "up" : "in");
  const [email, setEmail] = useState(""), [pw, setPw] = useState(""), [err, setErr] = useState(""), [busy, setBusy] = useState(false);
  const next = safeNext(sp.get("next"), "/");
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true); setErr("");
    try {
      const r = mode === "in" ? await api.login({ email: email.trim(), password: pw }) : await api.register({ email: email.trim(), password: pw });
      signIn(r);
      router.replace(next);
    } catch (x) {
      setErr(wrongAccount(x) ? t("wrongAccount") : x instanceof ApiError && x.status === 401 ? t("badLogin") : x instanceof ApiError && x.message ? x.message : t("failed"));
    } finally { setBusy(false); }
  };
  const field = "h-[52px] w-full rounded-2xl bg-surface px-4 text-[16px] shadow-[inset_0_0_0_1px_var(--line)] outline-none focus:shadow-[inset_0_0_0_2px_var(--violet)]";
  return (
    <div className="wrap flex min-h-[70dvh] max-w-md flex-col justify-center py-10">
      <h1 className="h1 !text-[30px]">{mode === "in" ? t("inTitle") : t("upTitle")}</h1>
      <p className="sub mt-1">{next.startsWith("/booking") ? t("keepBooking") : t("sub")}</p>
      <form onSubmit={submit} className="mt-6 space-y-3">
        <label className="block"><span className="mb-1 block text-[13px] font-bold text-muted">{t("email")}</span><input type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} className={field} /></label>
        <label className="block"><span className="mb-1 block text-[13px] font-bold text-muted">{t("password")}</span><input type="password" required minLength={mode === "up" ? 8 : 1} autoComplete={mode === "in" ? "current-password" : "new-password"} value={pw} onChange={(e) => setPw(e.target.value)} className={field} /></label>
        {err && <p role="alert" className="rounded-2xl bg-gsoft p-3.5 text-[14px] font-bold text-gink">{err}</p>}
        <button disabled={busy} className="h-[52px] w-full rounded-full bg-violet text-[16px] font-bold text-white shadow-cta disabled:opacity-60">{mode === "in" ? t("inCta") : t("upCta")}</button>
      </form>
      {mode === "in" && <Link href="/forgot-password" className="mt-4 text-center text-[14px] font-bold text-vtext">{t("forgot")}</Link>}
      <p className="mt-6 text-center text-[14px] text-muted">{mode === "in" ? t("noAccount") : t("haveAccount")} <button type="button" onClick={() => { setMode(mode === "in" ? "up" : "in"); setErr(""); }} className="font-bold text-vtext">{mode === "in" ? t("upLink") : t("inLink")}</button></p>
      {mode === "up" && <p className="mt-3 text-center text-[12px] text-muted">{t("terms")}</p>}
    </div>
  );
}

"use client";

import Link from "next/link";
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";

import { api } from "@/lib/api";

/** W18: one field, one button; after sending it says what to do and when you can resend. */
export function ForgotForm() {
  const t = useTranslations("n.auth");
  const [email, setEmail] = useState(""), [sent, setSent] = useState(false), [wait, setWait] = useState(0), [busy, setBusy] = useState(false);
  useEffect(() => { if (wait <= 0) return; const i = setTimeout(() => setWait(wait - 1), 1000); return () => clearTimeout(i); }, [wait]);
  const send = async (e?: React.FormEvent) => {
    e?.preventDefault(); setBusy(true);
    await api.forgotPassword(email.trim()).catch(() => undefined); // never reveal whether the address exists
    setSent(true); setWait(60); setBusy(false);
  };
  return (
    <div className="wrap flex min-h-[65dvh] max-w-md flex-col justify-center py-10">
      <h1 className="h1 !text-[30px]">{t("forgotTitle")}</h1>
      {sent ? (
        <div role="status" className="mt-5"><p className="rounded-2xl bg-oksoft p-4 font-bold text-ok">{t("forgotSent", { email })}</p><p className="sub mt-3">{t("forgotHint")}</p>
          <button disabled={wait > 0 || busy} onClick={() => send()} className="mt-4 h-12 w-full rounded-full bg-surface font-bold shadow-[inset_0_0_0_1px_var(--line)] disabled:opacity-50">{wait > 0 ? t("resendIn", { n: wait }) : t("resend")}</button></div>
      ) : (
        <form onSubmit={send} className="mt-5 space-y-3"><p className="sub">{t("forgotSub")}</p>
          <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} aria-label={t("email")} placeholder={t("email")} autoComplete="email" className="h-[52px] w-full rounded-2xl bg-surface px-4 text-[16px] shadow-[inset_0_0_0_1px_var(--line)] outline-none focus:shadow-[inset_0_0_0_2px_var(--violet)]" />
          <button disabled={busy} className="h-[52px] w-full rounded-full bg-violet text-[16px] font-bold text-white shadow-cta">{t("forgotCta")}</button></form>
      )}
      <Link href="/signin" className="mt-6 text-center text-[14px] font-bold text-vtext">{t("inCta")}</Link>
    </div>
  );
}

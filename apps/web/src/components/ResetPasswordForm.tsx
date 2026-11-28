"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { useState } from "react";

import { api, ApiError } from "@/lib/api";
import { hubHref } from "@/lib/hub";

const field = "mt-2 h-12 w-full rounded-2xl border border-lineStrong bg-surface px-4 text-[15px] text-ink outline-none focus:border-violet";

/** The reset email's link lands here: ?token= is the one-time token the API issued. */
export function ResetPasswordForm() {
  const t = useTranslations("auth");
  const token = useSearchParams().get("token") ?? "";
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState("");

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    if (password.length < 8) return setError(t("errPasswordMin"));
    if (password !== confirm) return setError(t("errMismatch"));
    setBusy(true);
    try {
      await api.resetPassword(token, password);
      setDone(true);
    } catch (err) {
      // The API answers 400 for an invalid, expired or used link (its message is English): say it in the visitor's language.
      setError(err instanceof ApiError && err.status === 400 ? t("resetLinkFailed")
        : err instanceof Error ? err.message : t("resetLinkFailed"));
    } finally {
      setBusy(false);
    }
  };

  if (!token) {
    return (
      <p className="mt-3 leading-relaxed text-muted">
        {t("linkIncomplete")}{" "}
        <Link href="/forgot-password" className="font-semibold text-violet">{t("askNewOne")}</Link>.
      </p>
    );
  }

  if (done) {
    return (
      <>
        <p className="mt-3 leading-relaxed text-muted">{t("passwordChanged")}</p>
        <div className="mt-6 flex flex-wrap gap-3">
          <Link href="/signin" className="rounded-full bg-violet px-6 py-3 text-sm font-bold text-white shadow-cta hover:brightness-110">
            {t("signInToBook")}
          </Link>
          {/* Salon owners and their team use the same account in the salon manager. */}
          <a href={hubHref("/login")} className="rounded-full border border-lineStrong bg-surface px-6 py-3 text-sm font-bold hover:bg-fill">
            {t("openManager")}
          </a>
        </div>
      </>
    );
  }

  return (
    <form onSubmit={submit} noValidate className="mt-6 space-y-5">
      <label className="block text-[14px] font-semibold text-ink">
        {t("newPassword")}
        <input type="password" autoComplete="new-password" maxLength={128} required value={password}
          onChange={(e) => setPassword(e.target.value)} aria-invalid={Boolean(error)} className={field} />
        <span className="mt-1 block text-[13px] font-normal text-muted">{t("ruleMin8")}</span>
      </label>
      <label className="block text-[14px] font-semibold text-ink">
        {t("repeatPassword")}
        <input type="password" autoComplete="new-password" maxLength={128} required value={confirm}
          onChange={(e) => setConfirm(e.target.value)} aria-invalid={Boolean(error)} className={field} />
      </label>
      {error && (
        <div role="alert">
          <p className="text-[14px] font-semibold text-red-600">{error}</p>
          <Link href="/forgot-password" className="mt-1 inline-block text-sm font-semibold text-violet">{t("getNewLink")}</Link>
        </div>
      )}
      <button disabled={busy} aria-busy={busy}
        className="inline-flex h-12 w-full items-center justify-center rounded-full bg-violet text-[15px] font-bold text-white shadow-cta hover:brightness-110 disabled:opacity-50">
        {busy ? t("saving") : t("setNewPassword")}
      </button>
    </form>
  );
}

"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { useState } from "react";

import { api } from "@/lib/api";

/**
 * The unsubscribe link in an offers email. Opening it changes nothing (mail scanners open links);
 * one tap on the button sends the signed token (?t=) and records the opt-out.
 */
export function UnsubscribeForm() {
  const t = useTranslations("unsubscribe");
  const token = useSearchParams().get("t") ?? "";
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState(!token);

  const submit = async () => {
    setError(false);
    setBusy(true);
    try {
      await api.unsubscribe(token);
      setDone(true);
    } catch {
      setError(true);
    } finally {
      setBusy(false);
    }
  };

  if (done) {
    return (
      <>
        <p className="mt-3 leading-relaxed text-muted">{t("done")}</p>
        <Link href="/" className="mt-6 inline-block rounded-full border border-lineStrong bg-surface px-6 py-3 text-sm font-bold hover:bg-fill">
          {t("home")}
        </Link>
      </>
    );
  }

  return (
    <div className="mt-3">
      {error ? (
        <p role="alert" className="font-semibold text-red-600">{t("failed")}</p>
      ) : (
        <p className="leading-relaxed text-muted">{t("ask")}</p>
      )}
      {token && (
        <button type="button" onClick={submit} disabled={busy} aria-busy={busy}
          className="mt-6 inline-flex h-12 items-center justify-center rounded-full bg-violet px-7 text-[15px] font-bold text-white shadow-cta hover:brightness-110 disabled:opacity-50">
          {busy ? t("busy") : t("button")}
        </button>
      )}
    </div>
  );
}

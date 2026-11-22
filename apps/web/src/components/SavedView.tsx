"use client";

import { useLocale, useTranslations } from "next-intl";
import { useEffect, useState } from "react";

import { api, type PublicSalon } from "@/lib/api";
import { useSession } from "@/lib/session";
import { SalonCard } from "./SalonCard";
import { SignInGate } from "./SignInGate";

export function SavedView() {
  const t = useTranslations("n.me");
  const tc = useTranslations("n.common");
  const locale = useLocale();
  const { token, ready } = useSession();
  const [rows, setRows] = useState<PublicSalon[] | null>(null);
  useEffect(() => {
    if (!token) return;
    Promise.all([api.savedSalons(token), api.salons()]).then(([ids, all]) => setRows(all.filter((s) => ids.map(String).includes(String(s.id))))).catch(() => setRows([]));
  }, [token]);
  if (!ready) return null;
  if (!token) return <SignInGate title={t("saved")} body={t("gateBody")} />;
  return (
    <div className="wrap py-5 md:py-8"><h1 className="h1">{t("saved")}</h1>
      <div className="mt-6 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 [&>a]:w-full">{rows?.map((s) => <SalonCard key={s.id} salon={s} locale={locale} saved />)}</div>
      {rows?.length === 0 && <p className="mt-8 rounded-card bg-fill p-10 text-center text-muted">{tc("empty")}</p>}
    </div>
  );
}

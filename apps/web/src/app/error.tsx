"use client";

import { useTranslations } from "next-intl";

/** W20: what happened, what to do; the booking choice lives in the URL, so it is not lost. */
export default function Error({ reset }: { error: Error; reset: () => void }) {
  const t = useTranslations("n.states");
  return (
    <div className="wrap flex min-h-[60dvh] flex-col items-center justify-center py-12 text-center">
      <h1 className="h2">{t("errTitle")}</h1><p className="sub mt-2 max-w-sm">{t("errBody")}</p>
      <button onClick={reset} className="mt-6 h-12 rounded-full bg-violet px-8 font-bold text-white shadow-cta">{t("retry")}</button>
    </div>
  );
}

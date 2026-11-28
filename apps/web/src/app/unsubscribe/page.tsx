import { getTranslations } from "next-intl/server";
import { Suspense } from "react";

import { UnsubscribeForm } from "@/components/UnsubscribeForm";

export async function generateMetadata() {
  const t = await getTranslations("unsubscribe");
  return { title: t("title"), robots: { index: false } };
}

export default async function UnsubscribePage() {
  const t = await getTranslations("unsubscribe");
  return (
    <div className="wrap max-w-md py-10 md:py-16">
      <h1 className="text-[32px] font-extrabold leading-[1.05] text-ink md:text-[36px]">{t("title")}</h1>
      <Suspense>
        <UnsubscribeForm />
      </Suspense>
    </div>
  );
}

import { getTranslations } from "next-intl/server";
import { Suspense } from "react";

import { ResetPasswordForm } from "@/components/ResetPasswordForm";

export async function generateMetadata() {
  const t = await getTranslations("auth");
  return { title: t("chooseNewPassword"), robots: { index: false } };
}

export default async function ResetPasswordPage() {
  const t = await getTranslations("auth");
  return (
    <div className="wrap max-w-md py-10 md:py-16">
      <h1 className="text-[32px] font-extrabold leading-[1.05] text-ink md:text-[36px]">{t("chooseNewPassword")}</h1>
      <Suspense>
        <ResetPasswordForm />
      </Suspense>
    </div>
  );
}

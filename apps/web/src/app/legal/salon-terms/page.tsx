import { getLocale, getTranslations } from "next-intl/server";
import Link from "next/link";

import { apiBase } from "@/lib/api";
import { apiFetch } from "@/lib/apiFetch";

export async function generateMetadata() {
  const t = await getTranslations("legal");
  return { title: t("salonTermsTitle") };
}

async function supportEmail(): Promise<string> {
  try {
    const res = await apiFetch(`${apiBase()}/api/public/platform`, { next: { revalidate: 300 } });
    return res.ok ? String(((await res.json()) as { supportEmail?: string }).supportEmail ?? "").trim() : "";
  } catch { return ""; }
}

/**
 * Salon (B2B) terms. PLACEHOLDER until the lawyer has read the draft (business/legal/salon-terms-az-draft.md):
 * the text is not published here yet, the page says so and points to the customer terms.
 */
export default async function SalonTermsPage() {
  const t = await getTranslations("legal");
  const locale = await getLocale();
  const email = await supportEmail();
  return (
    <div className="wrap max-w-2xl py-8 md:py-12">
      <h1 className="h1">{t("salonTermsTitle")}</h1>
      <p className="mt-6 rounded-2xl bg-fill p-4 text-[15px] leading-relaxed text-muted">{t("salonTermsPending")}</p>
      <p className="mt-10 border-t border-line pt-6 text-[14px] text-muted">
        {email && <>{t("questions")} <a href={`mailto:${email}`} className="font-bold text-ink">{email}</a>. </>}
        <Link href="/legal/terms" className="font-bold text-ink">{t("terms")}</Link>
        {locale ? null : null}
      </p>
    </div>
  );
}

import { getLocale, getTranslations } from "next-intl/server";
import Link from "next/link";
import { notFound } from "next/navigation";

import { apiBase } from "@/lib/api";
import { legalBody, TERMS_UPDATED_BY_LOCALE, withSupportEmail, type LegalKind } from "@/lib/legal";
import { apiFetch } from "@/lib/apiFetch";

const KINDS: LegalKind[] = ["terms", "privacy", "cookies"];

async function supportEmail(): Promise<string> {
  try {
    const res = await apiFetch(`${apiBase()}/api/public/platform`, { next: { revalidate: 300 } });
    return res.ok ? String(((await res.json()) as { supportEmail?: string }).supportEmail ?? "").trim() : "";
  } catch { return ""; }
}

export async function generateMetadata({ params }: { params: Promise<{ doc: string }> }) {
  const { doc } = await params;
  if (!KINDS.includes(doc as LegalKind)) return {};
  const t = await getTranslations("legal");
  return { title: t(`${doc}Title` as "termsTitle") };
}

/** Terms, privacy and cookie text of the site (the footer's «Hüquqi» links). Azerbaijani applies; en/ru are translations. */
export default async function LegalPage({ params }: { params: Promise<{ doc: string }> }) {
  const { doc } = await params;
  if (!KINDS.includes(doc as LegalKind)) notFound();
  const kind = doc as LegalKind;
  const t = await getTranslations("legal");
  const locale = await getLocale();
  const email = await supportEmail();
  const blocks = withSupportEmail(legalBody(kind, locale), email).split("\n\n");
  return (
    <div className="wrap max-w-2xl py-8 md:py-12">
      <h1 className="h1">{t(`${kind}Title` as "termsTitle")}</h1>
      <p className="sub mt-2">{t("lastUpdated", { date: TERMS_UPDATED_BY_LOCALE[locale] ?? TERMS_UPDATED_BY_LOCALE.en })}</p>
      <p className="mt-6 rounded-2xl bg-fill p-4 text-[14px] text-muted">{t("reviewNotice")}{locale !== "az" ? ` ${t("translationNotice")}` : ""}</p>
      <article className="mt-6">
        {blocks.map((b, i) => b.startsWith("**")
          ? <h2 key={i} className="mb-3 mt-8 text-[20px] font-bold">{b.replace(/\*\*/g, "")}</h2>
          : <p key={i} className="mb-4 whitespace-pre-line leading-relaxed">{b}</p>)}
      </article>
      <p className="mt-10 border-t border-line pt-6 text-[14px] text-muted">
        {email && <>{t("questions")} <a href={`mailto:${email}`} className="font-bold text-ink">{email}</a>. </>}
        <Link href="/legal/terms" className="font-bold text-ink">{t("terms")}</Link> · <Link href="/legal/privacy" className="font-bold text-ink">{t("privacy")}</Link> · <Link href="/legal/cookies" className="font-bold text-ink">{t("cookies")}</Link> · <Link href="/delete-account" className="font-bold text-ink">{({ az: "Hesabın silinməsi", ru: "Удаление аккаунта" } as Record<string, string>)[locale] ?? "Account deletion"}</Link>
      </p>
      <p className="mt-3 text-[12.5px] leading-relaxed text-muted">
        {({ az: "Məlumat mənbələri: ", ru: "Источники данных: ", en: "Data sources: " } as Record<string, string>)[locale] ?? "Data sources: "}
        <a href="https://db-ip.com" target="_blank" rel="noopener noreferrer" className="font-semibold underline-offset-2 hover:underline">IP Geolocation by DB-IP</a>
        {" · "}
        {({ az: "xəritə: © OpenStreetMap iştirakçıları, OpenFreeMap", ru: "карта: © участники OpenStreetMap, OpenFreeMap", en: "map: © OpenStreetMap contributors, OpenFreeMap" } as Record<string, string>)[locale] ?? "map: © OpenStreetMap contributors, OpenFreeMap"}
      </p>
    </div>
  );
}

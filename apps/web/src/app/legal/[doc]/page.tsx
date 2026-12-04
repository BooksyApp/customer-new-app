import { getLocale, getTranslations } from "next-intl/server";
import Link from "next/link";
import { notFound } from "next/navigation";

import { apiBase } from "@/lib/api";
import { legalBody, TERMS_UPDATED_BY_LOCALE, withSupportEmail, type LegalKind } from "@/lib/legal";
import { apiFetch } from "@/lib/apiFetch";
import { MobileTopBar } from "@/components/MobileTopBar";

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
  const raw = withSupportEmail(legalBody(kind, locale), email).split("\n\n");
  // Sections start at a **heading**; blocks of "- " lines are lists, "NAME — text" items get a name chip.
  type Sec = { title: string | null; blocks: string[] };
  const sections: Sec[] = [];
  for (const b of raw) {
    if (b.startsWith("**")) sections.push({ title: b.replace(/\*\*/g, ""), blocks: [] });
    else { if (!sections.length) sections.push({ title: null, blocks: [] }); sections[sections.length - 1].blocks.push(b); }
  }
  return (
    <div className="wrap max-w-3xl scroll-smooth py-8 md:py-12">
      <MobileTopBar />
      <p className="text-[12px] font-extrabold uppercase tracking-wider text-vtext">booqi · {t("lastUpdated", { date: TERMS_UPDATED_BY_LOCALE[locale] ?? TERMS_UPDATED_BY_LOCALE.en })}</p>
      <h1 className="h1 mt-2">{t(`${kind}Title` as "termsTitle")}</h1>
      <p className="mt-5 rounded-2xl border border-line bg-surface px-4 py-3 text-[13.5px] leading-snug text-muted">{t("reviewNotice")}{locale !== "az" ? ` ${t("translationNotice")}` : ""}</p>
      {sections.filter((x) => x.title).length > 2 && (
        <nav aria-label="Sections" className="no-bar -mx-4 mt-5 flex gap-2 overflow-x-auto px-4 md:mx-0 md:flex-wrap md:px-0">
          {sections.map((x, i) => x.title && (
            <a key={i} href={`#sec-${i}`} className="shrink-0 rounded-full border border-line bg-surface px-3.5 py-2 text-[13px] font-bold text-ink transition hover:bg-fill">{x.title.replace(/^\d+\.\s*/, "")}</a>
          ))}
        </nav>
      )}
      <article className="mt-4">
        {sections.map((sec, i) => (
          <section key={i} id={`sec-${i}`} className={`scroll-mt-24 ${i === 0 && sec.title ? "mt-6 rounded-[24px] bg-vsoft p-5 md:p-6" : "mt-9"}`}>
            {sec.title && <h2 className="text-[20px] font-extrabold tracking-[-0.01em] text-ink">{sec.title}</h2>}
            {sec.blocks.map((b, j) => {
              const lines = b.split("\n");
              if (lines.every((l) => l.startsWith("- "))) {
                return (
                  <ul key={j} className="mt-4 space-y-2.5">
                    {lines.map((l, k) => {
                      const text = l.slice(2);
                      const m = text.match(/^(.{1,60}?) — (.+)$/);
                      return m ? (
                        <li key={k} className="rounded-2xl border border-line bg-surface px-4 py-3">
                          <code className="rounded-lg bg-vsoft px-2 py-0.5 text-[13px] font-bold text-vtext">{m[1]}</code>
                          <span className="mt-1.5 block text-[14.5px] leading-relaxed text-ink/80">{m[2]}</span>
                        </li>
                      ) : (
                        <li key={k} className="flex gap-3 text-[15px] leading-relaxed text-ink/90"><span aria-hidden className="mt-[9px] h-1.5 w-1.5 shrink-0 rounded-full bg-violet" /><span>{text}</span></li>
                      );
                    })}
                  </ul>
                );
              }
              return <p key={j} className="mt-3 whitespace-pre-line text-[15.5px] leading-[1.75] text-ink/90">{b}</p>;
            })}
          </section>
        ))}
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

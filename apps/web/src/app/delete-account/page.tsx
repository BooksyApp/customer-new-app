import type { Metadata } from "next";
import { getLocale } from "next-intl/server";
import Link from "next/link";

import { apiBase } from "@/lib/api";
import { apiFetch } from "@/lib/apiFetch";

/**
 * Public "how to delete your booqi account" page (Google Play's account-deletion URL).
 * Retention lines mirror /legal/privacy §6 — change them only together with the privacy policy.
 */

type Lang = "az" | "en" | "ru";
const LANGS: Lang[] = ["az", "en", "ru"];

async function supportEmail(): Promise<string> {
  try {
    const res = await apiFetch(`${apiBase()}/api/public/platform`, { next: { revalidate: 300 } });
    return res.ok ? String(((await res.json()) as { supportEmail?: string }).supportEmail ?? "").trim() : "";
  } catch { return ""; }
}

type Copy = {
  title: string; intro: string;
  appH: string; appSteps: string[];
  webH: string; webSteps: string[]; webCta: string;
  mailH: string; mailBody: string; mailSubject: string; mailNoEmail: string; mailNoEmailLink: string;
  bizH: string; bizBody: string; bizPath: string;
  dataH: string; deleted: string[]; keptH: string; kept: string[]; privacyLink: string;
};

const COPY: Record<Lang, Copy> = {
  az: {
    title: "booqi hesabını necə silmək olar",
    intro: "booqi hesabınızı istənilən vaxt özünüz silə bilərsiniz — tətbiqdə, saytda və ya dəstəyə yazmaqla. Silinmə geri qaytarılmır.",
    appH: "booqi tətbiqində",
    appSteps: ["booqi tətbiqini açın və hesabınıza daxil olun.", "Aşağıdakı menyudan «Mən» bölməsinə keçin.", "«Ayarlar» → «Hesabı sil» seçin.", "Şifrənizi yazıb silinməni təsdiqləyin."],
    webH: "Saytda",
    webSteps: ["getbooqi.tech saytında hesabınıza daxil olun.", "«Mən» → «Ayarlar» səhifəsini açın.", "«Hesabı sil» seçin, şifrənizi yazıb təsdiqləyin."],
    webCta: "Ayarlara keç",
    mailH: "E-poçtla",
    mailBody: "Tətbiqə və ya sayta daxil ola bilmirsinizsə, hesabdakı e-poçt ünvanından bizə yazın və hesabın silinməsini istəyin:",
    mailSubject: "Hesabın silinməsi",
    mailNoEmail: "Tətbiqə və ya sayta daxil ola bilmirsinizsə, dəstək səhifəsindən bizə yazın:",
    mailNoEmailLink: "Kömək mərkəzi",
    bizH: "Biznes (salon) hesabı",
    bizBody: "Salon sahibi və komanda hesabları booqi Business tətbiqindən silinir:",
    bizPath: "«Daha çox» → «Ayarlar» → «Hesabı sil»",
    dataH: "Nə silinir, nə qalır",
    deleted: ["Hesab məlumatlarınız (ad, e-poçt, telefon, şifrə) yalnız hesab açıq olduğu müddətdə saxlanılır və hesabla birlikdə silinir."],
    keptH: "Məxfilik siyasətinə görə bəzi məlumatlar qala bilər:",
    kept: [
      "Rezerv qeydləri salonun iş qeydi kimi qalır, lakin booqi hesabınızla əlaqəsi kəsilir.",
      "Salonun müştəri qeydi — salon onu saxladığı müddətdə, yaxud Siz «Bütün salonlardakı məlumatlarımı sil» sorğusu verənə qədər. Bu zaman ad, telefon, e-poçt və qeydlər silinir; qanunla saxlanmalı olan qeydlər adsız qalır.",
      "Texniki qeydlər — təhlükəsizlik və xətaların aradan qaldırılması üçün lazım olan qısa müddətdə.",
      "Ehtiyat nüsxələr — təxminən 30 günlük dövriyyə ilə silinir.",
    ],
    privacyLink: "Məxfilik siyasəti",
  },
  en: {
    title: "How to delete your booqi account",
    intro: "You can delete your booqi account yourself at any time — in the app, on the website, or by writing to support. Deletion cannot be undone.",
    appH: "In the booqi app",
    appSteps: ["Open the booqi app and sign in.", "Go to the «Mən» (Me) tab.", "Choose «Ayarlar» (Settings) → «Hesabı sil» (Delete account).", "Enter your password to confirm."],
    webH: "On the website",
    webSteps: ["Sign in at getbooqi.tech.", "Open Me → Settings.", "Choose «Delete account», enter your password and confirm."],
    webCta: "Go to settings",
    mailH: "By email",
    mailBody: "If you cannot sign in, write to us from the email address on the account and ask us to delete it:",
    mailSubject: "Account deletion",
    mailNoEmail: "If you cannot sign in, contact us through the help page:",
    mailNoEmailLink: "Help centre",
    bizH: "Business (salon) accounts",
    bizBody: "Salon owner and team accounts are deleted in the booqi Business app:",
    bizPath: "«Daha çox» (More) → «Ayarlar» (Settings) → «Hesabı sil» (Delete account)",
    dataH: "What is deleted and what may remain",
    deleted: ["Your account data (name, email, phone, password) is kept only while the account is open and is deleted with it."],
    keptH: "Under our privacy policy, some data may remain:",
    kept: [
      "Booking records stay in the salon's business records but are no longer linked to your booqi account.",
      "The salon's client record — for as long as the salon keeps it, or until you request «Erase my data at all salons». Your name, phone, email and notes are then erased; records the law requires us to keep remain without your name.",
      "Technical logs — for the short time needed for security and fixing errors.",
      "Backups — deleted on a rolling cycle of about 30 days.",
    ],
    privacyLink: "Privacy policy",
  },
  ru: {
    title: "Как удалить аккаунт booqi",
    intro: "Вы можете удалить аккаунт booqi в любой момент сами — в приложении, на сайте или написав в поддержку. Удаление нельзя отменить.",
    appH: "В приложении booqi",
    appSteps: ["Откройте приложение booqi и войдите в аккаунт.", "Перейдите на вкладку «Mən» (Я).", "Выберите «Ayarlar» (Настройки) → «Hesabı sil» (Удалить аккаунт).", "Введите пароль для подтверждения."],
    webH: "На сайте",
    webSteps: ["Войдите на сайте getbooqi.tech.", "Откройте «Я» → «Настройки».", "Выберите «Удалить аккаунт», введите пароль и подтвердите."],
    webCta: "Перейти в настройки",
    mailH: "По электронной почте",
    mailBody: "Если вы не можете войти, напишите нам с адреса, указанного в аккаунте, и попросите удалить его:",
    mailSubject: "Удаление аккаунта",
    mailNoEmail: "Если вы не можете войти, напишите нам через страницу помощи:",
    mailNoEmailLink: "Центр помощи",
    bizH: "Бизнес-аккаунты (салоны)",
    bizBody: "Аккаунты владельцев салонов и сотрудников удаляются в приложении booqi Business:",
    bizPath: "«Daha çox» (Ещё) → «Ayarlar» (Настройки) → «Hesabı sil» (Удалить аккаунт)",
    dataH: "Что удаляется и что может остаться",
    deleted: ["Данные аккаунта (имя, почта, телефон, пароль) хранятся только пока аккаунт открыт и удаляются вместе с ним."],
    keptH: "Согласно политике конфиденциальности, часть данных может остаться:",
    kept: [
      "Записи остаются в учёте салона, но больше не связаны с вашим аккаунтом booqi.",
      "Клиентская запись салона — пока её хранит салон или пока вы не запросите «Удалить мои данные во всех салонах». Тогда имя, телефон, почта и заметки удаляются; записи, которые требуется хранить по закону, остаются без имени.",
      "Технические журналы — в течение короткого срока, нужного для безопасности и исправления ошибок.",
      "Резервные копии — удаляются по циклу примерно в 30 дней.",
    ],
    privacyLink: "Политика конфиденциальности",
  },
};

const pick = async (q?: string): Promise<Lang> => {
  if (q && (LANGS as string[]).includes(q)) return q as Lang;
  const l = await getLocale();
  return (LANGS as string[]).includes(l) ? (l as Lang) : "en";
};

export async function generateMetadata({ searchParams }: { searchParams: Promise<{ lang?: string }> }): Promise<Metadata> {
  const c = COPY[await pick((await searchParams).lang)];
  return { title: c.title, description: c.intro, alternates: { canonical: "/delete-account" } };
}

const H2 = "mb-3 mt-8 text-[20px] font-bold";
const NAMES: Record<Lang, string> = { az: "Azərbaycanca", en: "English", ru: "Русский" };

export default async function DeleteAccountPage({ searchParams }: { searchParams: Promise<{ lang?: string }> }) {
  const lang = await pick((await searchParams).lang);
  const c = COPY[lang];
  const email = await supportEmail();
  return (
    <div className="wrap max-w-2xl py-8 md:py-12" lang={lang}>
      <nav aria-label="Language" className="mb-6 flex flex-wrap gap-2 text-[13px] font-bold">
        {LANGS.map((l) => (
          <Link key={l} href={`/delete-account?lang=${l}`} hrefLang={l} aria-current={l === lang ? "page" : undefined}
            className={`rounded-full px-3 py-1.5 ${l === lang ? "bg-ink text-canvas" : "bg-fill text-muted"}`}>{NAMES[l]}</Link>
        ))}
      </nav>
      <h1 className="h1">{c.title}</h1>
      <p className="sub mt-3 leading-relaxed">{c.intro}</p>

      <h2 className={H2}>{c.appH}</h2>
      <ol className="list-decimal space-y-1.5 pl-6 leading-relaxed">{c.appSteps.map((s) => <li key={s}>{s}</li>)}</ol>

      <h2 className={H2}>{c.webH}</h2>
      <ol className="list-decimal space-y-1.5 pl-6 leading-relaxed">{c.webSteps.map((s) => <li key={s}>{s}</li>)}</ol>
      <Link href="/me/settings" className="mt-4 inline-flex h-11 items-center rounded-full bg-violet px-5 text-[15px] font-bold text-white">{c.webCta}</Link>

      <h2 className={H2}>{c.mailH}</h2>
      {email
        ? <p className="leading-relaxed">{c.mailBody} <a href={`mailto:${email}?subject=${encodeURIComponent(c.mailSubject)}`} className="font-bold text-vtext underline">{email}</a></p>
        : <p className="leading-relaxed">{c.mailNoEmail} <Link href="/help" className="font-bold text-vtext underline">{c.mailNoEmailLink}</Link></p>}

      <h2 className={H2}>{c.bizH}</h2>
      <p className="leading-relaxed">{c.bizBody} <b>{c.bizPath}</b>.</p>

      <h2 className={H2}>{c.dataH}</h2>
      <ul className="list-disc space-y-1.5 pl-6 leading-relaxed">{c.deleted.map((s) => <li key={s}>{s}</li>)}</ul>
      <p className="mt-4 font-semibold">{c.keptH}</p>
      <ul className="mt-2 list-disc space-y-1.5 pl-6 leading-relaxed">{c.kept.map((s) => <li key={s}>{s}</li>)}</ul>

      <p className="mt-10 border-t border-line pt-6 text-[14px] text-muted">
        <Link href="/legal/privacy" className="font-bold text-ink">{c.privacyLink}</Link>
      </p>
    </div>
  );
}

import type { Metadata } from "next";
import { headers } from "next/headers";
import Link from "next/link";
import { getLocale } from "next-intl/server";

import { apiBase } from "@/lib/api";
import { apiFetch } from "@/lib/apiFetch";
import { cspNonce } from "@/lib/nonce";
import { BizProvider, Cta, LangSwitch, StickyCta } from "./BizClient";
import { APP_STORE, CANONICAL, COPY, type Lang, LANGS, platformOf } from "./copy";
import "./business.css";

/**
 * /business — the salon-owner landing that Instagram/Facebook posts link to (https://getbooqi.tech/business).
 * One job: a phone visitor understands in 5 seconds and taps ONE button that fits the device (BizClient.Cta).
 * Copy in ./copy.ts; screenshots are real booqi Business screens (public/business/*.webp); OG image public/og/business-og.png.
 */

const pick = async (q?: string): Promise<Lang> => {
  if (q && (LANGS as string[]).includes(q)) return q as Lang;
  const l = await getLocale();
  return (LANGS as string[]).includes(l) ? (l as Lang) : "az";
};

const FALLBACK_MAIL = "mailto:support@getbooqi.tech";

/** Waitlist contact for Android: WhatsApp when the admin set one, else the support e-mail (the leads endpoint needs a full salon form). */
async function contact(): Promise<string> {
  try {
    const res = await apiFetch(`${apiBase()}/api/public/platform`, { next: { revalidate: 300 } });
    if (!res.ok) return FALLBACK_MAIL;
    const p = (await res.json()) as { supportEmail?: string; supportWhatsapp?: string };
    const wa = String(p.supportWhatsapp ?? "").replace(/\D/g, "");
    if (wa.length >= 8) return `https://wa.me/${wa}`;
    const mail = String(p.supportEmail ?? "").trim();
    return mail ? `mailto:${mail}` : FALLBACK_MAIL;
  } catch { return FALLBACK_MAIL; }
}

const OG = "/og/business-og.png";

export async function generateMetadata({ searchParams }: { searchParams: Promise<{ lang?: string }> }): Promise<Metadata> {
  const c = COPY[await pick((await searchParams).lang)];
  return {
    title: { absolute: c.metaTitle },
    description: c.metaDesc,
    alternates: { canonical: CANONICAL, languages: { az: `${CANONICAL}?lang=az`, en: `${CANONICAL}?lang=en`, ru: `${CANONICAL}?lang=ru`, "x-default": CANONICAL } },
    openGraph: { type: "website", url: CANONICAL, siteName: "booqi", title: c.metaTitle, description: c.metaDesc, images: [{ url: OG, width: 1200, height: 630, alt: c.metaTitle }] },
    twitter: { card: "summary_large_image", title: c.metaTitle, description: c.metaDesc, images: [OG] },
    itunes: { appId: "6839543763" },
  };
}

const Check = () => <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>;
const Pin = () => <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 21s-7-6.2-7-11.5A7 7 0 0 1 19 9.5C19 14.8 12 21 12 21z" /><circle cx="12" cy="9.5" r="2.5" /></svg>;
const BENEFIT_ICONS = [
  <path key="a" d="M4 12h3l2-6 4 12 2-6h5" />,
  <g key="b"><rect x="3.5" y="5" width="17" height="15" rx="3" /><path d="M3.5 10h17M8 3v4M16 3v4" /></g>,
  <g key="c"><circle cx="12" cy="8.5" r="3.5" /><path d="M5 20c1-3.6 3.8-5.5 7-5.5s6 1.9 7 5.5" /></g>,
];
const SHOTS = ["today", "calendar", "notifications", "clients"];

export default async function BusinessPage({ searchParams }: { searchParams: Promise<{ lang?: string }> }) {
  const lang = await pick((await searchParams).lang);
  const c = COPY[lang];
  const [h, nonce, mail] = [await headers(), await cspNonce(), await contact()];
  const initial = platformOf(h.get("user-agent") ?? "");
  const ld = {
    "@context": "https://schema.org", "@type": "SoftwareApplication",
    name: "booqi Business", applicationCategory: "BusinessApplication", operatingSystem: "iOS",
    description: c.metaDesc, url: CANONICAL, installUrl: APP_STORE, inLanguage: lang, image: `https://getbooqi.tech${OG}`,
    offers: { "@type": "Offer", price: "0", priceCurrency: "AZN" },
    publisher: { "@type": "Organization", name: "booqi", url: "https://getbooqi.tech" },
  };

  return (
    <div className="bz" lang={lang}>
      <script type="application/ld+json" nonce={nonce} dangerouslySetInnerHTML={{ __html: JSON.stringify(ld).replace(/</g, "\\u003c") }} />
      <BizProvider initial={initial} c={c} contact={mail}>
        {/* Hero: promise, ONE button, proof (real app screens). */}
        <section className="bz-hero">
          <div className="wrap relative z-[1] pb-14 pt-4 md:pb-20 md:pt-8">
            <div className="flex items-center justify-between gap-3">
              <Link href="/" className="md:invisible" aria-label="booqi"><img src="/brand/booqi-wordmark-mono-white.svg" alt="booqi" width={86} height={26} className="h-[26px] w-auto" /></Link>
              <LangSwitch lang={lang} label={c.lang} />
            </div>
            <div className="mt-6 grid items-center gap-10 md:mt-10 md:grid-cols-[1.05fr_.95fr] md:gap-12">
              <div>
                <p className="text-[14px] font-bold tracking-[.01em] text-white/80">{c.eyebrow}</p>
                <h1 className="mt-3 text-[34px] font-extrabold leading-[1.06] tracking-[-.02em] md:text-[56px]">
                  {c.h1a} <span className="bz-grad-text">{c.h1b}</span>
                </h1>
                <p className="mt-4 max-w-[34ch] text-[16px] leading-relaxed text-white/85 md:text-[19px]">{c.sub}</p>
                <ul className="mt-5 flex flex-wrap gap-x-4 gap-y-2 text-[13.5px] font-bold text-white/90">
                  {c.facts.map((f) => <li key={f} className="inline-flex items-center gap-1.5"><span className="text-[#ffc2cf]"><Check /></span>{f}</li>)}
                </ul>
                <div id="bz-hero-cta" className="mt-7"><Cta /></div>
                <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-2 text-[14px] font-bold">
                  <a href="#ekranlar" className="text-white underline decoration-white/40 underline-offset-4 hover:decoration-white">{c.demo} →</a>
                  <span className="inline-flex items-center gap-1.5 text-white/75"><Pin />{c.trust}</span>
                </div>
              </div>
              <div className="bz-stage mx-auto w-full max-w-[340px] md:max-w-[420px]">
                <div className="bz-phone bz-back"><img src="/business/calendar.webp" alt="" width={600} height={1298} /></div>
                <div className="bz-phone bz-front"><img src="/business/today.webp" alt={c.shots[0]} width={600} height={1298} fetchPriority="high" /></div>
                <div className="bz-toast" aria-hidden="true">
                  <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-[#f4f1ff] text-[13px] font-extrabold text-[#5b3fd6]">GƏ</span>
                  <span className="min-w-0"><b className="block text-[13px]">{c.toastTitle}</b><span className="block truncate text-[12px] text-[#6b6158]">{c.toastBody}</span></span>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Benefits */}
        <section className="wrap py-14 md:py-20" aria-labelledby="bz-ben">
          <h2 id="bz-ben" className="max-w-[20ch] text-[26px] font-extrabold leading-tight tracking-tight md:text-[36px]">{c.benefitsH}</h2>
          <div className="mt-8 grid gap-4 md:grid-cols-3 md:gap-6">
            {c.benefits.map(([t, d], i) => (
              <div key={t} className="rounded-card bg-surface p-6 shadow-card">
                <span className="grid h-11 w-11 place-items-center rounded-[14px] bg-vsoft text-vtext">
                  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{BENEFIT_ICONS[i]}</svg>
                </span>
                <h3 className="mt-4 text-[18px] font-extrabold">{t}</h3>
                <p className="mt-1.5 text-[15px] leading-relaxed text-muted">{d}</p>
              </div>
            ))}
          </div>
        </section>

        {/* How it works */}
        <section className="bg-fill py-14 md:py-20" aria-labelledby="bz-how">
          <div className="wrap">
            <h2 id="bz-how" className="text-[26px] font-extrabold tracking-tight md:text-[36px]">{c.stepsH}</h2>
            <ol className="mt-8 grid gap-6 md:grid-cols-3">
              {c.steps.map(([t, d], i) => (
                <li key={t} className="flex gap-4 md:block">
                  <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-gradient-to-br from-[#6f52ed] to-[#e83e63] text-[17px] font-extrabold text-white">{i + 1}</span>
                  <div className="md:mt-4">
                    <h3 className="text-[18px] font-extrabold">{t}</h3>
                    <p className="mt-1 text-[15px] leading-relaxed text-muted">{d}</p>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* Real screens ("Demo-ya bax") */}
        <section id="ekranlar" className="scroll-mt-16 py-14 md:py-20" aria-labelledby="bz-shots">
          <div className="wrap">
            <h2 id="bz-shots" className="text-[26px] font-extrabold tracking-tight md:text-[36px]">{c.shotsH}</h2>
            <p className="mt-2 max-w-[56ch] text-[15px] leading-relaxed text-muted">{c.shotsSub}</p>
          </div>
          <div className="bz-shots wrap mt-8 flex gap-4 overflow-x-auto pb-4 md:grid md:grid-cols-4 md:gap-6 md:overflow-visible">
            {SHOTS.map((s, i) => (
              <figure key={s} className="w-[62%] shrink-0 sm:w-[40%] md:w-auto">
                <div className="bz-phone"><img src={`/business/${s}.webp`} alt={c.shots[i]} width={600} height={1298} loading="lazy" decoding="async" /></div>
                <figcaption className="mt-3 text-center text-[14px] font-bold">{c.shots[i]}</figcaption>
              </figure>
            ))}
          </div>
        </section>

        {/* Final CTA */}
        <section id="bz-final" className="wrap pb-14 md:pb-20">
          <div className="bz-hero rounded-[28px] px-6 py-10 md:flex md:items-center md:justify-between md:gap-10 md:px-12 md:py-14">
            <div className="relative z-[1] mb-6 md:mb-0">
              <h2 className="text-[28px] font-extrabold tracking-tight md:text-[40px]">{c.finalH}</h2>
              <p className="mt-2 text-[16px] text-white/85">{c.finalSub}</p>
            </div>
            <div className="relative z-[1]"><Cta /></div>
          </div>
        </section>

        {/* FAQ */}
        <section className="wrap max-w-3xl pb-16 md:pb-24" aria-labelledby="bz-faq">
          <h2 id="bz-faq" className="text-[26px] font-extrabold tracking-tight md:text-[32px]">{c.faqH}</h2>
          <div className="bz-faq mt-6 divide-y divide-line rounded-card bg-surface shadow-card">
            {c.faq.map(([q, a]) => (
              <details key={q} className="group px-5">
                <summary className="flex min-h-[60px] items-center justify-between gap-4 py-4 text-[16px] font-extrabold">
                  {q}
                  <svg className="bz-chev shrink-0 text-muted transition-transform" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true"><path d="M6 9l6 6 6-6" /></svg>
                </summary>
                <p className="pb-5 text-[15px] leading-relaxed text-muted">{a}</p>
              </details>
            ))}
          </div>
          <nav aria-label="booqi" className="mt-10 flex flex-wrap gap-x-5 gap-y-2 text-[14px] font-bold text-muted">
            <Link href="/legal/terms" className="hover:text-ink">{c.links.terms}</Link>
            <Link href="/legal/privacy" className="hover:text-ink">{c.links.privacy}</Link>
            <Link href="/legal/salon-terms" className="hover:text-ink">{c.links.salonTerms}</Link>
            <Link href="/help" className="hover:text-ink">{c.links.help}</Link>
          </nav>
        </section>
        <StickyCta />
      </BizProvider>
    </div>
  );
}

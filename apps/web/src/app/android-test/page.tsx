import type { Metadata } from "next";
import Link from "next/link";

import { apiBase } from "@/lib/api";
import { apiFetch } from "@/lib/apiFetch";
import { AndroidTestForm } from "./AndroidTestClient";

// Defined here: a value exported from a "use client" module is a client reference on the server.
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
import { COPY, type Lang, LANGS } from "./copy";
import "../business/business.css";

/** /android-test: public, unlisted landing for the salon->customer invitation e-mail (Android is invite-only for now). */
export const metadata: Metadata = { title: "booqi Android", robots: { index: false, follow: false } };

type SP = { lang?: string; email?: string; app?: string };

async function urls(): Promise<{ android: string; ios: string }> {
  try {
    const res = await apiFetch(`${apiBase()}/api/public/platform`, { next: { revalidate: 60 } });
    if (!res.ok) return { android: "", ios: "" };
    const p = (await res.json()) as { appStoreUrls?: { customerAndroidOptin?: string; customerAndroid?: string; customerIos?: string } };
    const ok = (u?: string) => { const s = String(u ?? "").trim(); return /^https?:\/\//i.test(s) ? s : ""; };
    return { android: ok(p.appStoreUrls?.customerAndroidOptin) || ok(p.appStoreUrls?.customerAndroid), ios: ok(p.appStoreUrls?.customerIos) };
  } catch { return { android: "", ios: "" }; }
}

export default async function AndroidTestPage({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams;
  const lang: Lang = (LANGS as string[]).includes(sp.lang ?? "") ? (sp.lang as Lang) : "az";
  const c = COPY[lang];
  const raw = (sp.email ?? "").trim();
  const email = EMAIL_RE.test(raw) && raw.length <= 254 ? raw : "";
  const u = await urls();

  return (
    <div className="bz" lang={lang}>
      <section className="bz-hero min-h-screen">
        <div className="wrap relative z-[1] py-6 md:py-10">
          <div className="flex items-center justify-between gap-3">
            <Link href="/" aria-label="booqi"><img src="/brand/booqi-wordmark-mono-white.svg" alt="booqi" width={86} height={26} className="h-[26px] w-auto" /></Link>
            <div role="group" aria-label="Language" className="flex rounded-full bg-white/[.12] p-1 ring-1 ring-white/20">
              {LANGS.map((l) => {
                const q = new URLSearchParams(); q.set("lang", l); if (email) q.set("email", email);
                return <Link key={l} href={`/android-test?${q.toString()}`} replace lang={l} aria-current={l === lang ? "true" : undefined}
                  className={`grid h-8 min-w-[40px] place-items-center rounded-full px-2.5 text-[12px] font-extrabold ${l === lang ? "bg-white text-[#3a22a8]" : "text-white/85 hover:text-white"}`}>{l.toUpperCase()}</Link>;
              })}
            </div>
          </div>
          <div className="mx-auto mt-10 max-w-[480px] text-ink md:mt-16">
            <h1 className="text-[30px] font-extrabold leading-[1.1] tracking-[-.02em] text-white md:text-[40px]">{c.title}</h1>
            <div className="mt-6 rounded-card bg-surface p-6 shadow-card">
              {u.android && (
                <div className="mb-5 flex flex-col gap-3">
                  <a href={u.android} target="_blank" rel="noopener" className="bz-btn bz-btn-v">{c.android}</a>
                </div>
              )}
              <p className="mb-5 text-[15px] leading-relaxed text-muted">{c.explain}</p>
              <AndroidTestForm lang={lang} initialEmail={email} app="CUSTOMER" />
              {u.ios && <a href={u.ios} className={`bz-btn mt-4 w-full shadow-[inset_0_0_0_1px_var(--line)] ${u.android ? "" : "text-ink"}`}>{c.ios}</a>}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}

"use client";

import { createContext, useContext, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";

import { LOCALE_COOKIE } from "@/i18n/config";
import { apiBase } from "@/lib/api";
import { APP_STORE, type Copy, type Lang, LANG_SHORT, LANGS, type Platform, platformOf, WEB_PANEL } from "./copy";

type Utm = { utmSource: string; utmMedium: string; utmCampaign: string };
type Ctx = { platform: Platform; utm: Utm; store: string; c: Copy; contact: string; click: () => void };
const BizCtx = createContext<Ctx | null>(null);
const useBiz = () => useContext(BizCtx)!;

const ANON_KEY = "booqi.anonId";
const UTM_KEY = "booqi.biz.utm";
let viewSent = false;

function anonId(): string {
  try {
    let id = localStorage.getItem(ANON_KEY);
    if (!id) { id = crypto.randomUUID(); localStorage.setItem(ANON_KEY, id); }
    return id;
  } catch { return "00000000-0000-4000-8000-000000000000"; }
}

/** utm_* from the URL; when the URL has none (language switch, reload), the ones this tab arrived with. */
function readUtm(): Utm {
  const q = new URLSearchParams(window.location.search);
  const fromUrl = { utmSource: q.get("utm_source") ?? "", utmMedium: q.get("utm_medium") ?? "", utmCampaign: q.get("utm_campaign") ?? "" };
  try {
    if (fromUrl.utmSource || fromUrl.utmMedium || fromUrl.utmCampaign) { sessionStorage.setItem(UTM_KEY, JSON.stringify(fromUrl)); return fromUrl; }
    const saved = JSON.parse(sessionStorage.getItem(UTM_KEY) || "null") as Utm | null;
    if (saved) return saved;
  } catch { /* storage blocked */ }
  return fromUrl;
}

/** Fire-and-forget funnel event; never throws, never blocks navigation (keepalive survives the App Store redirect). */
function send(event: "landing_view" | "landing_cta_click", platform: Platform, utm: Utm) {
  try {
    void fetch(`${apiBase()}/api/public/funnel/events`, {
      method: "POST", keepalive: true, headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ event, app: "landing", anonId: anonId(), platform, ...utm }),
    }).catch(() => {});
  } catch { /* ignore */ }
}

/** App Store campaign link: only `ct` (from utm_campaign, max 40 chars); no provider token. */
function storeUrl(campaign: string): string {
  const ct = campaign.trim().slice(0, 40);
  return ct ? `${APP_STORE}?ct=${encodeURIComponent(ct)}&mt=8` : APP_STORE;
}

export function BizProvider({ initial, c, contact, children }: { initial: Platform; c: Copy; contact: string; children: React.ReactNode }) {
  const [platform, setPlatform] = useState<Platform>(initial);
  const [utm, setUtm] = useState<Utm>({ utmSource: "", utmMedium: "", utmCampaign: "" });
  useEffect(() => {
    let p = platformOf(navigator.userAgent);
    if (p === "desktop" && /Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1) p = "ios";
    const u = readUtm();
    setPlatform(p); setUtm(u);
    if (!viewSent) { viewSent = true; send("landing_view", p, u); }
  }, []);
  const value: Ctx = { platform, utm, c, contact, store: storeUrl(utm.utmCampaign), click: () => send("landing_cta_click", platform, utm) };
  return <BizCtx.Provider value={value}>{children}</BizCtx.Provider>;
}

const Apple = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true" fill="currentColor"><path d="M16.37 12.6c-.02-2.3 1.88-3.4 1.97-3.46-1.07-1.57-2.74-1.78-3.33-1.8-1.42-.15-2.77.83-3.49.83-.72 0-1.83-.81-3.01-.79-1.55.02-2.98.9-3.78 2.29-1.61 2.8-.41 6.94 1.16 9.21.77 1.11 1.68 2.36 2.88 2.31 1.16-.05 1.6-.75 3-.75s1.79.75 3.01.72c1.25-.02 2.04-1.13 2.8-2.25.88-1.29 1.24-2.54 1.26-2.6-.03-.01-2.42-.93-2.47-3.71zM14.08 5.85c.64-.77 1.07-1.85.95-2.92-.92.04-2.03.61-2.69 1.38-.59.68-1.11 1.78-.97 2.83 1.02.08 2.07-.52 2.71-1.29z" /></svg>
);

/** The ONE action, by device: iPhone → App Store; Android → browser + waitlist; desktop → QR + browser. */
export function Cta({ tone = "hero" }: { tone?: "hero" | "light" }) {
  const { platform, store, c, contact, click } = useBiz();
  const onDark = tone === "hero";
  const primary = onDark ? "bz-btn bz-btn-w" : "bz-btn bz-btn-v";
  const sub = onDark ? "text-white/75" : "text-muted";
  if (platform === "android") {
    const wait = contact.startsWith("https://wa.me/") ? `${contact}?text=${encodeURIComponent(c.androidWaitMsg)}` : `${contact}?subject=${encodeURIComponent("booqi Business Android")}&body=${encodeURIComponent(c.androidWaitMsg)}`;
    return (
      <div className={`max-w-[420px] rounded-[22px] p-4 ${onDark ? "bg-white/[.12] ring-1 ring-white/25" : "bg-surface shadow-card"}`} data-cta="android">
        <p className="text-[16px] font-extrabold">{c.androidTitle}</p>
        <p className={`mt-1 text-[14px] leading-snug ${sub}`}>{c.androidBody}</p>
        <a href={WEB_PANEL} onClick={click} className={`${primary} mt-3 w-full`}>{c.androidWeb}</a>
        {contact ? <a href={wait} onClick={click} className={`mt-3 block text-center text-[14px] font-bold underline underline-offset-4 ${onDark ? "text-white" : "text-vtext"}`}>{c.androidWait}</a> : null}
      </div>
    );
  }
  if (platform === "desktop") {
    return (
      <div className={`flex max-w-[520px] items-center gap-5 rounded-[24px] p-4 pr-6 ${onDark ? "bg-white/[.12] ring-1 ring-white/25" : "bg-surface shadow-card"}`} data-cta="desktop">
        <img src="/business/qr-appstore.svg" alt="QR: App Store — booqi Business" width={132} height={132} className="h-[132px] w-[132px] shrink-0 rounded-[14px] bg-white p-1.5" />
        <div className="min-w-0">
          <p className="text-[17px] font-extrabold">{c.qrTitle}</p>
          <p className={`mt-1 text-[14px] leading-snug ${sub}`}>{c.qrBody}</p>
          <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2">
            <a href={WEB_PANEL} onClick={click} className={`${primary} !h-11 !px-5 !text-[15px]`}>{c.openWeb}</a>
            <a href={store} onClick={click} className={`inline-flex items-center gap-1.5 text-[14px] font-bold ${onDark ? "text-white" : "text-vtext"}`}><Apple />{c.openStore}</a>
          </div>
        </div>
      </div>
    );
  }
  return (
    <div data-cta="ios">
      <a href={store} onClick={click} className={`${primary} w-full sm:w-auto`}><Apple />{c.cta}</a>
      <p className={`mt-2 text-center text-[13px] font-semibold sm:text-left ${sub}`}>{c.ctaIos}</p>
    </div>
  );
}

/** Phone-only bar that appears once the hero CTA has scrolled away, and hides again over the final CTA. */
export function StickyCta() {
  const { platform, store, c, click } = useBiz();
  const [on, setOn] = useState(false);
  useEffect(() => {
    const hero = document.getElementById("bz-hero-cta"), fin = document.getElementById("bz-final");
    if (!hero || !fin) return;
    const seen = new Map<Element, boolean>();
    const io = new IntersectionObserver((es) => {
      es.forEach((e) => seen.set(e.target, e.isIntersecting));
      setOn(!seen.get(hero) && !seen.get(fin) && window.scrollY > 200);
    });
    io.observe(hero); io.observe(fin);
    return () => io.disconnect();
  }, []);
  if (platform === "desktop") return null;
  const href = platform === "ios" ? store : WEB_PANEL;
  const label = platform === "ios" ? c.cta : c.androidWeb;
  return (
    <div className="bz-sticky md:hidden" data-on={on} aria-hidden={!on}>
      <a href={href} onClick={click} tabIndex={on ? 0 : -1} className="bz-btn bz-btn-v w-full">{platform === "ios" ? <Apple /> : null}{label}<span className="text-[13px] font-semibold opacity-80">· {platform === "ios" ? c.stickyNote : "Web"}</span></a>
    </div>
  );
}

/** Site locale mechanism: the NEXT_LOCALE cookie (as in Me → Language) plus ?lang= so the link is shareable; utm_* stay. */
export function LangSwitch({ lang, label }: { lang: Lang; label: string }) {
  const router = useRouter();
  const busy = useRef(false);
  const go = (l: Lang) => {
    if (busy.current || l === lang) return;
    busy.current = true;
    document.cookie = `${LOCALE_COOKIE}=${l};path=/;max-age=31536000;samesite=lax`;
    const q = new URLSearchParams(window.location.search); q.set("lang", l);
    router.replace(`/business?${q.toString()}`, { scroll: false });
    router.refresh();
    setTimeout(() => { busy.current = false; }, 600);
  };
  return (
    <div role="group" aria-label={label} className="flex rounded-full bg-white/[.12] p-1 ring-1 ring-white/20">
      {LANGS.map((l) => (
        <button key={l} type="button" onClick={() => go(l)} aria-pressed={l === lang} lang={l}
          className={`h-8 min-w-[40px] rounded-full px-2.5 text-[12px] font-extrabold ${l === lang ? "bg-white text-[#3a22a8]" : "text-white/85 hover:text-white"}`}>{LANG_SHORT[l]}</button>
      ))}
    </div>
  );
}

"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";

import { hubHref } from "@/lib/hub";
import ftDesktop from "@/spec-html/W23.desktop.html";
import ftMobile from "@/spec-html/W23.mobile.html";
import { SpecHydrate } from "./SpecHydrate";
import { HeaderRight, MobileRight } from "./HeaderChrome";

/** Same 5 sections as the spec's NAV: (icon, label key, href, active test). */
const NAV = [["home", "discover", "/"], ["search", "search", "/search"], ["spark", "looks", "/looks"], ["cal", "bookings", "/bookings"], ["user", "me", "/me"]] as const;
const on = (p: string, h: string) => (h === "/" ? p === "/" : h === "/looks" ? /^\/(feed|looks)(\/|$)/.test(p) : p === h || p.startsWith(`${h}/`));
const Ic = ({ n, c = "" }: { n: string; c?: string }) => <svg className={`ic ${c}`} aria-hidden="true"><use href={`#i-${n}`} /></svg>;
/** Pages rendered from the spec HTML draw their own header, footer and tab bar. */
export const SPEC_PAGES = /^\/(search|me(\/(profile|payments|gift-cards|loyalty|invite|support))?|gift|for-business|booking\/[^/]+|signin|forgot-password)?$/;
/** Every /me page shares one shell (app/me/layout.tsx), so the desktop header is the global one on all of them, not each frame's own copy. */
const ME_ALL = /^\/me(\/|$)/;
const FOCUSED = /^\/(booking\/|signin|forgot-password)/;
const FOCUSED_M = /^\/(booking\/|signin|forgot-password|salon\/|business$)/;

/** hd() of the spec: wordmark, pill nav, bell + chat + avatar menu (or more-menu + "Daxil ol"). Desktop only (.dsk). */
export function DesktopHeader() {
  const t = useTranslations("n.nav");
  const p = usePathname();
  if (FOCUSED.test(p) || (SPEC_PAGES.test(p) && !ME_ALL.test(p))) return null;
  return (
    <div className="dsk" data-chrome><header className="hd">
      <Link className="logo" href="/"><img src="/img/booqi-wordmark.svg" alt="booqi" /></Link>
      <nav className="nav" aria-label={t("main")}>
        {NAV.slice(0, 4).map(([i, k, h]) => <Link key={h} href={h} className={on(p, h) ? "on" : ""} aria-current={on(p, h) ? "page" : undefined}>{i === "spark" ? <span className="lk"><Ic n={i} /></span> : <Ic n={i} />}{t(k)}</Link>)}
      </nav>
      <div className="rt"><HeaderRight /></div>
    </header></div>
  );
}

/** mhd() + tabs() of the spec for < 900px. */
export function MobileChrome() {
  const t = useTranslations("n.nav");
  const p = usePathname();
  if (FOCUSED_M.test(p) || SPEC_PAGES.test(p)) return null;
  return (
    <div className="mob" data-chrome>
      <nav className="tabs" aria-label={t("main")}>
        {NAV.map(([i, k, h]) => <Link key={h} href={h} className={`tab${on(p, h) ? " on" : ""}`} aria-current={on(p, h) ? "page" : undefined}>{i === "spark" ? <span className="lk"><Ic n={i} /></span> : <Ic n={i} />}{t(k)}</Link>)}
      </nav>
    </div>
  );
}

export function MobileHead() {
  return <div className="mhd"><Link href="/"><img src="/img/booqi-wordmark.svg" alt="booqi" /></Link><span data-hdr-mount><MobileRight /></span></div>;
}

const FT_D = (/<footer[\s\S]*<\/footer>/.exec(ftDesktop) ?? [""])[0];

/** W23: the spec's footer (desktop columns, mobile accordion) for every page that does not draw its own. */
export function SpecFooter() {
  const p = usePathname();
  if (SPEC_PAGES.test(p)) return null;
  return (
    <div className="ftw">
      <div className="dsk"><div className="site" data-spec="W23" dangerouslySetInnerHTML={{ __html: FT_D }} /></div>
      <div className="mob"><div className="mw prod lv" data-spec="W23" dangerouslySetInnerHTML={{ __html: ftMobile }} /></div>
      <SpecHydrate id="W23" />
    </div>
  );
}

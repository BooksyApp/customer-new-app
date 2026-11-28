"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";

import { hubHref } from "@/lib/hub";
import ftDesktop from "@/spec-html/W23.desktop.html";
import ftMobile from "@/spec-html/W23.mobile.html";
import { SpecHydrate } from "./SpecHydrate";
import { useSession } from "@/lib/session";

/** Same 5 sections as the spec's NAV: (icon, label key, href, active test). */
const NAV = [["home", "discover", "/"], ["search", "search", "/search"], ["spark", "looks", "/feed"], ["cal", "bookings", "/bookings"], ["user", "me", "/me"]] as const;
const on = (p: string, h: string) => (h === "/" ? p === "/" : h === "/feed" ? /^\/(feed|looks)(\/|$)/.test(p) : p === h || p.startsWith(`${h}/`));
const Ic = ({ n, c = "" }: { n: string; c?: string }) => <svg className={`ic ${c}`} aria-hidden="true"><use href={`#i-${n}`} /></svg>;
/** Pages rendered from the spec HTML draw their own header, footer and tab bar. */
export const SPEC_PAGES = /^\/(looks(\/.*)?|search|bookings(\/.*)?|me(\/(saved|profile|settings|payments|gift-cards|loyalty|invite|messages(\/thread)?|support))?|gift|for-business|booking\/[^/]+|signin|forgot-password)?$/;
const FOCUSED = /^\/(booking\/|signin|forgot-password)/;
const FOCUSED_M = /^\/(booking\/|signin|forgot-password|salon\/)/;

/** hd() of the spec: wordmark, pill nav, "Biznes üçün", bell + avatar ring (or "Daxil ol"). Desktop only (.dsk). */
export function DesktopHeader() {
  const t = useTranslations("n.nav");
  const p = usePathname();
  const { token, name, ready } = useSession();
  if (FOCUSED.test(p) || SPEC_PAGES.test(p)) return null;
  return (
    <div className="dsk"><header className="hd">
      <Link className="logo" href="/"><img src="/img/booqi-wordmark.svg" alt="booqi" /></Link>
      <nav className="nav" aria-label={t("main")}>
        {NAV.map(([i, k, h]) => <Link key={h} href={h} className={on(p, h) ? "on" : ""} aria-current={on(p, h) ? "page" : undefined}>{i === "spark" ? <span className="lk"><Ic n={i} /></span> : <Ic n={i} />}{t(k)}</Link>)}
      </nav>
      <div className="rt">
        <Link href="/for-business" style={on(p, "/for-business") ? { color: "var(--vtext)", fontWeight: 700 } : undefined}>{t("forBusiness")}</Link>
        <ThemeButton />
        {ready && token ? <Link href="/me" className="me"><div className="ring"><span style={{ width: 34, height: 34 }}>{(name || "?").charAt(0).toUpperCase()}</span></div><b style={{ fontSize: 14.5 }}>{name.split(" ")[0]}</b></Link>
          : ready ? <Link href="/signin" className="btn btn-ol s">{t("signIn")}</Link> : null}
      </div>
    </header></div>
  );
}

function ThemeButton() {
  const [dk, setDk] = useState(false);
  useEffect(() => setDk(document.body.classList.contains("dk")), []);
  return <button type="button" className="circ" style={{ width: 40, height: 40 }} aria-label="theme" onClick={() => { const n = !dk; document.body.classList.toggle("dk", n); try { localStorage.setItem("booqi.theme", n ? "dark" : "light"); } catch {} setDk(n); }}><Ic n={dk ? "sun" : "moon"} /></button>;
}

/** mhd() + tabs() of the spec for < 900px. */
export function MobileChrome() {
  const t = useTranslations("n.nav");
  const p = usePathname();
  if (FOCUSED_M.test(p) || SPEC_PAGES.test(p)) return null;
  return (
    <div className="mob">
      <nav className="tabs" aria-label={t("main")}>
        {NAV.map(([i, k, h]) => <Link key={h} href={h} className={`tab${on(p, h) ? " on" : ""}`} aria-current={on(p, h) ? "page" : undefined}>{i === "spark" ? <span className="lk"><Ic n={i} /></span> : <Ic n={i} />}{t(k)}</Link>)}
      </nav>
    </div>
  );
}

export function MobileHead() {
  const { token, ready } = useSession();
  const t = useTranslations("n.nav");
  return (
    <div className="mhd"><Link href="/"><img src="/img/booqi-wordmark.svg" alt="booqi" /></Link>
      <span style={{ display: "flex", gap: 8, alignItems: "center" }}><ThemeButton />{ready && !token && <Link href="/signin" className="btn btn-ol s">{t("signIn")}</Link>}</span></div>
  );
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

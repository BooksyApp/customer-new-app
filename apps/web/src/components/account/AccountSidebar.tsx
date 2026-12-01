"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

import { useAccountSummary } from "@/lib/useAccountSummary";
import { useSession } from "@/lib/session";
import { ACCOUNT_NAV, NAV_FLAG } from "./nav";
import { platformFeatures, soonText, type Features } from "@/lib/features";

const Ic = ({ n }: { n: string }) => <svg className="ic" aria-hidden="true" style={{ display: "block" }}><use href={`#i-${n}`} /></svg>;

/** The one account sidebar: profile card (photo or initial, name, the two real stats) and the nav list. Used by every /me page. */
export function AccountSidebar({ active }: { active: string }) {
  const router = useRouter();
  const { token, name, email, signOut } = useSession();
  const s = useAccountSummary(token);
  const [feat, setFeat] = useState<Features | null>(null);
  useEffect(() => { void platformFeatures().then(setFeat).catch(() => {}); }, []);
  if (!token) return null;
  const shown = s.fullName || name || email;
  const statCell = (n: number | null, label: string) => n === null && s.loaded ? null : (
    <div key={label} className="rounded-[14px] bg-fill px-2 py-2.5 text-center">
      {n === null ? <span className="mx-auto block h-[22px] w-8 animate-pulse rounded-md bg-fill2" /> : <b className="block text-[20px] leading-[22px]">{n}</b>}
      <span className="xs t-m b7 mt-0.5 block">{label}</span>
    </div>
  );
  const stats = [statCell(s.bookings, "görüş"), statCell(s.salons, "salon")].filter(Boolean);
  return (
    <aside aria-label="Hesab" className="card" style={{ padding: 20 }}>
      <Link href="/me" className="flex flex-col items-center text-center no-underline">
        <span className="flex h-[88px] w-[88px] items-center justify-center overflow-hidden rounded-full bg-vsoft text-[34px] font-extrabold text-vtext">
          {s.photoUrl ? <img src={`${s.photoUrl}${s.photoUrl.includes("?") ? "&" : "?"}w=320`} alt="" className="h-full w-full object-cover" /> : (shown || "?").trim().charAt(0).toUpperCase()}
        </span>
        <span className="mt-3 block max-w-full truncate text-[20px] font-extrabold tracking-tight">{shown || " "}</span>
        {email && shown !== email && <span className="sm t-m b7 block max-w-full truncate">{email}</span>}
      </Link>
      {stats.length > 0 && <div className="my-4 grid gap-2" style={{ gridTemplateColumns: `repeat(${stats.length},1fr)` }}>{stats}</div>}
      <nav aria-label="Hesab bölmələri" className={stats.length ? "" : "mt-4"}>
        {ACCOUNT_NAV.map((it) => {
          const on = it.href === active;
          const c = it.count ? s[it.count] : null;
          const fk = NAV_FLAG[it.href];
          if (fk && feat?.flag(fk, true) === false) return (
            <span key={it.href} aria-disabled="true" title={soonText("feat")} className="row gap12" style={{ padding: "12px 10px", borderRadius: 12, fontWeight: 600, opacity: 0.6, cursor: "not-allowed" }}>
              <span style={{ color: "var(--vtext)" }}><Ic n={it.icon} /></span>
              <span style={{ flex: 1 }}>{it.label}</span>
              <span className="sm t-m">{soonText("badge")}</span>
            </span>
          );
          return (
            <Link key={it.href} href={it.href} aria-current={on ? "page" : undefined} className="row gap12 no-underline" style={{ padding: "12px 10px", borderRadius: 12, fontWeight: on ? 700 : 600, background: on ? "var(--vsoft)" : undefined, color: on ? "var(--vtext)" : undefined }}>
              <span style={{ color: "var(--vtext)" }}><Ic n={it.icon} /></span>
              <span style={{ flex: 1 }}>{it.label}</span>
              {c ? <span className="sm t-m">{c}</span> : null}
            </Link>
          );
        })}
        <button type="button" onClick={() => { signOut(); router.push("/"); }} className="row gap12 w-full cursor-pointer" style={{ padding: "12px 10px", borderRadius: 12, fontWeight: 600 }}>
          <span style={{ color: "var(--vtext)" }}><Ic n="out" /></span>
          <span style={{ flex: 1, textAlign: "left" }}>Çıxış</span>
        </button>
      </nav>
    </aside>
  );
}

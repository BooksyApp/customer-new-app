"use client";

import Link from "next/link";
import { createContext, useContext, type ReactNode } from "react";

import { useSession } from "@/lib/session";
import { Icon } from "../Icon";
import { SignInGate } from "../SignInGate";
import { AccountSidebar } from "./AccountSidebar";

/** True under app/me/layout.tsx's MeShell, which already draws the one persistent sidebar. */
export const InMeShell = createContext(false);

/** Page title: back circle to the account hub on phones, plain heading on desktop (the sidebar is the way back there). */
export function AccountHeader({ title, sub, className = "" }: { title: string; sub?: string; className?: string }) {
  return (
    <header className={`mb-5 md:mb-[22px] ${className}`}>
      <div className="flex items-center gap-3">
        <Link href="/me" aria-label="Geri" className="acct-back flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-surface text-ink shadow-card"><Icon n="back" s={18} /></Link>
        <h1 className="h1 !text-[26px] md:!text-[34px]">{title}</h1>
      </div>
      {sub && <p className="t-m mt-1.5">{sub}</p>}
    </header>
  );
}

/**
 * Frame of every React-built /me page: the shared sidebar on desktop, the page on its own on phones (back arrow to the
 * account hub). Spec-frame pages get the same sidebar through SpecSidebar.
 */
export function AccountShell({ active, title, sub, children, bare }: { active: string; title?: string; sub?: string; children: ReactNode; /** the page draws its own header (phone) and full height */ bare?: boolean }) {
  const { token, ready } = useSession();
  const inShell = useContext(InMeShell);
  if (!ready) return null;
  if (!token) return <SignInGate title={title ?? "Mən"} body="Hesabınıza daxil olun." />;
  if (inShell) {
    return (
      <div className="ct acct-inner">
        <div className="acct-main">
          {title && !bare && <AccountHeader title={title} sub={sub} />}
          {children}
        </div>
      </div>
    );
  }
  return (
    <div className="ct" style={{ paddingTop: 32 }}>
      <div className="acct">
        <div className="acct-side"><AccountSidebar active={active} /></div>
        <div className="acct-main">
          {title && !bare && <AccountHeader title={title} sub={sub} />}
          {children}
        </div>
      </div>
    </div>
  );
}

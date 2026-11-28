"use client";

import type { ReactNode } from "react";

import { SignInGate } from "@/components/SignInGate";
import { useSession } from "@/lib/session";

/**
 * Gate for every /me route. The spec frames arrive from the server filled with sample data, so until the session is
 * known (and whenever there is none) the page is not rendered at all: no flash of someone else's data, and a
 * signed-out visitor gets the sign-in prompt (which returns here after sign-in).
 */
export function MeGate({ children }: { children: ReactNode }) {
  const { token, ready } = useSession();
  if (!ready) return <div className="min-h-[60dvh]" aria-busy="true" />;
  if (!token) return <SignInGate title="Mən" body="Hesabınıza daxil olun." />;
  return <>{children}</>;
}

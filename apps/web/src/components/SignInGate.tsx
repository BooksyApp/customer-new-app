"use client";

import { useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";

/**
 * What a guest gets on a signed-in page (Mən, Rezervlər, gift cards...): straight to the sign-in page, which returns here
 * after sign-in. `replace`, so the back button leads to the page they came from, not to a loop. The props stay for callers;
 * the screen shown for the instant before the redirect is blank on purpose (no flash of a half-empty page).
 */
export function SignInGate(_props: { title: string; body: string }) {
  const path = usePathname();
  const router = useRouter();
  useEffect(() => { router.replace(`/signin?next=${encodeURIComponent(path)}`); }, [path, router]);
  return <div className="min-h-[60dvh]" aria-busy="true" />;
}

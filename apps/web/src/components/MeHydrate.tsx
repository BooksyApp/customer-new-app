"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef } from "react";

import { useSession } from "@/lib/session";
import { hydrateMePage } from "@/lib/spec/mepages";

/** Signed-out visitors go to sign-in and come back; signed-in ones get the frame filled with their own data. */
export function MeHydrate({ id }: { id: string }) {
  const router = useRouter();
  const path = usePathname();
  const { token, name, ready, signOut } = useSession();
  const ran = useRef("");
  useEffect(() => {
    if (!ready) return;
    if (!token) { router.replace(`/signin?next=${encodeURIComponent(path)}`); return; }
    const k = `${id}|${token}|${name}`; if (ran.current === k) return; ran.current = k;
    const t = setTimeout(() => void hydrateMePage({ id, tok: token, name, router, signOut }), 0); // after SpecHydrate's own pass over the same frame
    return () => clearTimeout(t);
  }, [id, token, name, ready, router, path, signOut]);
  return null;
}

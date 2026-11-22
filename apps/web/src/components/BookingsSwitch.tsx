"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

import { api } from "@/lib/api";
import { useSession } from "@/lib/session";
import { SpecPage } from "./SpecPage";
import d12 from "@/spec-html/W12.desktop.html";
import m12 from "@/spec-html/W12.mobile.html";
import d19 from "@/spec-html/W19.desktop.html";

/** W12 when the customer has bookings, W19 (the empty state) when not; signed-out visitors are sent to sign in. */
export function BookingsSwitch() {
  const router = useRouter();
  const { token, ready } = useSession();
  const [has, setHas] = useState<boolean | null>(null);
  useEffect(() => {
    if (!ready) return;
    if (!token) { router.replace("/signin?next=%2Fbookings"); return; }
    api.myBookings(token).then((r) => setHas(r.length > 0)).catch(() => setHas(true));
  }, [ready, token, router]);
  if (has === null) return null;
  return has ? <SpecPage id="W12" desktop={d12} mobile={m12} /> : <SpecPage id="W19" desktop={d19} mobile={m12} />;
}

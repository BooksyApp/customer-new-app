import type { ReactNode } from "react";

import { MeGate } from "@/components/account/MeGate";

/** Every /me page is the signed-in person's own: a signed-out visitor must never see the design's sample data. */
export default function MeLayout({ children }: { children: ReactNode }) {
  return <MeGate>{children}</MeGate>;
}

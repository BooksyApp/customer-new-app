import { cookies } from "next/headers";

import { api, type PublicSalon } from "@/lib/api";
import { cspNonce } from "@/lib/nonce";
import { marketParam } from "@/lib/market";

/**
 * Inlines the showcase + salon lists into the first HTML (window.__pre) so the client hydrators have their data on the
 * first tick instead of after hydration + two round trips. Best effort: slower than 1.2 s or failing = no script, the
 * client fetches as before. The key carries the market so a stale cookie on the client never reads the wrong list.
 */
export async function PrefetchSalons() {
  const country = marketParam((await cookies()).get("market")?.value);
  const cap = <T,>(p: Promise<T>, d: T) => Promise.race([p.catch(() => d), new Promise<T>((r) => setTimeout(() => r(d), 1200))]);
  const [sc, rest] = await Promise.all([cap(api.showcase(), null as PublicSalon[] | null), cap(api.salons({ country: country ?? "" }), null as PublicSalon[] | null)]);
  if (!sc || !rest) return null;
  const json = JSON.stringify({ k: country ?? "", sc, rest }).replace(/</g, "\\u003c");
  return <script nonce={await cspNonce()} dangerouslySetInnerHTML={{ __html: `window.__pre=${json}` }} />;
}

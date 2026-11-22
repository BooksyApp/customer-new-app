import { cookies } from "next/headers";

import { MARKET_COOKIE, marketParam } from "@/lib/market";

/** Server side: the visitor's country code, or undefined for all countries. */
export async function serverMarket(): Promise<string | undefined> {
  return marketParam((await cookies()).get(MARKET_COOKIE)?.value);
}

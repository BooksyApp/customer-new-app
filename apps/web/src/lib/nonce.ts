import { headers } from "next/headers";

/** The CSP nonce of this request (set by src/middleware.ts), for our own inline <script> tags. */
export async function cspNonce(): Promise<string | undefined> {
  return (await headers()).get("x-nonce") ?? undefined;
}

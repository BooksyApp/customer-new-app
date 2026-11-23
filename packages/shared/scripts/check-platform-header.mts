// Run: npx tsx packages/shared/scripts/check-platform-header.mts
import assert from "node:assert/strict";
import { withPlatform, createApi, PLATFORM_HEADER } from "../src/api/core.ts";

assert.equal((withPlatform("WEB_BOO").headers as Record<string, string>)[PLATFORM_HEADER], "WEB_BOO");
assert.equal((withPlatform("IOS_BOO", { headers: { A: "b" } }).headers as Record<string, string>).A, "b");
assert.equal(new Headers(withPlatform("ANDROID_BOO", { headers: new Headers({ A: "b" }) }).headers).get("x-platform"), "ANDROID_BOO");

let seen: Record<string, string> = {};
globalThis.fetch = (async (_u: string, init: RequestInit) => {
  seen = init.headers as Record<string, string>;
  return new Response("{}", { status: 200 });
}) as typeof fetch;
await createApi({ baseUrl: "http://x", getSession: () => null, renewSession: async () => null, platform: "ANDROID_BOO" }).request("/api/x");
assert.equal(seen[PLATFORM_HEADER], "ANDROID_BOO");
console.log("ok");

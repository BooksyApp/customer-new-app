import { PLATFORM_WEB, withPlatform } from "@booqi/shared/api/core";

/** The one place the web app marks its API requests: fetch + `X-PLATFORM: WEB_BOO` (browser and SSR). */
export function apiFetch(input: string, init?: RequestInit): Promise<Response> {
  return fetch(input, withPlatform(PLATFORM_WEB, init));
}

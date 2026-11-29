/** The visitor's position and the one-time location question. Position lives in memory + sessionStorage only; the answer to the pre-prompt in localStorage for 30 days. */
export type Pos = { lat: number; lng: number };
type Answer = "granted" | "denied" | "dismissed";
const AKEY = "booqi.loc.answer", PKEY = "booqi.loc.pos", TTL = 30 * 24 * 3600 * 1000;
let mem: Pos | null = null;
export const LOC_EVENT = "booqi:loc";

export function getAnswer(): Answer | null {
  try { const j = JSON.parse(localStorage.getItem(AKEY) ?? "null") as { a: Answer; t: number } | null; if (j && j.t > Date.now()) return j.a; localStorage.removeItem(AKEY); } catch { /* storage blocked */ }
  return null;
}
export function setAnswer(a: Answer) { try { localStorage.setItem(AKEY, JSON.stringify({ a, t: Date.now() + TTL })); } catch { /* storage blocked */ } }
export function getUserPos(): Pos | null {
  if (mem) return mem;
  try { const j = JSON.parse(sessionStorage.getItem(PKEY) ?? "null") as Pos | null; if (j && Number.isFinite(j.lat) && Number.isFinite(j.lng)) mem = j; } catch { /* storage blocked */ }
  return mem;
}
function store(p: Pos) { mem = p; try { sessionStorage.setItem(PKEY, JSON.stringify(p)); } catch { /* storage blocked */ } window.dispatchEvent(new CustomEvent(LOC_EVENT, { detail: p })); }
export const geoSupported = () => typeof navigator !== "undefined" && !!navigator.geolocation;
/** Asks the browser (call from a click). Resolves null when refused, unavailable or too slow. */
export function requestPos(): Promise<Pos | null> {
  return new Promise((res) => {
    if (!geoSupported()) return res(null);
    navigator.geolocation.getCurrentPosition((g) => { const p = { lat: g.coords.latitude, lng: g.coords.longitude }; store(p); res(p); }, () => res(null), { timeout: 8000, maximumAge: 300000 });
  });
}
/** Browser permission state without prompting: "granted" | "denied" | "prompt" | "unknown". */
export async function permState(): Promise<string> {
  try { return (await navigator.permissions.query({ name: "geolocation" as PermissionName })).state; } catch { return "unknown"; }
}
/** Returning visitor who already said yes: refresh the position silently (the browser does not ask again while the permission is granted). */
export async function restorePos() {
  if (getUserPos() || getAnswer() !== "granted" || !geoSupported()) return;
  if ((await permState()) === "granted") await requestPos();
}
export const HINT = "Yaxınlıq üçün məkan icazəsi lazımdır. Brauzerin ünvan sətrindəki kilid nişanından «Məkan»ı aktiv edin və səhifəni yeniləyin.";

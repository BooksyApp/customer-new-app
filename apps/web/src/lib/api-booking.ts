import { apiBase } from "./api";
import type { Id } from "./api";
import { apiFetch } from "./apiFetch";

/** The booking as an .ics file, fetched with the customer's token and handed to the browser. */
export async function downloadBookingIcs(token: string, bookingId: string): Promise<boolean> {
  try {
    const res = await apiFetch(`${apiBase()}/api/customer/bookings/${bookingId}/ics`, {
      headers: { Authorization: `Bearer ${token}` },
      cache: "no-store",
    });
    if (!res.ok) return false;
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `booking-${bookingId.slice(0, 8)}.ics`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    return true;
  } catch {
    return false;
  }
}

/** Best service for a free-text search ("haircut" -> "Women's Haircut"), or undefined. */
export function bestServiceMatch<T extends { id: Id; name: string }>(
  services: T[],
  q: string
): T | undefined {
  const norm = (v: string) => v.toLowerCase().normalize("NFKD").replace(/[^\p{L}\p{N}\s]/gu, " ").trim();
  const query = norm(q);
  if (!query) return undefined;
  const words = query.split(/\s+/).filter((w) => w.length > 1);
  let best: T | undefined;
  let bestScore = 0;
  for (const s of services) {
    const name = norm(s.name);
    let score = 0;
    if (name === query) score = 100;
    else if (name.includes(query)) score = 60 + query.length;
    else if (query.includes(name) && name.length > 2) score = 50;
    else score = words.filter((w) => name.includes(w)).length * 10;
    if (score > bestScore) {
      bestScore = score;
      best = s;
    }
  }
  return bestScore > 0 ? best : undefined;
}

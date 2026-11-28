import { api, type CustomerBooking as B } from "@/lib/api";
import { groupOf } from "@/lib/booking-status";

/** Local calendar day as yyyy-mm-dd. */
export const isoDay = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
/** Whole days from today to the booking's day (0 = today, 1 = tomorrow). */
export const dayDiff = (s: string) => Math.round((new Date(isoDay(new Date(s))).getTime() - new Date(isoDay(new Date())).getTime()) / 86400000);
/** Upcoming visits, soonest first. */
export const upcomingOf = (list: B[]) => list.filter((b) => groupOf(b) === "upcoming").sort((a, b) => a.startAt.localeCompare(b.startAt));
/** Everything that is not upcoming (done, cancelled, no-show), newest first. */
export const pastOf = (list: B[]) => list.filter((b) => groupOf(b) !== "upcoming").sort((a, b) => b.startAt.localeCompare(a.startAt));
/** The visits of the customer: one row per visit (a multi-service visit is merged by the API client). */
export const loadVisits = (token: string) => api.myBookings(token);

/** Combo id -> name, read from the profiles of the salons the bookings are with. A failed profile leaves its rows as they are. */
export async function loadComboNames(rows: B[]): Promise<Record<string, string>> {
  const combo: Record<string, string> = {};
  const companies = Array.from(new Set(rows.filter((b) => b.packageId).map((b) => b.companyId).filter(Boolean)));
  await Promise.all(companies.map(async (id) => {
    const sp = await api.salonProfile(id).catch(() => null);
    sp?.services.forEach((s) => { if (s.combo) combo[s.id] = s.name; });
  }));
  return combo;
}

/** A combo shows its own name; otherwise the services joined. */
export const visitTitle = (b: B, combo: Record<string, string> = {}) =>
  (b.packageId && combo[b.packageId]) || (b.visitServices?.length ? b.visitServices.join(" + ") : b.serviceName ?? "");

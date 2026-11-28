import type { CustomerBooking } from "./api";

export type BookingGroup = "upcoming" | "past" | "cancelled";

/**
 * Which list a booking belongs to, by when it starts and not only by what the server
 * says: a future-dated row the server calls COMPLETED is old data, not an appointment.
 */
export function groupOf(b: Pick<CustomerBooking, "status" | "startAt">, now = Date.now()): BookingGroup {
  if (b.status === "CANCELLED" || isClosedStatus(b.status)) return "cancelled";
  if (b.status === "COMPLETED" || b.status === "NO_SHOW") return "past";
  return new Date(b.startAt).getTime() > now ? "upcoming" : "past";
}

/** Declined, cancelled or never-showed: nothing left to do with the booking. */
export const isClosedStatus = (status: string) => /CANCEL|DECLIN|REJECT|NO_SHOW/i.test(status);

/** The status tag as the customer reads it (wording of apps/mobile bookingStatusTag). */
export function statusLabel(status: string): string {
  const s = status.toUpperCase();
  if (s === "PENDING") return "Təsdiq gözləyir";
  if (s === "CONFIRMED") return "Təsdiqlənib";
  if (s === "COMPLETED") return "Tamamlanıb";
  if (s === "NO_SHOW") return "Gəlmədiniz";
  if (/DECLIN|REJECT/.test(s)) return "Salon qəbul etmədi";
  if (s.includes("CANCEL")) return "Ləğv edilib";
  return status ? status.charAt(0).toUpperCase() + status.slice(1).toLowerCase().replace(/_/g, " ") : "";
}

export function canCancel(b: Pick<CustomerBooking, "status" | "startAt">, now = Date.now()): boolean {
  return (b.status === "CONFIRMED" || b.status === "PENDING") && new Date(b.startAt).getTime() > now;
}

export const STATUS_TONE: Record<string, string> = {
  CONFIRMED: "bg-[#dcfce7] text-[#166534]",
  COMPLETED: "bg-[#e5e7eb] text-[#374151]",
  CANCELLED: "bg-[#fee2e2] text-[#b91c1c]",
  PENDING: "bg-[#fef3c7] text-[#b45309]",
  NO_SHOW: "bg-[#e2e8f0] text-[#475569]",
};

import type { CustomerBooking } from "@/lib/api";

/**
 * R02 L-7, one-tap rebook: the same salon, service and team member already picked. The booking
 * page drops a service the salon no longer offers and a team member who has left, so an old
 * booking still lands on a working flow.
 */
export function rebookHref(b: Pick<CustomerBooking, "companyId" | "serviceId" | "staffId" | "visitItems">): string {
  // A multi-service visit books again from its first service; the rest are a tap away.
  const first = b.visitItems?.[0] ?? b;
  const q = new URLSearchParams();
  if (first.serviceId) {
    q.set("serviceId", String(first.serviceId));
    if (first.staffId) q.set("staffId", String(first.staffId));
  }
  return `/salon/${b.companyId}/book${q.size ? `?${q}` : ""}`;
}

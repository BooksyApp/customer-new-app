import { lookPage, request, type Look } from "./api";

/** A salon's approved looks (public, newest first). [] on any failure or when the salon has none. */
export const salonLooks = (salonId: string, limit = 24): Promise<Look[]> =>
  request<unknown>(`/api/public/studios/${encodeURIComponent(salonId)}/looks?limit=${limit}`).then((p) => lookPage(p).items).catch(() => [] as Look[]);

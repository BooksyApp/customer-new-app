import { request } from "./api";

/** The signed-in customer's inbox (GET /api/notifications/inbox). Every field is optional on the wire. */
export type InboxItem = { id: string; title: string; body: string; route: string | null; bookingId: string | null; conversationId: string | null; at: string | null; read: boolean };

const s = (v: unknown): string | null => (v == null || v === "" ? null : String(v));
const dataOf = (v: unknown): Record<string, unknown> => {
  if (v && typeof v === "object") return v as Record<string, unknown>;
  if (typeof v === "string" && v.trim().startsWith("{")) { try { const o = JSON.parse(v); return o && typeof o === "object" ? o : {}; } catch { return {}; } }
  return {};
};
const norm = (r: any): InboxItem => {
  const d = dataOf(r?.data);
  return { id: String(r?.id ?? ""), title: String(r?.title ?? ""), body: String(r?.body ?? ""), route: s(d.route), bookingId: s(d.bookingId), conversationId: s(d.conversationId), at: s(r?.createdAtInstant) ?? s(r?.createdAt), read: !!(r?.readAtInstant ?? r?.readAt) };
};

export const notificationsApi = {
  inbox: (token: string) =>
    request<any>("/api/notifications/inbox?limit=50", "GET", undefined, token).then((r): InboxItem[] =>
      (Array.isArray(r?.items) ? r.items : []).map(norm).filter((x: InboxItem) => x.id).sort((a: InboxItem, b: InboxItem) => (Date.parse(b.at ?? "") || 0) - (Date.parse(a.at ?? "") || 0))),
  readAll: (token: string) => request<void>("/api/notifications/inbox/read", "POST", undefined, token).catch(() => undefined),
  read: (token: string, id: string) => request<void>(`/api/notifications/inbox/${encodeURIComponent(id)}/read`, "POST", undefined, token).catch(() => undefined),
};

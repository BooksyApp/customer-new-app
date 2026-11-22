import { request } from "./api";
import type { Id } from "./api";

export type TicketCategory = "BOOKING" | "PAYMENT" | "ACCOUNT" | "SALON_PROFILE" | "BUG" | "FEEDBACK" | "OTHER";
export type TicketStatus = "NEW" | "OPEN" | "WAITING_ON_USER" | "RESOLVED" | "CLOSED";

/** Categories a customer can pick (salon-profile is a salon-side topic). */
export const CUSTOMER_CATEGORIES: TicketCategory[] = ["BOOKING", "PAYMENT", "ACCOUNT", "BUG", "FEEDBACK", "OTHER"];

export type Ticket = {
  ref: string;
  category: TicketCategory;
  subject: string;
  status: TicketStatus;
  name: string | null;
  email: string;
  bookingRef: string | null;
  createdAt: string;
  updatedAt: string;
  lastMessageAt: string;
  resolvedAt: string | null;
};

export type TicketMessage = {
  id: Id;
  authorType: "USER" | "ADMIN" | "SYSTEM";
  authorName: string | null;
  body: string;
  createdAt: string;
};

export type TicketThread = { ticket: Ticket; messages: TicketMessage[] };

export const supportApi = {
  create: (
    token: string,
    body: { category: TicketCategory; subject: string; message: string; bookingRef?: string; locale?: string }
  ) => request<Ticket>("/api/support/tickets", "POST", body, token),

  list: (token: string) => request<Ticket[]>("/api/support/tickets", "GET", undefined, token),

  get: (token: string, ref: string) =>
    request<TicketThread>(`/api/support/tickets/${encodeURIComponent(ref)}`, "GET", undefined, token),

  reply: (token: string, ref: string, body: string) =>
    request<TicketThread>(`/api/support/tickets/${encodeURIComponent(ref)}/replies`, "POST", { body }, token),

  // Signed-out: open a ticket by email; read and reply through the signed link from the email.
  createGuest: (body: {
    email: string;
    name?: string;
    category: TicketCategory;
    subject: string;
    message: string;
    locale?: string;
    website?: string;
  }) => request<{ ref: string; status: string }>("/api/public/support/tickets", "POST", body),

  guestGet: (ref: string, sig: string) =>
    request<TicketThread>(`/api/public/support/tickets/${encodeURIComponent(ref)}?t=${encodeURIComponent(sig)}`),

  guestReply: (ref: string, sig: string, body: string) =>
    request<TicketThread>(
      `/api/public/support/tickets/${encodeURIComponent(ref)}/replies?t=${encodeURIComponent(sig)}`,
      "POST",
      { body }
    ),
};

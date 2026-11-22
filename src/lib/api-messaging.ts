import { request } from "./api";
import type { Id } from "./api";

/** FG-W4-04: one conversation with a salon, as the customer sees it. */
export type MessagingConversation = {
  conversationId: string;
  salonName: string;
  unread: number;
  lastMessageAt: string | null;
};

export type MessagingMessage = {
  messageId: string;
  /** true when the salon wrote it; false when the signed-in customer did. */
  fromSalon: boolean;
  body: string;
  sentAt: string;
  /** Client-only: not yet confirmed by the server, or failed. */
  status?: "sending" | "failed";
};

export type MessagingThread = {
  conversationId: string;
  salonName: string;
  /** false when the salon has blocked this customer from messaging. */
  canSend: boolean;
  messages: MessagingMessage[];
};

export const MESSAGE_MAX = 1000;

export const messagingApi = {
  /** "Salona yaz": creates the thread on first use, returns it on every later call. */
  open: (token: string, salonId: Id) =>
    request<MessagingThread>(`/api/messaging/salons/${encodeURIComponent(salonId)}/conversation`, "POST", {}, token),

  list: (token: string) => request<MessagingConversation[]>("/api/messaging/conversations", "GET", undefined, token),

  get: (token: string, conversationId: string) =>
    request<MessagingThread>(`/api/messaging/conversations/${encodeURIComponent(conversationId)}`, "GET", undefined, token),

  send: (token: string, conversationId: string, body: string) =>
    request<MessagingMessage>(
      `/api/messaging/conversations/${encodeURIComponent(conversationId)}/messages`,
      "POST",
      { body },
      token
    ),

  /** The badge: unread messages across all of the caller's conversations. */
  unread: (token: string) => request<{ unread: number }>("/api/messaging/unread-count", "GET", undefined, token),

  markRead: (token: string, conversationId: string) =>
    request<void>(`/api/messaging/conversations/${encodeURIComponent(conversationId)}/read`, "POST", undefined, token),

  report: (token: string, conversationId: string, reason: string) =>
    request<{ reportId: string }>(
      `/api/messaging/conversations/${encodeURIComponent(conversationId)}/reports`,
      "POST",
      { reason },
      token
    ),
};

import { apiBase, request } from "./api";
import { apiFetch } from "./apiFetch";

export type Profile = {
  email: string;
  firstName: string | null;
  lastName: string | null;
  fullName: string;
  phone: string | null;
  /** The customer's own photo (an /api/public/uploads URL; add ?w=320 for a small one), or null. */
  photoUrl?: string | null;
};

export type Payment = {
  id: string;
  bookingId: string | null;
  salonName: string;
  serviceName: string | null;
  amount: number;
  currency: string | null;
  method: "SALON" | "CARD_DEPOSIT" | "GIFT_CARD" | "POINTS";
  paidAt: string;
  receiptUrl: string;
};

export type NotifChannels = { email: boolean; sms: boolean; push: boolean };
export type NotifPrefs = Record<"BOOKING_REMINDER" | "BOOKING_CHANGE" | "SALON_NEWS" | "LOOKS_STORIES" | "MESSAGES" | "SUPPORT_REPLY", NotifChannels>;

/** FG-W6-03: a card saved with Stripe. Only the brand and last four are known here. */
export type SavedCard = {
  id: string;
  brand: string | null;
  last4: string | null;
  exp_month: number | null;
  exp_year: number | null;
  is_default: boolean;
};

export const accountApi = {
  /** JPEG or PNG, up to 5 MB. */
  async setPhoto(token: string, file: File): Promise<{ photoUrl: string }> {
    const fd = new FormData();
    fd.append("file", file);
    const res = await apiFetch(`${apiBase()}/api/auth/me/photo`, { method: "POST", headers: { Authorization: `Bearer ${token}` }, body: fd });
    if (!res.ok) throw new Error(`photo ${res.status}`);
    return res.json();
  },

  removePhoto: (token: string) => request<void>("/api/auth/me/photo", "DELETE", undefined, token),

  payments: (token: string, page = 0) =>
    request<{ items: Payment[]; hasMore: boolean }>(`/api/customer/payments?page=${page}`, "GET", undefined, token),

  /** The receipt needs the bearer token, so it is fetched and shown in a tab the click already opened. */
  async openReceipt(token: string, url: string, tab: Window | null): Promise<void> {
    const res = await apiFetch(`${apiBase()}${url}`, { headers: { Authorization: `Bearer ${token}` } });
    if (!res.ok) { tab?.close(); throw new Error(`receipt ${res.status}`); }
    const href = URL.createObjectURL(new Blob([await res.text()], { type: "text/html" }));
    if (tab) tab.location.href = href; else window.open(href, "_blank");
  },

  notificationPrefs: (token: string) => request<NotifPrefs>("/api/customer/notification-preferences", "GET", undefined, token),

  updateNotificationPrefs: (token: string, body: Partial<Record<keyof NotifPrefs, Partial<NotifChannels>>>) =>
    request<NotifPrefs>("/api/customer/notification-preferences", "PUT", body, token),

  cards: (token: string) => request<SavedCard[]>("/api/customer/payment-methods", "GET", undefined, token),

  /** Stripe-hosted page that saves a card; the card number never touches booqi. */
  startCardSetup: (token: string, successUrl: string, cancelUrl: string) =>
    request<{ url: string }>("/api/customer/payment-methods/setup-session", "POST", { successUrl, cancelUrl }, token),

  finishCardSetup: (token: string, sessionId: string) =>
    request<unknown>("/api/customer/payment-methods/setup-session/finish", "POST", { sessionId }, token),

  makeCardDefault: (token: string, id: string) =>
    request<void>(`/api/customer/payment-methods/${id}/default`, "PUT", undefined, token),

  removeCard: (token: string, id: string) =>
    request<void>(`/api/customer/payment-methods/${id}`, "DELETE", undefined, token),

  profile: (token: string) => request<Profile>("/api/auth/me", "GET", undefined, token),

  updateProfile: (token: string, body: { firstName?: string; lastName?: string; phone?: string; preferredLocale?: string }) =>
    request<Profile>("/api/auth/me", "PUT", body, token),

  changePassword: (token: string, currentPassword: string, newPassword: string) =>
    request<{ changed: boolean; message: string }>(
      "/api/auth/change-password",
      "POST",
      { currentPassword, newPassword },
      token
    ),

  /** Everything the salons hold about this customer, saved as a JSON file (right of access). */
  async exportMyData(token: string): Promise<void> {
    const res = await apiFetch(`${apiBase()}/api/customer/privacy/export`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!res.ok) throw new Error(`export ${res.status}`);
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "booqi-my-data.json";
    a.click();
    URL.revokeObjectURL(url);
  },

  /** Erases the personal data every salon holds, and the login. Irreversible; the server wants the word. */
  eraseMyData: (token: string) =>
    request<{ erasedSalonRecords: number }>("/api/customer/privacy/erase", "POST", { confirm: "ERASE" }, token),

  /** Closes the account; the password is the confirmation. */
  deleteAccount: (token: string, password: string) =>
    request<{ deleted: boolean }>("/api/auth/me", "DELETE", { password }, token),

  cancelBooking: (token: string, id: string, reason?: string) =>
    request<unknown>(
      `/api/customer/bookings/${id}/cancel`,
      "POST",
      reason ? { reason: "OTHER", note: reason } : undefined,
      token
    ),

  /** The .ics needs the bearer token, so it is fetched and saved as a file. */
  async downloadIcs(token: string, id: string): Promise<void> {
    const res = await apiFetch(`${apiBase()}/api/customer/bookings/${id}/ics`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!res.ok) throw new Error("Could not create the calendar file");
    const url = URL.createObjectURL(await res.blob());
    const a = document.createElement("a");
    a.href = url;
    a.download = `booqi-${id}.ics`;
    a.click();
    URL.revokeObjectURL(url);
  },
};

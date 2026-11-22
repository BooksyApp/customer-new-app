import { request } from "./api";

/** The booqi balance: one wallet per customer, usable at every salon. All routes 404 while the platform has it off. */
export type WalletView = { balance: number; currency: string; topupMin: number; topupMax: number };
export type WalletTxn = {
  id: number;
  type: "TOPUP" | "PAYMENT" | "REFUND" | "ADJUSTMENT";
  amount: number;
  balance_after: number;
  created_at: string;
  business_name?: string | null;
};

export const walletApi = {
  view: (token: string) => request<WalletView>("/api/customer/booqi-balance", "GET", undefined, token),
  history: (token: string, page = 0) =>
    request<{ items: WalletTxn[]; hasMore: boolean }>(`/api/customer/booqi-balance/transactions?page=${page}`, "GET", undefined, token),
  topup: (token: string, amount: number, successUrl: string, cancelUrl: string) =>
    request<{ url: string }>("/api/customer/booqi-balance/topup", "POST", { amount, successUrl, cancelUrl }, token),
  /** After the payment page: the server asks the provider, then credits once. */
  confirmTopup: (token: string, sessionId: string) =>
    request<WalletView>("/api/customer/booqi-balance/topup/confirm", "POST", { sessionId }, token),
  payCode: (token: string) =>
    request<{ code: string; expiresAt: string; expiresInSeconds: number }>("/api/customer/booqi-balance/pay-code", "POST", undefined, token),
};

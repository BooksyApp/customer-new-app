import { request, normalizeSalon, type Salon } from './api';

export type SearchSalon = Salon & {
  openNow: boolean;
  matchedService: { name: string; price: number; durationMinutes: number } | null;
};

const toSearch = (r: any): SearchSalon | null => {
  const s = normalizeSalon(r);
  if (!s) return null;
  const m = r?.matchedService;
  return {
    ...s,
    openNow: r.openNow === true,
    matchedService: m && typeof m.name === 'string' ? { name: m.name, price: Number(m.price) || 0, durationMinutes: Number(m.durationMinutes) || 0 } : null,
  };
};
const list = (rows: unknown) => (Array.isArray(rows) ? rows : []).map(toSearch).filter((x): x is SearchSalon => !!x);

/**
 * Salon list for the search screen. No query and no date: the showcase rail.
 * Otherwise GET /api/public/studios, where `q` is service text and `date` a salon-local day (YYYY-MM-DD).
 * Errors are thrown so the screen can show its error state.
 */
export function searchSalons({ q, date, limit = 24 }: { q?: string; date?: string; limit?: number }): Promise<SearchSalon[]> {
  if (!q && !date) return request<unknown[]>(`/api/public/salons/showcase?limit=${limit}`).then(list);
  const parts = [`limit=${limit}`];
  if (q) parts.push(`q=${encodeURIComponent(q)}`);
  if (date) parts.push(`date=${date}`);
  return request<unknown[]>(`/api/public/studios?${parts.join('&')}`).then(list);
}

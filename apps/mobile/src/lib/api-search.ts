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

/** Next free salon-local ISO times per salon id (max 12 ids). Missing ids are left out; errors give an empty map. */
export function nextFreeSlots(ids: string[]): Promise<Record<string, string[]>> {
  if (!ids.length) return Promise.resolve({});
  return request<Record<string, unknown>>(`/api/public/salons/next-free-slots?ids=${ids.slice(0, 12).map(encodeURIComponent).join(',')}&limit=6`)
    .then((m) => Object.fromEntries(Object.entries(m ?? {}).map(([k, v]) => [k, Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []])))
    .catch(() => ({}));
}

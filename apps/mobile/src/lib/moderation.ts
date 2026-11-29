import { useEffect, useState } from 'react';
import { request, str } from './api';
import { getSession, onSession } from './session';
import { invalidate, onInvalidate } from './live';

/**
 * Report + block for content made by others (App Store Guideline 1.2).
 * Blocks live on the server (/api/customer/blocks) and are mirrored here so a blocked salon's looks, stories and chat, or a hidden
 * review, disappear at once without waiting for a reload. The server filters the same content on the next load.
 */
export type ReportTarget = 'LOOK' | 'STORY' | 'REVIEW' | 'CONVERSATION' | 'SALON';
export type ReportReason = 'SPAM' | 'ABUSE' | 'NUDITY' | 'FAKE' | 'OTHER';
export const REASONS: ReportReason[] = ['SPAM', 'ABUSE', 'NUDITY', 'FAKE', 'OTHER'];
export type Block = { id: string; targetType: 'SALON' | 'USER'; salonId: string | null; name: string | null; createdAt: string | null };

/** What the sheet acts on. `salonId` enables "Blokla" (block the salon); a REVIEW offers "Bu istifadəçini gizlət" instead. */
export type ModTarget = {
  type: ReportTarget; id: string; salonId?: string | null; salonName?: string | null; authorName?: string | null; blocked?: boolean;
  /** Called when the sheet closes (the story viewer resumes its timer). */
  onClose?: () => void;
};

const norm = (r: any): Block => ({
  id: String(r?.id ?? ''), targetType: r?.targetType === 'USER' ? 'USER' : 'SALON', salonId: str(r?.salonId), name: str(r?.name), createdAt: str(r?.createdAt),
});

export const modApi = {
  report: (tk: string, targetType: ReportTarget, targetId: string, reason: ReportReason, note?: string) =>
    request<{ id: string }>('/api/customer/reports', 'POST', { targetType, targetId, reason, ...(note?.trim() ? { note: note.trim().slice(0, 500) } : {}) }, tk),
  blocks: (tk: string) => request<any[]>('/api/customer/blocks', 'GET', undefined, tk).then((r) => (Array.isArray(r) ? r : []).map(norm)),
  block: (tk: string, targetType: 'SALON' | 'USER', targetId: string) => request<any>('/api/customer/blocks', 'POST', { targetType, targetId }, tk).then(norm),
  unblock: (tk: string, id: string) => request<void>(`/api/customer/blocks/${encodeURIComponent(id)}`, 'DELETE', undefined, tk),
  unblockSalon: (tk: string, salonId: string) => request<void>(`/api/customer/blocks/salons/${encodeURIComponent(salonId)}`, 'DELETE', undefined, tk),
};

// ---------- local mirror ----------
type State = { salons: Set<string>; reviews: Set<string> };
let state: State = { salons: new Set(), reviews: new Set() };
const subs = new Set<(s: State) => void>();
const emit = () => { state = { salons: new Set(state.salons), reviews: new Set(state.reviews) }; subs.forEach((f) => f(state)); };
export const blockedNow = () => state;
export const isSalonBlocked = (salonId?: string | null) => !!salonId && state.salons.has(String(salonId));
export const isReviewHidden = (reviewId?: string | null) => !!reviewId && state.reviews.has(String(reviewId));
export function onBlocks(f: (s: State) => void) { subs.add(f); return () => { subs.delete(f); }; }
/** Re-renders when a block or unblock happens anywhere in the app. */
export function useBlocks(): State {
  const [s, setS] = useState(state);
  useEffect(() => onBlocks(setS), []);
  return s;
}

let loadedFor: string | null = null;
const same = (a: Set<string>, b: Set<string>) => a.size === b.size && [...a].every((x) => b.has(x));
/** Loads the signed-in customer's salon blocks (once per session, or again with force). Emits only when the set really changed. */
export async function syncBlocks(force = false) {
  const tk = getSession()?.token;
  if (!tk) { if (state.salons.size || state.reviews.size) { state = { salons: new Set(), reviews: new Set() }; emit(); } loadedFor = null; return [] as Block[]; }
  if (!force && loadedFor === tk) return null;
  loadedFor = tk;
  try {
    const rows = await modApi.blocks(tk);
    const salons = new Set(rows.filter((b) => b.targetType === 'SALON' && b.salonId).map((b) => b.salonId!));
    if (!same(salons, state.salons)) { state.salons = salons; emit(); }
    return rows;
  } catch { loadedFor = null; return null; }
}
onSession(() => { syncBlocks().catch(() => {}); });
// Back from the background (or any full refresh): pick up blocks made on another device.
onInvalidate((t) => { if (t.has('feed') && getSession()?.token) syncBlocks(true).catch(() => {}); });

/**
 * Every block / unblock: the local mirror changes first (all lists filter through useBlocks() at once), the server call follows and
 * is rolled back on failure, then every screen that shows salon content reloads from the server (src/lib/live.ts topic 'feed'),
 * so unblocked content comes back without a restart.
 */
async function optimistic<T>(apply: () => void, call: () => Promise<T>): Promise<T> {
  const before: State = { salons: new Set(state.salons), reviews: new Set(state.reviews) };
  apply(); emit();
  try {
    const r = await call();
    invalidate('feed', 'chat', 'blocks');
    return r;
  } catch (e) { state = before; emit(); throw e; }
}
export const blockSalon = (tk: string, salonId: string) =>
  optimistic(() => { state.salons.add(String(salonId)); }, () => modApi.block(tk, 'SALON', salonId));
export const hideReviewAuthor = (tk: string, reviewId: string) =>
  optimistic(() => { state.reviews.add(String(reviewId)); }, () => modApi.block(tk, 'USER', reviewId));
/** A hidden review author is stored by user on the server, by review here: an unblock drops the local review mask; the reload re-filters the rest. */
export const unblock = (tk: string, b: Block) =>
  optimistic(() => { if (b.salonId) state.salons.delete(b.salonId); if (b.targetType === 'USER') state.reviews.clear(); }, () => modApi.unblock(tk, b.id));
export const unblockSalon = (tk: string, salonId: string) =>
  optimistic(() => { state.salons.delete(String(salonId)); }, () => modApi.unblockSalon(tk, salonId));

// ---------- the one sheet for the whole app ----------
let openSheet: ((t: ModTarget) => void) | null = null;
export const registerModerationSheet = (f: ((t: ModTarget) => void) | null) => { openSheet = f; };
/** Opens the report/block sheet for this target (the host is mounted once in app/_layout). */
export const moderate = (t: ModTarget) => openSheet?.(t);

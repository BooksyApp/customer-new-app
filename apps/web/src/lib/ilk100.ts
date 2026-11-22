/**
 * LR-14 / PO-2: the "İlk 100" founding-salon cohort on the customer site.
 *
 * Everything is behind the `ilk100_home` platform flag (admin → Flags): off, and no badge
 * or rail appears anywhere. Membership comes from the API when it sends it (`ilk100: true`
 * or `ilk100Status: "live"`), else from the v1 list in NEXT_PUBLIC_ILK100_SALONS (comma-
 * separated slugs or ids). Deliberately not `featured_until`: that is paid placement,
 * says "Promoted" on the card and rotates five at most.
 */
const LISTED = new Set(
  (process.env.NEXT_PUBLIC_ILK100_SALONS ?? "")
    .split(",")
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean)
);

export const ILK100_FLAG = "ilk100_home";

/** True when the raw API row or the v1 list says this salon is in the cohort. */
export function ilk100Member(raw: { id?: unknown; slug?: unknown; ilk100?: unknown; ilk100Status?: unknown }): boolean {
  if (raw.ilk100 === true) return true;
  if (typeof raw.ilk100Status === "string" && raw.ilk100Status.toLowerCase() === "live") return true;
  const id = raw.id != null ? String(raw.id).toLowerCase() : "";
  const slug = typeof raw.slug === "string" ? raw.slug.toLowerCase() : "";
  return (id !== "" && LISTED.has(id)) || (slug !== "" && LISTED.has(slug));
}

export function ilk100On(flags: Record<string, boolean> | null | undefined): boolean {
  return flags?.[ILK100_FLAG] === true;
}

/** The salons with the badge turned on when the flag is; every badge off when it is not. */
export function withIlk100<T extends { ilk100Member?: boolean; ilk100?: boolean }>(salons: T[], on: boolean): T[] {
  return salons.map((s) => ({ ...s, ilk100: on && s.ilk100Member === true }));
}

/**
 * The rail's share: every member gets the same exposure. The list is rotated by a slot that
 * moves every `slotMinutes`, so over a day each salon leads the rail as often as any other.
 */
export function ilk100Rotation<T>(members: T[], size = 12, now = Date.now(), slotMinutes = 10): T[] {
  if (members.length <= size) {
    const k = members.length ? Math.floor(now / (slotMinutes * 60000)) % members.length : 0;
    return [...members.slice(k), ...members.slice(0, k)];
  }
  const start = (Math.floor(now / (slotMinutes * 60000)) * size) % members.length;
  return Array.from({ length: size }, (_, i) => members[(start + i) % members.length]);
}

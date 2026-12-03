/** A salon's categories, primary first: `categories` when the server sends it, else the single `category`. */
export function salonCategories(s: { categories?: string[] | null; category?: string | null }): string[] {
  if (s.categories && s.categories.length) return s.categories;
  return s.category ? [s.category] : [];
}

/** "hair-salon" -> "Hair salon" (a label the catalog did not provide; names and labels pass through). */
export function categoryText(c: string): string {
  if (!/^[a-z0-9]+(-[a-z0-9]+)+$/.test(c)) return c;
  const t = c.replace(/-/g, " ");
  return t.charAt(0).toUpperCase() + t.slice(1);
}

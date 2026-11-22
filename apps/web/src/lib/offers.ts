/**
 * Whether an offer is still true right now.
 *
 * The server refuses to report an expired one, so this is not a second opinion — it is
 * about data the page is already holding. A cached list, or a tab left open over midnight,
 * would go on advertising a price that ended, and the customer would find out at the
 * salon. One date check, everywhere a badge is drawn.
 *
 * An offer with no end date runs until the salon stops it, so no date means "still on".
 */
export function offerStillRunning(endsOn?: string | null): boolean {
  if (!endsOn) return true;
  // Calendar days, not instants: an offer ending today is on all day, in the viewer's own
  // timezone, which is where they are standing.
  const now = new Date();
  const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(
    now.getDate()
  ).padStart(2, "0")}`;
  return String(endsOn).slice(0, 10) >= today;
}

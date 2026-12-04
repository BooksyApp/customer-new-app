import Link from "next/link";

/** Phones: the spec pages draw their own header; plain pages (legal, categories) get this slim one: logo and search. */
export function MobileTopBar() {
  return (
    <div className="sticky top-0 z-30 -mx-4 mb-3 flex h-14 items-center justify-between bg-canvas/95 px-4 backdrop-blur md:hidden">
      <Link href="/" aria-label="booqi" className="flex h-11 items-center">
        <img src="/img/booqi-wordmark.svg" alt="booqi" style={{ height: 26 }} />
      </Link>
      <Link href="/search" aria-label="Axtar" className="flex h-11 w-11 items-center justify-center rounded-full border border-line bg-surface text-ink">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
      </Link>
    </div>
  );
}

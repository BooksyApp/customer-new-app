import { ICON_PATHS } from "@/lib/icons.generated";

/** Icons come from packages/shared/icons/svg (Solar, CC BY 4.0) via `npm run icons`. Legacy names map onto library names. */
const ALIAS: Record<string, string> = { compass: "home", looks: "spark", right: "chev", left: "back", down: "chevd" };
export function Icon({ n, s = 20, fill, className }: { n: string; s?: number; fill?: boolean; className?: string }) {
  const key = (ALIAS[n] ?? n) as keyof typeof ICON_PATHS;
  const [rest, bold] = ICON_PATHS[key] ?? ICON_PATHS.star;
  if (fill && bold) return <svg width={s} height={s} viewBox="0 0 24 24" aria-hidden className={className}><path d={bold} fill="currentColor" fillRule="evenodd" /></svg>;
  const sw = Math.min(2.4, Math.max(1.5, 38.4 / s)); // ~1.6px on screen
  return (
    <svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round" aria-hidden className={className}>
      <path d={rest} />
    </svg>
  );
}

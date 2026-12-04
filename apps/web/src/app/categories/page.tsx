import Link from "next/link";

import { api } from "@/lib/api";
import { pageMeta } from "@/lib/seo";

export const metadata = pageMeta({
  title: "Bütün kateqoriyalar | booqi",
  description: "Saç, dırnaq, kirpik, barber, qaş, makiyaj, spa və daha çox: xidmət növünü seç, salonları gör.",
  path: "/categories",
});
export const dynamic = "force-dynamic";

/** One line-icon set for every category (24px grid, 1.8 stroke), keyed by slug or name. */
const ICONS: [RegExp, string][] = [
  [/barber/i, "M4 13c2.5 0 3.5-2 5-2s2 1 3 1 1.5-1 3-1 2.5 2 5 2M12 12c-1 2.5-3.5 4-7 3.5M12 12c1 2.5 3.5 4 7 3.5"],
  [/hair-removal|removal|epil/i, "M7 4h10v5H7zM9 9v11M15 9v11M9 15h6M5 6.5H3M21 6.5h-2"],
  [/hair|saç/i, "M5 3h14v5a7 7 0 0 1-14 0zM5 8h14M8 3v5M11 3v5M14 3v5M17 3v5M12 15v6"],
  [/nail|dırnaq/i, "M9 3h6v4H9zM8 7h8l1 4v9a1 1 0 0 1-1 1H8a1 1 0 0 1-1-1v-9zM10 14h4"],
  [/brow|lash|kirpik|qaş/i, "M2.5 13S6 7 12 7s9.5 6 9.5 6-3.5 6-9.5 6-9.5-6-9.5-6zM12 15.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5zM5 8 3.5 6M8.5 6 8 3.8M12 5.5V3M15.5 6 16 3.8M19 8l1.5-2"],
  [/skin|facial|kosmet/i, "M10 3h4v3l-1 1v3a4 4 0 1 1-2 0V7l-1-1zM12 15v.01M18 4l.5 1.5L20 6l-1.5.5L18 8l-.5-1.5L16 6l1.5-.5z"],
  [/massage|masaj/i, "M6 20h12M7.5 20a4.5 2.5 0 0 1 9 0M8.5 15.5a3.5 2 0 0 1 7 0M12 13.5a2 1.5 0 1 0 0-3 2 1.5 0 0 0 0 3z"],
  [/spa|wellness/i, "M12 20c-4.5 0-8-2.5-8-6 2.5 0 5.5 1 8 4 2.5-3 5.5-4 8-4 0 3.5-3.5 6-8 6zM12 18c-2-2-3-4.5-3-7 0-3 3-6 3-6s3 3 3 6c0 2.5-1 5-3 7z"],
  [/aesthetic|estetik/i, "m18 3 3 3M19.5 4.5 15 9M9 21l1.5-1.5M17 7l-9.5 9.5-3 .5.5-3L14.5 4.5zM11 8l2 2M8.5 10.5l2 2"],
  [/make|makiyaj/i, "M9 21h6V12H9zM10 12V7l4-3v8M9 16h6"],
  [/tattoo|tatu|pierc/i, "M14.5 3.5 20.5 9.5M13 5l6 6-6.5 6.5-6-6zM6.5 11.5 4 14l6 6 2.5-2.5M5 19l-2 2"],
  [/dental|stomat/i, "M8 3C5 3 4 5 4 7.5c0 3 1.5 4.5 2 7S7 21 8.5 21s1.5-5 3.5-5 2 5 3.5 5 2-4 2.5-6.5 2-4 2-7C20 5 19 3 16 3c-1.7 0-2.6 1-4 1S9.7 3 8 3z"],
  [/fitness|yoga|yoqa/i, "M6.5 6.5v11M17.5 6.5v11M3.5 9v6M20.5 9v6M6.5 12h11"],
  [/pet|heyvan/i, "M12 20c-3 0-5-1.5-5-3.5S9.5 12 12 12s5 2.5 5 4.5-2 3.5-5 3.5zM6 11a1.8 2.2 0 1 0 0-4.4A1.8 2.2 0 0 0 6 11zM18 11a1.8 2.2 0 1 0 0-4.4 1.8 2.2 0 0 0 0 4.4zM9.5 7.5a1.8 2.2 0 1 0 0-4.4 1.8 2.2 0 0 0 0 4.4zM14.5 7.5a1.8 2.2 0 1 0 0-4.4 1.8 2.2 0 0 0 0 4.4z"],
];
const FALLBACK = "M12 3l1.8 4.7L18.5 9.5l-4.7 1.8L12 16l-1.8-4.7L5.5 9.5l4.7-1.8zM18.5 15l.8 2.2 2.2.8-2.2.8-.8 2.2-.8-2.2-2.2-.8 2.2-.8z";
const iconOf = (k: string) => ICONS.find(([re]) => re.test(k))?.[1] ?? FALLBACK;

/** Photos the site already has; categories without one get their line icon in the same circle. */
const ART: [RegExp, string][] = [
  [/hair-removal|epil/i, ""], [/hair|saç|sac/i, "hair"], [/nail|dırnaq/i, "nails"], [/barber|bərbər/i, "barber"],
  [/brow|lash|kirpik|qaş/i, "lashes"], [/make|makiyaj/i, "makeup"], [/spa|wellness|sağlamlıq/i, "spa"], [/skin|kosmet|facial/i, "facial"],
  [/massage|masaj/i, "spa"],
];
const artOf = (k: string) => ART.find(([re]) => re.test(k))?.[1] || "";

type Row = { name: string; label: string; slug?: string; salonCount?: number };

/** Every category, as small tiles: a picture and the name, in the order set in admin (Categories). */
export default async function CategoriesPage() {
  const rows = (await api.categories("az")) as Row[];
  return (
    <div className="wrap py-8 md:py-12">
      <nav aria-label="breadcrumb" className="mb-3 text-[13px] text-muted">
        <Link href="/" className="hover:text-ink">Ana səhifə</Link> / <span className="text-ink">Kateqoriyalar</span>
      </nav>
      <h1 className="h1">Bütün kateqoriyalar</h1>
      <div className="mt-6 grid grid-cols-3 gap-3 sm:grid-cols-4 lg:grid-cols-6">
        {rows.map((c, i) => {
          const key = `${c.slug ?? ""} ${c.name}`;
          const art = artOf(key);
          return (
            <Link key={c.name} href={`/search?category=${encodeURIComponent(c.name)}`}
              className={`cat c${(i % 4) + 1} group relative overflow-hidden text-ink shadow-[0_1px_0_rgba(255,255,255,.7)_inset] transition duration-300 hover:-translate-y-1 hover:shadow-photo active:scale-[.98]`}
              style={{ height: 148, gap: 10, fontSize: 14, textAlign: "center", borderRadius: 24 }}>
              <span aria-hidden className="pointer-events-none absolute inset-0 bg-gradient-to-br from-white/70 via-white/10 to-transparent" />
              <svg aria-hidden className="pointer-events-none absolute -bottom-3 -right-3 h-24 w-24 text-vtext opacity-[.09] transition duration-500 group-hover:rotate-6 group-hover:scale-110" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round"><path d={iconOf(key)} /></svg>
              {art
                ? <img src={`/art/cat-${art}.webp`} alt="" className="relative shadow-[0_6px_16px_rgba(60,40,120,.18)] transition duration-300 group-hover:scale-105" style={{ width: 68, height: 68 }} />
                : <span aria-hidden className="relative flex h-[68px] w-[68px] items-center justify-center rounded-full border-[3px] border-white bg-white text-vtext shadow-[0_6px_16px_rgba(60,40,120,.18)] transition duration-300 group-hover:scale-105">
                    <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d={iconOf(key)} /></svg>
                  </span>}
              <span className="relative font-extrabold leading-tight tracking-[-0.01em]">{c.label}</span>
            </Link>
          );
        })}
      </div>
    </div>
  );
}

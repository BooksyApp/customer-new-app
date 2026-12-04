import Link from "next/link";

import { CategoryFilter } from "@/components/CategoryFilter";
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

/** What people actually book there, so a tile says more than its name (and the filter finds "manikür"). */
const HINT: Record<string, string> = {
  "hair-salon": "Saç kəsimi, boya, fen, düzləşdirmə",
  barbershop: "Kişi saç kəsimi, saqqal, üz təraşı",
  "nail-salon": "Manikür, pedikür, gel lak",
  "brows-lashes": "Qaş dizaynı, kirpik artırma, laminasiya",
  makeup: "Gündəlik, axşam və gəlin makiyajı",
  "hair-removal": "Lazer, mum, şuqarinq",
  "skin-care": "Üz təmizləmə, pilinq, baxım",
  massage: "Klassik, relaks, anti-selülit",
  "spa-wellness": "Spa proqramları, hamam, sauna",
  "aesthetic-medicine": "Botoks, filler, mezoterapiya",
  "tattoo-piercing": "Tatu, pirsinq, tatu silinməsi",
  dental: "Müayinə, təmizləmə, ağartma",
  fitness: "Fərdi məşq, yoqa, pilates",
  "pet-grooming": "Yuyulma, tük kəsimi, dırnaq",
  other: "Digər gözəllik və baxım xidmətləri",
};

const GROUPS: { title: string; tone: string; slugs: string[] }[] = [
  { title: "Gözəllik", tone: "c1", slugs: ["hair-salon", "barbershop", "nail-salon", "brows-lashes", "makeup", "hair-removal"] },
  { title: "Baxım və rahatlıq", tone: "c2", slugs: ["skin-care", "massage", "spa-wellness"] },
  { title: "Tibb və digər", tone: "c3", slugs: [] },
];

type Row = { name: string; label: string; salonCount?: number; slug?: string; names?: Record<string, string> };

/** Every service category on booqi, grouped; a tile opens the search for it. */
export default async function CategoriesPage() {
  // The site speaks Azerbaijani: labels come in AZ whatever the browser asks for.
  const rows = (await api.categories("az")) as Row[];
  const slug = (r: Row) => r.slug ?? r.name.toLowerCase().replace(/[^a-z]+/g, "-");
  const groups = GROUPS.map((g, gi) => ({
    ...g,
    rows: rows.filter((r) => (gi === GROUPS.length - 1 ? !GROUPS.some((x) => x.slugs.includes(slug(r))) : g.slugs.includes(slug(r)))),
  })).filter((g) => g.rows.length > 0);

  return (
    <div className="wrap py-6 md:py-10">
      <nav aria-label="Naviqasiya" className="text-[13px] font-semibold text-muted">
        <ol className="flex items-center gap-1.5">
          <li><Link href="/" className="rounded hover:text-ink">Ana səhifə</Link></li>
          <li aria-hidden>/</li>
          <li aria-current="page" className="text-ink">Kateqoriyalar</li>
        </ol>
      </nav>

      <header className="mt-4 grid gap-4 md:grid-cols-[minmax(0,1fr)_minmax(0,380px)] md:items-end md:gap-10">
        <div>
          <h1 className="text-[28px] font-extrabold leading-[1.1] tracking-[-0.025em] md:text-[36px]">Nə etdirmək istəyirsən?</h1>
          <p className="mt-2 max-w-[52ch] text-[15px] leading-relaxed text-muted">Xidmət növünü seç — salonları, qiymətləri və boş vaxtları bir yerdə gör.</p>
        </div>
        {rows.length > 0 && <CategoryFilter target="cats" />}
      </header>

      {rows.length === 0 ? (
        <p className="mt-8 rounded-[20px] border border-line bg-surface p-6 text-muted">Kateqoriyalar yüklənmədi. Bir az sonra yenidən yoxla.</p>
      ) : (
        <div id="cats" className="mt-7 space-y-7 md:mt-9 md:space-y-9">
          {groups.map((g) => (
            <section key={g.title} data-g aria-label={g.title}>
              <h2 className="mb-3 text-[13px] font-extrabold uppercase tracking-[0.08em] text-muted">{g.title}</h2>
              <ul className="grid grid-cols-2 gap-2.5 sm:gap-3 lg:grid-cols-3">
                {g.rows.map((c) => {
                  const s = slug(c);
                  const hint = HINT[s];
                  const words = [c.label, c.name, hint, ...Object.values(c.names ?? {})].filter(Boolean).join(" ").toLocaleLowerCase("az");
                  return (
                    <li key={c.name} data-k={words}>
                      <Link
                        href={`/search?category=${encodeURIComponent(c.name)}`}
                        className="group flex h-full flex-col gap-3 rounded-[20px] border border-line bg-surface p-3.5 text-ink transition duration-200 hover:border-vsoft hover:shadow-card focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet motion-safe:hover:-translate-y-0.5 motion-safe:active:translate-y-0 motion-safe:active:scale-[.985] sm:flex-row sm:items-center sm:gap-4 sm:p-4"
                      >
                        <span className={`${g.tone} flex h-12 w-12 shrink-0 items-center justify-center rounded-[16px] text-vtext transition duration-200 motion-safe:group-hover:scale-105`}>
                          <svg aria-hidden width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d={iconOf(`${s} ${c.name}`)} /></svg>
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block text-[15px] font-extrabold leading-tight tracking-[-0.01em]">{c.label}</span>
                          {hint && <span className="mt-1 line-clamp-2 block text-[12.5px] leading-snug text-muted sm:line-clamp-1 sm:text-[13px]">{hint}</span>}
                          {c.salonCount ? <span className="mt-1 block text-[12.5px] font-bold text-vtext">{c.salonCount} salon</span> : null}
                        </span>
                        <svg aria-hidden width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="hidden shrink-0 text-muted transition duration-200 group-hover:text-vtext motion-safe:group-hover:translate-x-0.5 sm:block"><path d="m9 6 6 6-6 6" /></svg>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </section>
          ))}
          <p id="cat-empty" hidden className="rounded-[20px] border border-line bg-surface p-6 text-center text-[15px] text-muted">
            Belə kateqoriya tapılmadı. Başqa söz yoxla və ya <Link href="/search" className="font-bold text-vtext underline-offset-2 hover:underline">bütün salonlara bax</Link>.
          </p>
        </div>
      )}

      <Link href="/search" className="group mt-8 flex items-center justify-between gap-4 rounded-[20px] bg-vsoft px-5 py-4 text-vtext transition hover:brightness-[.98] md:mt-10">
        <span>
          <span className="block text-[15px] font-extrabold">Hələ qərar verməmisən?</span>
          <span className="mt-0.5 block text-[13.5px] font-semibold opacity-80">Yaxınlıqdakı bütün salonlara xəritədə bax</span>
        </span>
        <span className="inline-flex h-11 shrink-0 items-center gap-1.5 rounded-full bg-violet px-5 text-[14px] font-bold text-white transition motion-safe:group-hover:translate-x-0.5">Salonlara bax</span>
      </Link>
    </div>
  );
}

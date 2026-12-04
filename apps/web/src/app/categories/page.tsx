import Link from "next/link";

import { MobileTopBar } from "@/components/MobileTopBar";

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
  [/hair-removal|removal|epil/i, "M5 3.5h14v4H5zM8 5.5h8M12 7.5V21M10 12h4M10 15.5h4"],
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

/** Real photos the site already has (portrait 400x520 where there is one), matched by slug or name. */
const ART: [RegExp, string][] = [
  [/hair-removal|epil/i, ""], [/hair|saç/i, "hero-hair"], [/nail|dırnaq/i, "hero-nails"], [/barber|bərbər/i, "hero-barber"],
  [/brow|lash|kirpik|qaş/i, "cat-lashes"], [/make|makiyaj/i, "cat-makeup"], [/skin|kosmet|facial/i, "cat-facial"],
  [/massage|masaj/i, "hero-spa"],
];
const artOf = (k: string) => ART.find(([re]) => re.test(k))?.[1] || "";

/** Four pastel tones (the home tiles' --c1..--c4) and the saturated pair each icon arch is painted in. */
const TONES = [
  { bg: "var(--c1)", glow: "rgba(111,82,237,.45)", blob: "rgba(150,120,255,.35)", a: "#6f52ed", b: "#b39cff" },
  { bg: "var(--c2)", glow: "rgba(240,80,122,.40)", blob: "rgba(255,140,170,.38)", a: "#e8487a", b: "#ffa3bb" },
  { bg: "var(--c3)", glow: "rgba(236,138,60,.42)", blob: "rgba(255,190,120,.42)", a: "#e9803a", b: "#ffc48f" },
  { bg: "var(--c4)", glow: "rgba(46,158,110,.38)", blob: "rgba(120,210,165,.40)", a: "#2e9a6c", b: "#8fd6b2" },
];

const GRAIN = `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='140' height='140'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.9' numOctaves='2' stitchTiles='stitch'/%3E%3CfeColorMatrix values='0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 .55 0'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E")`;

/* Page-local motion: stagger-in, hover tilt + shine sweep. Everything stops under prefers-reduced-motion. */
const CSS = `
.ctile{--tilt:0deg;animation:ctIn .7s cubic-bezier(.2,.8,.2,1) both;animation-delay:calc(var(--i)*55ms);transform-style:preserve-3d}
.ctile .ctile-card{transition:transform .45s cubic-bezier(.2,.8,.2,1),box-shadow .45s}
.ctile .ctile-arch{transform:rotate(var(--tilt));transition:transform .5s cubic-bezier(.2,.8,.2,1)}
.ctile .ctile-glow{transition:opacity .5s,transform .5s}
.ctile .ctile-shine{transform:translateX(-130%) skewX(-18deg);transition:transform .9s cubic-bezier(.2,.8,.2,1)}
.ctile:hover .ctile-card,.ctile:focus-visible .ctile-card{transform:perspective(700px) rotateX(6deg) translateY(-4px);box-shadow:0 1px 0 rgba(255,255,255,.75) inset,0 2px 4px rgba(29,23,48,.06),0 22px 40px -18px var(--glow)}
.ctile:hover .ctile-arch,.ctile:focus-visible .ctile-arch{transform:rotate(0deg) translateY(-6px) scale(1.06)}
.ctile:hover .ctile-glow{opacity:1;transform:scale(1.15)}
.ctile:hover .ctile-shine{transform:translateX(130%) skewX(-18deg)}
.ctile:active .ctile-card{transform:perspective(700px) rotateX(3deg) scale(.97)}
@keyframes ctIn{from{opacity:0;transform:translateY(18px) scale(.96)}to{opacity:1;transform:none}}
@media (prefers-reduced-motion:reduce){.ctile{animation:none}.ctile .ctile-card,.ctile .ctile-arch,.ctile .ctile-shine,.ctile .ctile-glow{transition:none}.ctile:hover .ctile-card,.ctile:hover .ctile-arch{transform:rotate(var(--tilt))}.ctile:hover .ctile-card{transform:none}}
`;

type Row = { name: string; label: string; slug?: string; salonCount?: number };

/** Every category, as small tiles: a picture and the name, in the order set in admin (Categories). */
export default async function CategoriesPage() {
  const rows = (await api.categories("az")) as Row[];
  return (
    <div className="wrap py-8 md:py-12">
      <style>{CSS}</style>
      <MobileTopBar />
      <nav aria-label="breadcrumb" className="mb-3 text-[13px] font-semibold text-muted">
        <Link href="/" className="hover:text-ink">Ana səhifə</Link> <span aria-hidden>/</span> <span className="text-ink">Kateqoriyalar</span>
      </nav>
      <h1 className="text-[32px] font-extrabold leading-[1.05] tracking-[-0.035em] md:text-[44px]">
        Bütün <span className="bg-gradient-to-r from-[#6f52ed] via-[#a36cf0] to-[#f0698f] bg-clip-text text-transparent">kateqoriyalar</span>
      </h1>
      <ul className="mt-8 grid grid-cols-3 gap-x-2.5 gap-y-6 sm:grid-cols-4 sm:gap-x-4 lg:grid-cols-6 md:mt-14 md:gap-y-11">
        {rows.map((c, i) => {
          const key = `${c.slug ?? ""} ${c.name}`;
          const art = artOf(key);
          const t = TONES[i % TONES.length];
          return (
            <li key={c.name}>
              <Link href={`/search?category=${encodeURIComponent(c.name)}`}
                className="ctile group block rounded-[24px] text-ink outline-none focus-visible:ring-2 focus-visible:ring-violet focus-visible:ring-offset-4 focus-visible:ring-offset-canvas"
                style={{ "--i": i, "--tilt": `${i % 2 ? 3 : -3}deg`, "--glow": t.glow } as React.CSSProperties}>
                <span className="ctile-card relative flex w-full h-[106px] flex-col items-center justify-end rounded-[22px] px-1.5 pb-2.5 md:h-[164px] md:rounded-[24px] md:px-2 md:pb-3.5"
                  style={{ boxShadow: "0 1px 0 rgba(255,255,255,.75) inset, 0 1px 2px rgba(29,23,48,.05), 0 12px 28px -18px " + t.glow }}>
                  {/* Layered surface: tone, light mesh, coloured blob, grain, inner ring, shine. */}
                  <span aria-hidden className="absolute inset-0 overflow-hidden rounded-[24px]"
                    style={{ background: `radial-gradient(90% 70% at 15% 0%, rgba(255,255,255,.85), transparent 60%), radial-gradient(80% 70% at 100% 100%, ${t.blob}, transparent 65%), ${t.bg}` }}>
                    <span className="absolute inset-0 opacity-[.14] mix-blend-overlay" style={{ backgroundImage: GRAIN }} />
                    <span className="absolute inset-0 rounded-[24px] ring-1 ring-inset ring-white/60" />
                    <span className="ctile-shine absolute inset-y-0 left-0 w-1/2 bg-gradient-to-r from-transparent via-white/55 to-transparent" />
                  </span>
                  {/* The picture: an arch that breaks out of the tile's top edge. */}
                  <span aria-hidden className="absolute left-1/2 top-0 h-[72px] w-[58px] -translate-x-1/2 -translate-y-4 md:h-[116px] md:w-[92px] md:-translate-y-6">
                    <span className="ctile-glow absolute inset-x-1 bottom-0 top-6 rounded-full opacity-70 blur-xl" style={{ background: t.glow }} />
                    <span className="ctile-arch absolute inset-0 overflow-hidden rounded-b-[22px] rounded-t-full border-[3px] border-white"
                      style={{ boxShadow: `0 14px 24px -10px ${t.glow}, 0 2px 6px rgba(29,23,48,.12)`, background: art ? "#eee" : `linear-gradient(160deg, ${t.a}, ${t.b})` }}>
                      {art ? (
                        <img src={`/art/${art}.webp`} alt="" loading={i < 12 ? "eager" : "lazy"} className="h-full w-full object-cover" style={{ objectPosition: art.startsWith("hero") ? "50% 22%" : "50% 40%" }} />
                      ) : (
                        <>
                          <span className="absolute -right-5 -top-3 h-16 w-16 rounded-full bg-white/20" />
                          <span className="absolute -bottom-6 -left-4 h-20 w-20 rounded-full bg-white/15" />
                          <svg className="absolute left-1/2 top-[54%] h-8 w-8 md:h-11 md:w-11 -translate-x-1/2 -translate-y-1/2 text-white drop-shadow-[0_4px_8px_rgba(0,0,0,.18)]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d={iconOf(key)} /></svg>
                        </>
                      )}
                      <span className="absolute inset-0 rounded-b-[19px] rounded-t-full bg-gradient-to-b from-white/25 via-transparent to-transparent" />
                    </span>
                  </span>
                  <span className="relative line-clamp-2 text-center text-[12.5px] font-extrabold leading-[1.15] tracking-[-0.015em] md:text-[14.5px]">{c.label}</span>
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

import type { CSSProperties } from "react";

/** Shared loading skeletons. Content-shaped (same grid/radii as the real screens), shimmer from styles/skeleton.css. */
export function Sk({ className = "", style }: { className?: string; style?: CSSProperties }) {
  return <span aria-hidden className={`sk ${className}`} style={style} />;
}

function Busy({ children, className = "", label = "Yüklənir" }: { children: React.ReactNode; className?: string; label?: string }) {
  return <div role="status" aria-busy="true" aria-label={label} className={`sk-stage min-h-[70vh] ${className}`}>{children}</div>;
}

/** One list row: round thumb, two text lines, trailing pill. */
export function ListRowSkeleton({ thumb = 52 }: { thumb?: number }) {
  return (
    <div className="flex items-center gap-3 rounded-[16px] sk p-3.5">
      <Sk className="!rounded-full" style={{ width: thumb, height: thumb }} />
      <div className="min-w-0 flex-1 space-y-2"><Sk className="h-3.5 w-2/5" /><Sk className="h-3 w-3/5" /></div>
      <Sk className="h-8 w-16 !rounded-full" />
    </div>
  );
}

export function SalonPageSkeleton() {
  return (
    <Busy className="ct pb-24" label="Salon yüklənir">
      <div className="pt-4 md:pt-6">
        <Sk className="mb-4 hidden h-3.5 w-64 md:block" />
        <div className="grid gap-2 md:h-[420px] md:grid-cols-[1.3fr_1fr_1fr] md:grid-rows-2">
          <Sk className="h-[240px] !rounded-[24px] md:row-span-2 md:h-auto" />
          <Sk className="hidden !rounded-[20px] md:block" /><Sk className="hidden !rounded-[20px] md:block" />
          <Sk className="hidden !rounded-[20px] md:block" /><Sk className="hidden !rounded-[20px] md:block" />
        </div>
        <div className="mt-8 grid gap-8 md:grid-cols-[1fr_380px]">
          <div>
            <Sk className="h-10 w-3/5 max-w-[420px]" /><Sk className="mt-3 h-4 w-2/5 max-w-[240px]" />
            <div className="mt-7 flex gap-6">{[70, 64, 60, 72, 40].map((w, i) => <Sk key={i} className="h-5" style={{ width: w }} />)}</div>
            <div className="mt-6 flex gap-2 overflow-hidden">{[80, 54, 76, 104, 90].map((w, i) => <Sk key={i} className="h-10 !rounded-full" style={{ width: w }} />)}</div>
            <div className="mt-6 space-y-3">
              {[0, 1, 2, 3].map((i) => (
                <div key={i} className="flex items-center gap-4 rounded-[18px] sk p-4">
                  <div className="min-w-0 flex-1 space-y-2.5"><Sk className="h-4 w-1/2" /><Sk className="h-3 w-1/3" /></div>
                  <Sk className="h-5 w-14" /><Sk className="h-10 w-24 !rounded-full" />
                </div>
              ))}
            </div>
          </div>
          <div className="hidden md:block"><div className="space-y-4 rounded-[22px] sk p-5"><Sk className="h-3 w-24" /><Sk className="h-5 w-3/5" /><Sk className="h-3 w-2/5" /><Sk className="h-4 w-full" /><Sk className="h-12 w-full !rounded-full" /></div></div>
        </div>
      </div>
    </Busy>
  );
}

export function BookingStepSkeleton() {
  return (
    <Busy className="ct py-6 md:py-8" label="Rezerv addımı yüklənir">
      <div className="grid gap-8 md:grid-cols-[1fr_380px]">
        <div className="md:max-w-[684px]">
          <div className="flex items-center gap-3"><Sk className="h-10 w-10 !rounded-full" /><Sk className="h-8 w-48" /></div>
          <div className="mt-5 grid grid-cols-3 gap-1.5">{[0, 1, 2].map((i) => <Sk key={i} className="h-1.5 !rounded-full" />)}</div>
          <Sk className="mt-6 h-4 w-3/5" />
          <Sk className="mt-6 h-5 w-16" />
          <div className="mt-4 flex gap-4 overflow-hidden">{[0, 1, 2].map((i) => <div key={i} className="space-y-2"><Sk className="h-[70px] w-[70px] !rounded-full" /><Sk className="mx-auto h-3 w-14" /></div>)}</div>
          <Sk className="mt-6 h-5 w-24" />
          <div className="mt-4 flex gap-1.5">{Array.from({ length: 7 }, (_, i) => <Sk key={i} className="h-[62px] flex-1 !rounded-[16px]" />)}</div>
          <Sk className="mt-6 h-5 w-24" />
          <TimeGridSkeleton />
        </div>
        <div className="hidden md:block"><div className="space-y-4 rounded-[22px] sk p-5"><div className="flex items-center gap-3"><Sk className="h-11 w-11 !rounded-full" /><div className="flex-1 space-y-2"><Sk className="h-4 w-3/5" /><Sk className="h-3 w-1/4" /></div></div><Sk className="h-4 w-full" /><Sk className="h-4 w-2/3" /><Sk className="h-12 w-full !rounded-full" /></div></div>
      </div>
    </Busy>
  );
}

/** Time-slot grid (also used inside the booking flow while slots load). */
export function TimeGridSkeleton({ n = 8 }: { n?: number }) {
  return <div aria-hidden className="mt-4 grid grid-cols-4 gap-2">{Array.from({ length: n }, (_, i) => <Sk key={i} className="h-11 !rounded-[14px]" />)}</div>;
}

export function BookingsListSkeleton() {
  return (
    <Busy className="wrap max-w-3xl py-5 md:py-8" label="Rezervlər yüklənir">
      <Sk className="h-9 w-48" />
      <Sk className="mt-5 h-[220px] w-full !rounded-[28px]" />
      <div className="mt-4 space-y-3">{[0, 1, 2].map((i) => <Sk key={i} className="h-[112px] w-full !rounded-[22px]" />)}</div>
    </Busy>
  );
}

export function BookingDetailSkeleton() {
  return (
    <Busy className="wrap max-w-5xl py-5 md:py-8" label="Rezerv yüklənir">
      <Sk className="h-[160px] w-full !rounded-[24px] md:h-[220px]" />
      <div className="mt-5 space-y-3"><Sk className="h-8 w-1/2 max-w-[360px]" /><Sk className="h-4 w-1/3 max-w-[240px]" /></div>
      <div className="mt-6 grid gap-4 md:grid-cols-[1.4fr_1fr]">
        <div className="space-y-4 rounded-[22px] sk p-5">{[0, 1, 2].map((i) => <div key={i} className="flex items-center gap-3"><Sk className="h-10 w-10 !rounded-full" /><div className="flex-1 space-y-2"><Sk className="h-3.5 w-1/2" /><Sk className="h-3 w-1/3" /></div></div>)}</div>
        <div className="space-y-3 rounded-[22px] sk p-5"><Sk className="h-4 w-1/3" /><Sk className="h-3 w-full" /><Sk className="h-3 w-4/5" /><Sk className="mt-3 h-11 w-full !rounded-full" /></div>
      </div>
    </Busy>
  );
}

export function AccountPageSkeleton({ rows = 4 }: { rows?: number }) {
  return (
    <Busy className="ct" label="Səhifə yüklənir">
      <div className="acct" style={{ paddingTop: 32 }}>
        <div className="acct-side">
          <div className="rounded-[24px] sk p-6">
            <div className="flex flex-col items-center gap-3"><Sk className="h-20 w-20 !rounded-full" /><Sk className="h-5 w-32" /><Sk className="h-3.5 w-40" /></div>
            <div className="mt-6 grid grid-cols-3 gap-2">{[0, 1, 2].map((i) => <Sk key={i} className="h-14 !rounded-[14px]" />)}</div>
            <div className="mt-5 space-y-2.5">{[0, 1, 2, 3, 4].map((i) => <Sk key={i} className="h-11 w-full !rounded-[14px]" />)}</div>
          </div>
        </div>
        <div className="acct-main">
          <Sk className="mb-5 h-9 w-48 md:mb-[22px]" />
          <div className="space-y-3">{Array.from({ length: rows }, (_, i) => <ListRowSkeleton key={i} />)}</div>
        </div>
      </div>
    </Busy>
  );
}

/** /me loading state: only the right-hand content; the sidebar is the layout's and stays put. */
export function AccountContentSkeleton({ rows = 4 }: { rows?: number }) {
  return (
    <Busy className="ct acct-inner" label="Səhifə yüklənir">
      <div className="acct-main">
        <Sk className="mb-5 h-9 w-48 md:mb-[22px]" />
        <div className="space-y-3">{Array.from({ length: rows }, (_, i) => <ListRowSkeleton key={i} />)}</div>
      </div>
    </Busy>
  );
}

/** Search results: filter row + salon card grid. */
export function SearchPageSkeleton() {
  return (
    <Busy className="ct pb-24" label="Axtarış yüklənir">
      <div className="pt-6">
        <Sk className="h-12 w-full max-w-[640px] !rounded-full" />
        <div className="mt-4 flex gap-2 overflow-hidden">{[70, 90, 80, 100, 76].map((w, i) => <Sk key={i} className="h-9 !rounded-full" style={{ width: w }} />)}</div>
        <div className="mt-6 grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3">{Array.from({ length: 6 }, (_, i) => <SalonCardSkeleton key={i} />)}</div>
      </div>
    </Busy>
  );
}

export function SalonCardSkeleton() {
  return (
    <div className="space-y-3"><Sk className="aspect-[4/3] w-full !rounded-card" /><Sk className="h-4 w-3/5" /><Sk className="h-3 w-2/5" /></div>
  );
}

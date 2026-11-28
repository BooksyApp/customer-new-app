"use client";

import type { ReactNode } from "react";

import { initialsFallback } from "@/lib/brandFallback";
import { Icon } from "./Icon";

/** Mobile app's Ring: a gradient halo around a round photo (grey when the person has been seen). */
export function Ring({ src, name, size = 62, seen = false, className = "" }: { src?: string | null; name: string; size?: number; seen?: boolean; className?: string }) {
  return (
    <span className={`relative inline-flex shrink-0 rounded-full p-[3px] ${className}`} style={{ width: size, height: size, background: seen ? "var(--line)" : "linear-gradient(135deg,#6f52ed,#a98fff 35%,#ffa8bb 65%,#ffd2a1)" }}>
      <img src={src || initialsFallback(name)} alt="" loading="lazy" className="h-full w-full rounded-full border-2 border-canvas bg-fill object-cover" />
    </span>
  );
}

/** Round 44px header button (back, close). */
export function CircleBtn({ label, onClick, children, href, className = "" }: { label: string; onClick?: () => void; children: ReactNode; href?: string; className?: string }) {
  const cls = `flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-surface text-ink shadow-card ${className}`;
  if (href) return <a href={href} aria-label={label} className={cls}>{children}</a>;
  return <button type="button" onClick={onClick} aria-label={label} className={cls}>{children}</button>;
}

/** A rounded white block with the app's hairline. */
export function Block({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div className={`rounded-[24px] border border-line bg-surface ${className}`}>{children}</div>;
}

/** Section header: bold title on the left, optional muted meta on the right (app style). */
export function SectionHead({ title, meta, id }: { title: string; meta?: ReactNode; id?: string }) {
  return (
    <div id={id} className="mb-3 flex scroll-mt-32 items-baseline justify-between gap-3">
      <h2 className="text-[17px] font-extrabold tracking-tight text-ink">{title}</h2>
      {meta && <span className="text-[13px] font-semibold text-muted">{meta}</span>}
    </div>
  );
}

/** Selectable pill (category, filter). 44px touch height like the app. */
export function Pill({ on, onClick, children }: { on: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button type="button" onClick={onClick} aria-pressed={on}
      className={`inline-flex h-11 shrink-0 items-center rounded-full px-4 text-[13.5px] font-bold transition ${on ? "bg-ink text-canvas" : "border border-line bg-surface text-ink hover:bg-fill"}`}>
      {children}
    </button>
  );
}

/** Solid violet CTA, 52px, the app's primary button. */
export function Cta({ children, onClick, href, disabled, className = "" }: { children: ReactNode; onClick?: () => void; href?: string; disabled?: boolean; className?: string }) {
  const cls = `inline-flex h-[52px] items-center justify-center rounded-full bg-violet px-6 text-[16px] font-bold text-white shadow-cta transition ${disabled ? "pointer-events-none opacity-45" : "hover:brightness-95"} ${className}`;
  if (href && !disabled) return <a href={href} className={cls}>{children}</a>;
  return <button type="button" disabled={disabled} onClick={onClick} className={cls}>{children}</button>;
}

/** Booking step bar: three segments, the first `done` filled (app's Steps). */
export function StepBar({ done }: { done: number }) {
  return (
    <div className="flex gap-1.5" aria-label={`${done} / 3`} role="img">
      {[1, 2, 3].map((i) => <span key={i} className={`h-1 flex-1 rounded-full ${i <= done ? "bg-violet" : "bg-fill2"}`} />)}
    </div>
  );
}

/** Top of a booking step: back circle, title and the salon line (app's BookNav). */
export function BookNav({ title, sub, onBack, right }: { title: string; sub?: string; onBack: () => void; right?: ReactNode }) {
  return (
    <div className="flex items-start gap-3">
      <CircleBtn label="Geri" onClick={onBack}><Icon n="back" s={18} /></CircleBtn>
      <div className="min-w-0 flex-1 pt-0.5">
        <h1 className="text-[24px] font-extrabold leading-tight tracking-tight text-ink md:text-[30px]">{title}</h1>
        {sub && <p className="mt-0.5 truncate text-[13.5px] font-semibold text-muted">{sub}</p>}
      </div>
      {right}
    </div>
  );
}

"use client";

import Link from "next/link";
import { useRef, type ReactNode } from "react";

import { Icon } from "./Icon";

/** A titled horizontal shelf: snap scroll on touch, arrows on desktop. Children are fixed-width cards. */
export function Rail({ title, subtitle, action, children, badge }: { title: string; subtitle?: string; action?: { href: string; label: string }; children: ReactNode; badge?: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const go = (d: number) => ref.current?.scrollBy({ left: d * (ref.current.clientWidth * 0.85), behavior: "smooth" });
  return (
    <section className="py-6 md:py-8">
      <div className="wrap mb-3 flex items-end justify-between gap-4 md:mb-4">
        <div className="min-w-0">
          <div className="flex items-center gap-2"><h2 className="h2">{title}</h2>{badge}</div>
          {subtitle && <p className="sub mt-1">{subtitle}</p>}
        </div>
        <div className="flex shrink-0 items-center gap-2">
          {action && <Link href={action.href} className="text-[14px] font-bold text-vtext hover:underline">{action.label}</Link>}
          <button type="button" aria-label="←" onClick={() => go(-1)} className="hidden h-9 w-9 items-center justify-center rounded-full bg-surface shadow-card md:flex"><Icon n="left" s={18} /></button>
          <button type="button" aria-label="→" onClick={() => go(1)} className="hidden h-9 w-9 items-center justify-center rounded-full bg-surface shadow-card md:flex"><Icon n="right" s={18} /></button>
        </div>
      </div>
      <div ref={ref} className="no-bar flex snap-x snap-mandatory gap-3 overflow-x-auto scroll-px-4 px-4 pb-3 md:gap-4 md:scroll-px-6 md:px-6 lg:px-8 xl:px-[max(80px,calc((100vw-1280px)/2+80px))]">
        {children}
      </div>
    </section>
  );
}

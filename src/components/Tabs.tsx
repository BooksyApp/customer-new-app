"use client";

import { useId } from "react";

export function Tabs<T extends string>({ tabs, value, onChange, className }: { tabs: { id: T; label: string }[]; value: T; onChange: (v: T) => void; className?: string }) {
  const uid = useId();
  const move = (e: React.KeyboardEvent, i: number) => {
    const n = e.key === "ArrowRight" ? i + 1 : e.key === "ArrowLeft" ? i - 1 : null;
    if (n === null) return;
    const t = tabs[(n + tabs.length) % tabs.length];
    onChange(t.id);
    document.getElementById(`${uid}-${t.id}`)?.focus();
  };
  return (
    <div role="tablist" className={`no-bar flex gap-1 overflow-x-auto border-b border-line ${className ?? ""}`}>
      {tabs.map((t, i) => (
        <button key={t.id} id={`${uid}-${t.id}`} role="tab" aria-selected={value === t.id} tabIndex={value === t.id ? 0 : -1}
          onKeyDown={(e) => move(e, i)} onClick={() => onChange(t.id)}
          className={`relative h-12 shrink-0 px-4 text-[15px] font-bold transition ${value === t.id ? "text-ink after:absolute after:inset-x-3 after:bottom-0 after:h-[3px] after:rounded-full after:bg-violet" : "text-muted hover:text-ink"}`}>
          {t.label}
        </button>
      ))}
    </div>
  );
}

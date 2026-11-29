"use client";

import { useState } from "react";

import { addDays, AZ_MONTHS, AZ_WD, iso, parseIso } from "@/lib/search-state";

const cell = (on: boolean, off: boolean, today: boolean): React.CSSProperties => ({
  height: typeof window !== "undefined" && window.innerWidth < 900 ? 36 : 40, width: "100%", borderRadius: 999, border: 0, fontFamily: "inherit", fontSize: 14.5, fontWeight: on || today ? 800 : 600, cursor: off ? "default" : "pointer",
  background: on ? "var(--ink)" : "transparent", color: on ? "var(--canvas)" : off ? "var(--ink3, #b4adc4)" : "var(--ink)", opacity: off ? 0.45 : 1,
  boxShadow: today && !on ? "inset 0 0 0 1.5px var(--violet)" : undefined,
});

/** Month grid (Monday first): past days disabled, today ringed, "Bu gün / Sabah" quick chips. `value` and `onChange` use YYYY-MM-DD. */
export function DatePicker({ value, onChange, clearLabel }: { value: string; onChange: (iso: string) => void; clearLabel?: string }) {
  const now = new Date(); const today = iso(now);
  const sel = parseIso(value);
  const [view, setView] = useState(() => { const b = sel ?? now; return new Date(b.getFullYear(), b.getMonth(), 1); });
  const y = view.getFullYear(), m = view.getMonth();
  const lead = (new Date(y, m, 1).getDay() + 6) % 7, days = new Date(y, m + 1, 0).getDate();
  const canPrev = y > now.getFullYear() || m > now.getMonth();
  const nav = (n: number) => setView(new Date(y, m + n, 1));
  const quick = (d: Date, label: string) => { const k = iso(d); return <button type="button" key={label} className={`chip ${value === k ? "on" : ""}`} style={{ height: 34, border: 0, cursor: "pointer", fontFamily: "inherit", padding: "0 14px" }} onClick={() => onChange(k)}>{label}</button>; };
  return (
    <div style={{ width: "100%", maxWidth: 340 }}>
      <div style={{ display: "flex", gap: 8, marginBottom: 10 }}>{quick(now, "Bu gün")}{quick(addDays(now, 1), "Sabah")}{clearLabel && value && <button type="button" className="chip" style={{ height: 34, border: 0, cursor: "pointer", fontFamily: "inherit", padding: "0 14px" }} onClick={() => onChange("")}>{clearLabel}</button>}</div>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", margin: "4px 0 6px" }}>
        <button type="button" aria-label="Əvvəlki ay" disabled={!canPrev} onClick={() => nav(-1)} className="circ" style={{ width: 34, height: 34, border: 0, opacity: canPrev ? 1 : 0.35, cursor: canPrev ? "pointer" : "default" }}>‹</button>
        <b style={{ fontSize: 15 }} aria-live="polite">{AZ_MONTHS[m]} {y}</b>
        <button type="button" aria-label="Növbəti ay" onClick={() => nav(1)} className="circ" style={{ width: 34, height: 34, border: 0, cursor: "pointer" }}>›</button>
      </div>
      <div role="grid" aria-label={`${AZ_MONTHS[m]} ${y}`} style={{ display: "grid", gridTemplateColumns: "repeat(7,1fr)", gap: 2, textAlign: "center" }}>
        {AZ_WD.map((w) => <span key={w} className="xs t-m" style={{ fontSize: 11.5, fontWeight: 700, padding: "4px 0", color: "var(--muted)" }}>{w}</span>)}
        {Array.from({ length: lead }, (_, i) => <span key={`l${i}`} />)}
        {Array.from({ length: days }, (_, i) => {
          const k = iso(new Date(y, m, i + 1)); const off = k < today; const on = k === value;
          return <button type="button" key={k} role="gridcell" disabled={off} aria-selected={on} aria-current={k === today ? "date" : undefined} aria-label={`${i + 1} ${AZ_MONTHS[m]}`} onClick={() => onChange(k)} style={cell(on, off, k === today)}>{i + 1}</button>;
        })}
      </div>
    </div>
  );
}

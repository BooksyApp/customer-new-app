import type { CSSProperties } from "react";

import { brandFallback } from "@/lib/brandFallback";
import { P } from "@/lib/spec/h";

/** JSX twins of the spec helpers in lib/spec/h.ts (same class names), for interactive pages. */
export const Ic = ({ n, c = "", style }: { n: string; c?: string; style?: CSSProperties }) => <svg className={`ic ${c}`} style={style} aria-hidden="true"><use href={`#i-${n}`} /></svg>;
export const Im = ({ f, alt = "", style, className }: { f: string; alt?: string; style?: CSSProperties; className?: string }) => <img src={P(f)} alt={alt} className={className} style={style} loading="lazy" />;
export const Ring = ({ f, size = 44, cls = "", inner }: { f?: string; size?: number; cls?: string; inner?: React.ReactNode }) => (
  <div className={`ring ${cls}`}>{inner != null ? <span style={{ width: size, height: size }}>{inner}</span> : !f ? <img src={brandFallback("", true)} alt="" style={{ width: size, height: size }} /> : <img src={P(f)} alt="" style={{ width: size, height: size }} loading="lazy" />}</div>
);
export const Stars = ({ n = 5, s = 14 }: { n?: number; s?: number }) => <>{Array.from({ length: n }, (_, i) => <svg key={i} className="ic icf star" style={{ width: s, height: s }}><use href="#i-star" /></svg>)}</>;
export const Mesh = () => <img src={brandFallback("", true)} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} />;

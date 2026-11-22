import Link from "next/link";
import type { ButtonHTMLAttributes, ReactNode } from "react";

const V = {
  primary: "bg-violet text-white shadow-cta hover:brightness-110",
  ink: "bg-ink text-canvas hover:opacity-90",
  outline: "bg-surface text-ink shadow-[inset_0_0_0_1px_var(--line)] hover:bg-fill",
  soft: "bg-vsoft text-vtext hover:brightness-95",
  danger: "bg-surface text-gink shadow-[inset_0_0_0_1.5px_#f3b3c1]",
  ghost: "text-ink hover:bg-fill",
} as const;
const S = { md: "h-12 px-6 text-[15px]", lg: "h-[52px] px-7 text-[16px]", sm: "h-9 px-4 text-[13px]" } as const;
type Common = { variant?: keyof typeof V; size?: keyof typeof S; className?: string; children: ReactNode };
const cls = (v: keyof typeof V, s: keyof typeof S, c?: string) =>
  `inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-full font-bold transition active:scale-[.98] disabled:opacity-50 ${V[v]} ${S[s]} ${c ?? ""}`;

export function Button({ variant = "primary", size = "md", className, children, ...p }: Common & ButtonHTMLAttributes<HTMLButtonElement>) {
  return <button {...p} className={cls(variant, size, className)}>{children}</button>;
}
export function ButtonLink({ href, variant = "primary", size = "md", className, children }: Common & { href: string }) {
  return <Link href={href} className={cls(variant, size, className)}>{children}</Link>;
}

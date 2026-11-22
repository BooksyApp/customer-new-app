import Link from "next/link";
import type { ReactNode } from "react";

export function Chip({ active, children, onClick, href, className }: { active?: boolean; children: ReactNode; onClick?: () => void; href?: string; className?: string }) {
  const c = `inline-flex h-10 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-4 text-[14px] font-semibold transition ${
    active ? "bg-ink text-canvas" : "bg-surface text-ink shadow-[inset_0_0_0_1px_var(--line)] hover:bg-fill"
  } ${className ?? ""}`;
  if (href) return <Link href={href} className={c}>{children}</Link>;
  return <button type="button" aria-pressed={active} onClick={onClick} className={c}>{children}</button>;
}

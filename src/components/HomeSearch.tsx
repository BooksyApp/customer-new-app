"use client";

import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useState } from "react";

import { useSession } from "@/lib/session";
import { Icon } from "./Icon";

/** Greeting + one search box. Submitting goes to /search with the text as `q`. */
export function HomeSearch() {
  const t = useTranslations("n.home");
  const r = useRouter();
  const { name } = useSession();
  const [q, setQ] = useState("");
  const first = name.trim().split(/\s+/)[0];
  return (
    <div className="relative overflow-hidden" style={{ background: "var(--mesh)" }}>
      <div className="wrap py-9 md:py-16">
        {first && <p className="mb-2 text-[15px] font-bold text-vtext">{t("helloName", { name: first })}</p>}
        <h1 className="h1 max-w-2xl">{t("title")}</h1>
        <form role="search" onSubmit={(e) => { e.preventDefault(); r.push(`/search${q.trim() ? `?q=${encodeURIComponent(q.trim())}` : ""}`); }}
          className="mt-5 flex max-w-2xl items-center gap-2 rounded-full bg-surface p-1.5 pl-5 shadow-card md:mt-7">
          <Icon n="search" s={20} className="shrink-0 text-muted" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t("searchPh")} aria-label={t("searchPh")} className="h-11 min-w-0 flex-1 bg-transparent text-[16px] outline-none placeholder:text-ink3" />
          <button className="h-11 shrink-0 rounded-full bg-violet px-6 text-[15px] font-bold text-white shadow-cta">{t("searchBtn")}</button>
        </form>
        <p className="mt-3 flex items-center gap-2 text-[13px] text-muted"><Icon n="check" s={15} className="text-ok" />{t("trust")}</p>
      </div>
    </div>
  );
}

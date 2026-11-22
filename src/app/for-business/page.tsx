import { getTranslations } from "next-intl/server";

import { Icon } from "@/components/Icon";
import { hubHref } from "@/lib/hub";
import { mockPhoto } from "@/lib/mocks";

export const metadata = { title: "Biznes üçün" };

/** W22: the salon-side pitch. No commission claims; says only what is true (free start, pay at salon). */
export default async function ForBusiness() {
  const t = await getTranslations("n.biz");
  return (
    <>
      <section style={{ background: "var(--mesh)" }}><div className="wrap grid items-center gap-8 py-10 md:grid-cols-2 md:py-20">
        <div><h1 className="h1">{t("title")}</h1><p className="sub mt-3 max-w-md !text-[16px]">{t("sub")}</p>
          <div className="mt-6 flex flex-wrap gap-3"><a href={hubHref("/register")} className="inline-flex h-[52px] items-center rounded-full bg-violet px-8 text-[16px] font-bold text-white shadow-cta">{t("cta")}</a><a href={hubHref("/login")} className="inline-flex h-[52px] items-center rounded-full bg-surface px-8 text-[16px] font-bold shadow-[inset_0_0_0_1px_var(--line)]">{t("login")}</a></div></div>
        <img src={mockPhoto(1)} alt="" className="aspect-[4/3] w-full rounded-card object-cover shadow-photo" />
      </div></section>
      <section className="wrap py-10"><ul className="grid gap-4 md:grid-cols-3">{(["calendar", "clients", "team"] as const).map((k) => <li key={k} className="rounded-card bg-surface p-6 shadow-card"><Icon n={k === "calendar" ? "cal" : k === "clients" ? "heart" : "user"} s={26} className="text-vtext" /><h2 className="mt-4 text-[18px] font-extrabold">{t(`${k}.t`)}</h2><p className="sub mt-1">{t(`${k}.b`)}</p></li>)}</ul></section>
    </>
  );
}

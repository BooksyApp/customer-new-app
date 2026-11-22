import Link from "next/link";
import { getTranslations } from "next-intl/server";

import { mockPhoto, USE_MOCKS } from "@/lib/mocks";

/** W21: no blame; the way back is search and the categories. */
export default async function NotFound() {
  const t = await getTranslations("n.states");
  return (
    <div className="wrap flex min-h-[65dvh] flex-col items-center justify-center py-12 text-center">
      {USE_MOCKS && <div className="mb-6 flex -space-x-4">{[0, 1, 2].map((i) => <img key={i} src={mockPhoto(i * 3)} alt="" className="h-20 w-20 rounded-full border-4 border-canvas object-cover" />)}</div>}
      <p className="text-[56px] font-extrabold leading-none text-violet">404</p>
      <h1 className="h2 mt-3">{t("nfTitle")}</h1><p className="sub mt-2 max-w-sm">{t("nfBody")}</p>
      <div className="mt-6 flex gap-3"><Link href="/search" className="inline-flex h-12 items-center rounded-full bg-violet px-7 font-bold text-white shadow-cta">{t("search")}</Link><Link href="/" className="inline-flex h-12 items-center rounded-full bg-surface px-7 font-bold shadow-[inset_0_0_0_1px_var(--line)]">{t("home")}</Link></div>
    </div>
  );
}

import { getTranslations } from "next-intl/server";

export const metadata = { title: "Kömək" };
export default async function Help() {
  const t = await getTranslations("n.states");
  return <div className="wrap max-w-2xl py-10"><h1 className="h1">{t("helpTitle")}</h1><p className="sub mt-3 !text-[16px]">{t("helpBody")}</p></div>;
}

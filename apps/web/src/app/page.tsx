import { PrefetchSalons } from "@/components/PrefetchSalons";
import { SpecPageS as SpecPage } from "@/components/SpecPageServer";
import { JsonLd, pageMeta, SITE } from "@/lib/seo";
import desktop from "@/spec-html/W01.desktop.html";
import mobile from "@/spec-html/W01.mobile.html";

export const metadata = pageMeta({
  title: "booqi — Bakıda salon, bərbər və spa üçün onlayn yazılış",
  description: "Bakının salon, bərbər, dırnaq, qaş və spa məkanları bir yerdə: qiymətləri, rəyləri və boş vaxtları gör, bir neçə kliklə onlayn yazıl. Ödəniş salonda.",
  path: "/",
});

const LD = {
  "@context": "https://schema.org",
  "@graph": [
    { "@type": "Organization", "@id": `${SITE}/#org`, name: "booqi", url: `${SITE}/`, logo: `${SITE}/icon-512.png` },
    {
      "@type": "WebSite", "@id": `${SITE}/#website`, name: "booqi", url: `${SITE}/`, inLanguage: "az", publisher: { "@id": `${SITE}/#org` },
      potentialAction: { "@type": "SearchAction", target: { "@type": "EntryPoint", urlTemplate: `${SITE}/search?q={search_term_string}` }, "query-input": "required name=search_term_string" },
    },
  ],
};

export const dynamic = "force-dynamic";
export default function Home() {
  return <><JsonLd data={LD} /><PrefetchSalons /><SpecPage id="W01" desktop={desktop} mobile={mobile} /></>;
}

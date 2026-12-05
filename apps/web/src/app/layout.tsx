import type { Metadata, Viewport } from "next";
import { Manrope, Plus_Jakarta_Sans } from "next/font/google";
import { NextIntlClientProvider } from "next-intl";
import { getLocale, getMessages } from "next-intl/server";

import { DesktopHeader, MobileChrome, SpecFooter } from "@/components/Spec";
import { HeaderChrome } from "@/components/HeaderChrome";
import { Sprite } from "@/components/Sprite";
import { ImgSrcset } from "@/components/ImgSrcset";
import { cspNonce } from "@/lib/nonce";
import { StoryHost } from "@/components/StoryViewer";
import { BookingSourceTracker } from "@/components/BookingSourceTracker";
import { FunnelTracker } from "@/components/FunnelTracker";
import { LocationPrompt } from "@/components/LocationPrompt";
import { MobileBack } from "@/components/MobileBack";
import { PopularSearches } from "@/components/PopularSearches";
import { RouteProgress } from "@/components/RouteProgress";
import { FlagsRoot } from "@/components/FlagsRoot";
import "./globals.css";
import "@/styles/spec.css";
import "@/styles/glue.css";
import "@/styles/skeleton.css";

const jakarta = Plus_Jakarta_Sans({ subsets: ["latin", "latin-ext"], weight: ["400", "500", "600", "700", "800"], variable: "--font-jakarta", display: "swap" });
/** Plus Jakarta Sans has no basic Cyrillic (only cyrillic-ext): Russian pages use Manrope, a close geometric sans (glue.css :lang(ru)). */
const cyr = Manrope({ subsets: ["cyrillic", "latin"], weight: ["400", "500", "600", "700", "800"], variable: "--font-cyr", display: "swap", preload: false });
const SITE = process.env.NEXT_PUBLIC_SITE_URL || "https://new-app.getbooqi.tech";

export const metadata: Metadata = {
  metadataBase: new URL(SITE),
  title: { default: "booqi — salon, bərbər və spa üçün onlayn yazılış", template: "%s · booqi" },
  description: "Salon, bərbər, dırnaq, qaş və spa məkanları bir yerdə: qiymətləri, rəyləri və boş vaxtları gör, onlayn yazıl. Ödəniş salonda.",
  openGraph: { siteName: "booqi", type: "website", locale: "az_AZ", images: ["/og/og-image-az.png"] },
  twitter: { card: "summary_large_image" },
  // Google Search Console, URL-prefix property https://getbooqi.tech/ (HTML tag method).
  verification: { google: "PbD5tQ0IJq1nWr0mJC8rSPXlN_PC4uF8hvY6II-TlOU" },
};
export const viewport: Viewport = { themeColor: "#6f52ed", width: "device-width", initialScale: 1 };

/** Before first paint: mirror the last good /api/public/platform read on <html data-off> (strict: no persisted value = everything off), then the theme (dark only while dark_mode is on). */
const THEME = `try{var K=${JSON.stringify(["memberships","packages","recurring","group_booking","loyalty_cards","gift_cards","platform_referral","waitlist","dark_mode","ilk100_home","booqi_wallet"])},P=null;try{P=JSON.parse(localStorage.getItem('booqi.platform.v1')||'null')}catch(e){}var F=(P&&P.flags)||{},o=K.filter(function(k){return F[k]!==true});if(!(P&&P.onlinePayments===true))o.push('nopay');if(!(P&&P.customerSignupsOpen===true))o.push('nosignup');if(!(P&&(P.walletEnabled===true||F.booqi_wallet===true)))o.push('nowallet');document.documentElement.setAttribute('data-off',o.join(' '));var t=localStorage.getItem('booqi.theme');if(!t&&matchMedia('(prefers-color-scheme: dark)').matches)t='dark';if(t==='dark'&&F.dark_mode===true)document.body.classList.add('dk')}catch(e){}`;

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const [locale, messages, nonce] = [await getLocale(), await getMessages(), await cspNonce()];
  return (
    <html lang={locale} className={`${jakarta.variable} ${cyr.variable}`} suppressHydrationWarning>
      <body className="prod">
        <script nonce={nonce} dangerouslySetInnerHTML={{ __html: THEME }} />
        <Sprite />
        <NextIntlClientProvider locale={locale} messages={messages}>
          <RouteProgress />
          <FlagsRoot />
          <DesktopHeader />
          <HeaderChrome />
          <main>{children}</main>
          <SpecFooter />
          <MobileChrome />
          <StoryHost />
          <ImgSrcset />
          <BookingSourceTracker />
          <FunnelTracker />
          <LocationPrompt />
          <MobileBack />
          <PopularSearches />
        </NextIntlClientProvider>
      </body>
    </html>
  );
}

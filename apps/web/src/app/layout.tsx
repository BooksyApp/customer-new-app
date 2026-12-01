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
import { LocationPrompt } from "@/components/LocationPrompt";
import { RouteProgress } from "@/components/RouteProgress";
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
  title: { default: "booqi", template: "%s · booqi" },
  description: "Salon, barber, nail, brow and spa bookings in one place.",
  openGraph: { siteName: "booqi", type: "website", images: ["/og/og-image.png"] },
};
export const viewport: Viewport = { themeColor: "#6f52ed", width: "device-width", initialScale: 1 };

const THEME = `try{var t=localStorage.getItem('booqi.theme');if(!t&&matchMedia('(prefers-color-scheme: dark)').matches)t='dark';if(t==='dark')document.body.classList.add('dk')}catch(e){}`;

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const [locale, messages, nonce] = [await getLocale(), await getMessages(), await cspNonce()];
  return (
    <html lang={locale} className={`${jakarta.variable} ${cyr.variable}`} suppressHydrationWarning>
      <body className="prod">
        <script nonce={nonce} dangerouslySetInnerHTML={{ __html: THEME }} />
        <Sprite />
        <NextIntlClientProvider locale={locale} messages={messages}>
          <RouteProgress />
          <DesktopHeader />
          <HeaderChrome />
          <main>{children}</main>
          <SpecFooter />
          <MobileChrome />
          <StoryHost />
          <ImgSrcset />
          <BookingSourceTracker />
          <LocationPrompt />
        </NextIntlClientProvider>
      </body>
    </html>
  );
}

import type { Metadata, Viewport } from "next";
import { Plus_Jakarta_Sans } from "next/font/google";
import { NextIntlClientProvider } from "next-intl";
import { getLocale, getMessages } from "next-intl/server";

import { BottomTabs } from "@/components/BottomTabs";
import { Footer } from "@/components/Footer";
import { Header } from "@/components/Header";
import "./globals.css";

const jakarta = Plus_Jakarta_Sans({ subsets: ["latin", "latin-ext"], weight: ["400", "500", "600", "700", "800"], variable: "--font-jakarta", display: "swap" });
const SITE = process.env.NEXT_PUBLIC_SITE_URL || "https://new-app.getbooqi.tech";

export const metadata: Metadata = {
  metadataBase: new URL(SITE),
  title: { default: "booqi", template: "%s · booqi" },
  description: "Salon, barber, nail, brow and spa bookings in one place.",
  openGraph: { siteName: "booqi", type: "website", images: ["/og/og-image.png"] },
};
export const viewport: Viewport = { themeColor: "#6f52ed", width: "device-width", initialScale: 1 };

const THEME = `try{var t=localStorage.getItem('booqi.theme');if(!t&&matchMedia('(prefers-color-scheme: dark)').matches)t='dark';if(t==='dark')document.documentElement.dataset.theme='dark'}catch(e){}`;

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const [locale, messages] = [await getLocale(), await getMessages()];
  return (
    <html lang={locale} className={jakarta.variable} suppressHydrationWarning>
      <head><script dangerouslySetInnerHTML={{ __html: THEME }} /></head>
      <body className="min-h-dvh pb-16 font-sans antialiased lg:pb-0">
        <NextIntlClientProvider locale={locale} messages={messages}>
          <Header />
          <main>{children}</main>
          <Footer />
          <BottomTabs />
        </NextIntlClientProvider>
      </body>
    </html>
  );
}

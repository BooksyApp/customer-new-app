import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  const base = (process.env.NEXT_PUBLIC_SITE_URL || "https://new-app.getbooqi.tech").replace(/\/+$/, "");
  return {
    rules: [
      // The signed-in half is nobody's search result, and crawling it would only produce
      // sign-in pages in the index.
      { userAgent: "*", allow: "/", disallow: ["/activity", "/rewards", "/profile", "/saved", "/balance", "/signin", "/forgot-password", "/reset-password", "/manage", "/super-cloundo"] },
    ],
    sitemap: `${base}/sitemap.xml`,
  };
}

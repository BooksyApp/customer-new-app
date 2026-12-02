import type { MetadataRoute } from "next";

import { api, salonPath } from "@/lib/api";

/**
 * Every salon, listed for search engines.
 *
 * This is the reason the web version exists: an app cannot be indexed, so a salon on
 * booqi was invisible to anyone who searched for it by name.
 */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = process.env.NEXT_PUBLIC_SITE_URL || "https://booqi.app";
  const salons = await api.salons().catch(() => []);

  return [
    { url: base, changeFrequency: "daily", priority: 1 },
    { url: `${base}/search`, changeFrequency: "daily", priority: 0.8 },
    { url: `${base}/for-business`, changeFrequency: "monthly", priority: 0.6 },
    { url: `${base}/business`, changeFrequency: "monthly", priority: 0.8 },
    { url: `${base}/legal/terms`, priority: 0.1 },
    { url: `${base}/legal/privacy`, priority: 0.1 },
    { url: `${base}/legal/cookies`, priority: 0.1 },
    { url: `${base}/delete-account`, priority: 0.1 },
    ...salons.map((salon) => ({
      url: `${base}${salonPath(salon)}`,
      changeFrequency: "weekly" as const,
      priority: 0.7,
    })),
  ];
}

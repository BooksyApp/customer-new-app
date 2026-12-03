import type { MetadataRoute } from "next";

import { apiBase, salonPath } from "@/lib/api";
import { SITE } from "@/lib/seo";

/**
 * Every public salon, listed for search engines.
 *
 * This is the reason the web version exists: an app cannot be indexed, so a salon on
 * booqi was invisible to anyone who searched for it by name.
 *
 * Rendered per request (a build without the API must never bake an empty list), but the
 * salon list itself sits in Next's data cache for 15 minutes so crawlers cost the API
 * one call per quarter hour. /api/public/studios lists only approved, public salons.
 */
export const dynamic = "force-dynamic";

type Row = { id?: unknown; slug?: unknown; createdAt?: unknown; updatedAt?: unknown };

async function publicSalons(): Promise<Row[]> {
  try {
    const res = await fetch(`${apiBase()}/api/public/studios`, { next: { revalidate: 900 } });
    if (!res.ok) return [];
    const rows = (await res.json()) as unknown;
    return Array.isArray(rows) ? (rows as Row[]) : [];
  } catch {
    return [];
  }
}

const date = (v: unknown) => {
  const d = typeof v === "string" && v ? new Date(v) : null;
  return d && !Number.isNaN(d.getTime()) ? d : undefined;
};

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const salons = await publicSalons();
  const seen = new Set<string>();

  return [
    { url: `${SITE}/`, changeFrequency: "daily", priority: 1 },
    { url: `${SITE}/search`, changeFrequency: "daily", priority: 0.8 },
    { url: `${SITE}/for-business`, changeFrequency: "monthly", priority: 0.6 },
    { url: `${SITE}/business`, changeFrequency: "monthly", priority: 0.8 },
    { url: `${SITE}/legal/terms`, priority: 0.1 },
    { url: `${SITE}/legal/privacy`, priority: 0.1 },
    { url: `${SITE}/legal/cookies`, priority: 0.1 },
    { url: `${SITE}/delete-account`, priority: 0.1 },
    ...salons.flatMap((s) => {
      if (s.id == null) return [];
      const url = `${SITE}${salonPath({ id: String(s.id), slug: typeof s.slug === "string" ? s.slug : null })}`;
      if (seen.has(url)) return [];
      seen.add(url);
      return [{ url, lastModified: date(s.updatedAt) ?? date(s.createdAt), changeFrequency: "weekly" as const, priority: 0.7 }];
    }),
  ];
}

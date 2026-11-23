import type { Metadata } from "next";

import { apiBase } from "@/lib/api";
import { apiFetch } from "./apiFetch";

/**
 * Operator-edited site content (admin > Website content): home banners, FAQ answers, legal
 * pages and SEO texts, served by /api/public/content. Every caller keeps its bundled text as
 * the fallback, so an empty list, a slow API or an error changes nothing on the page.
 */
export type SiteContentItem = {
  kind: "banner" | "faq" | "page" | "seo";
  slug: string | null;
  locale: string;
  title: string;
  body: string;
  group_name: string | null;
  link_url: string | null;
  image_url: string | null;
  sort_order: number;
};

export async function siteContent(kind: SiteContentItem["kind"], locale: string, slug?: string): Promise<SiteContentItem[]> {
  try {
    const qs = new URLSearchParams({ kind, locale });
    if (slug) qs.set("slug", slug);
    const res = await apiFetch(`${apiBase()}/api/public/content?${qs}`, { next: { revalidate: 60 } });
    if (!res.ok) return [];
    const rows = (await res.json()) as SiteContentItem[];
    return Array.isArray(rows) ? rows : [];
  } catch {
    return [];
  }
}

/** A legal page the operator has written for this language, or null to use the bundled text. */
export async function legalOverride(slug: string, locale: string): Promise<{ title: string; body: string } | null> {
  const [row] = await siteContent("page", locale, slug);
  return row && row.body.trim() ? { title: row.title, body: row.body.replace(/\r\n/g, "\n") } : null;
}

/** Search-engine title and description for a page, from admin; `fallback` is returned untouched when none is set. */
export async function seoMetadata(slug: string, locale: string, fallback: Metadata = {}): Promise<Metadata> {
  const [row] = await siteContent("seo", locale, slug);
  if (!row) return fallback;
  return { ...fallback, title: row.title, ...(row.body.trim() ? { description: row.body.trim() } : {}) };
}

/** Only an https link or a site path is ever rendered as a link (the API enforces it too). */
export function safeLink(url: string | null): string | null {
  if (!url) return null;
  return /^https:\/\/\S+$/.test(url) || /^\/[^/\s]\S*$/.test(url) ? url : null;
}

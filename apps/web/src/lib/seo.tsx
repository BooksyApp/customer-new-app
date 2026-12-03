import type { Metadata } from "next";

import { cspNonce } from "@/lib/nonce";

/** The public origin, no trailing slash. Same default as the root layout's metadataBase. */
export const SITE = (process.env.NEXT_PUBLIC_SITE_URL || "https://new-app.getbooqi.tech").replace(/\/+$/, "");
export const OG_IMAGE = "/og/og-image-az.png";

/**
 * Full metadata for one indexable page. Next merges `openGraph` / `twitter` shallowly, so a
 * page that sets them must repeat siteName, image and locale or they are lost.
 */
export function pageMeta({ title, description, path, image }: { title: string; description: string; path: string; image?: string | null }): Metadata {
  const images = [image || OG_IMAGE];
  return {
    title: { absolute: title },
    description,
    alternates: { canonical: path },
    openGraph: { type: "website", siteName: "booqi", locale: "az_AZ", url: path, title, description, images },
    twitter: { card: "summary_large_image", title, description, images },
  };
}

/** A schema.org block. `<` is escaped so text from a salon can never close the script tag. */
export async function JsonLd({ data }: { data: unknown }) {
  const nonce = await cspNonce();
  return <script type="application/ld+json" nonce={nonce} dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, "\\u003c") }} />;
}

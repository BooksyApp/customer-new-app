/**
 * The salon panel's origin — the one place the site says where it lives. It has its own
 * host (business.getbooqi.tech; it was getbooqi.tech/manage). Baked in at build time from
 * NEXT_PUBLIC_HUB_URL (deploy build-arg; dev: http://localhost:5173).
 */
export const HUB_URL = (process.env.NEXT_PUBLIC_HUB_URL || "https://business.getbooqi.tech").replace(/\/+$/, "");

/** A page of the panel: hubHref("/login") → https://business.getbooqi.tech/login */
export const hubHref = (path: string) => `${HUB_URL}${path.startsWith("/") ? path : `/${path}`}`;

import path from "node:path";
import { fileURLToPath } from "node:url";

import createNextIntlPlugin from "next-intl/plugin";

import { uploadRemotePatterns } from "./src/lib/image-hosts.mjs";

const withNextIntl = createNextIntlPlugin("./src/i18n/request.ts");

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // @booqi/shared is TypeScript source in the monorepo, so Next compiles it with the app.
  transpilePackages: ["@booqi/shared"],
  // Spec frames (src/spec-html/*.html) are imported as raw strings.
  webpack(config) { config.module.rules.push({ test: /\.html$/, type: "asset/source" }); return config; },
  // The floating dev badge overlapped the bottom tab bar in screenshots.
  devIndicators: false,
  // A self-contained server bundle: the runtime image copies .next/standalone and needs
  // no node_modules, which keeps it small enough to sit on the same 8 GB box as the API.
  output: "standalone",
  // The monorepo root, so the standalone trace keeps packages/shared and the server lands
  // at .next/standalone/apps/web/server.js (see Dockerfile.web). ESM has no __dirname.
  outputFileTracingRoot: path.join(path.dirname(fileURLToPath(import.meta.url)), "../../"),
  // Old site paths (booqi-web) keep working: 301 to the page that replaced them. Query strings
  // carry over. /legal/* needs no rule: the same paths exist here.
  async redirects() {
    return [
      { source: "/activity", destination: "/bookings", permanent: true },
      { source: "/activity/:id", destination: "/bookings/:id", permanent: true },
      { source: "/profile", destination: "/me/profile", permanent: true },
      { source: "/saved", destination: "/me/saved", permanent: true },
      { source: "/rewards", destination: "/me/loyalty", permanent: true },
      { source: "/support", destination: "/help", permanent: true },
      { source: "/salon/:id/book", destination: "/salon/:id", permanent: true },
      { source: "/categories", destination: "/search", permanent: true },
    ];
  },
  images: {
    // SEC-25: only booqi's own uploads on the API origin (from NEXT_PUBLIC_API_BASE, so
    // staging and production each allow themselves). Anything else is rendered unoptimised
    // by the components (see src/lib/image-hosts.mjs) — never proxied through this server.
    remotePatterns: uploadRemotePatterns(),
    dangerouslyAllowSVG: false,
    contentDispositionType: "attachment",
    // A cover is displayed at card and hero sizes; there is no reason to generate more.
    deviceSizes: [640, 828, 1080, 1200, 1920],
  },
};

export default withNextIntl(nextConfig);

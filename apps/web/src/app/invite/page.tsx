import type { Metadata } from "next";

import { cspNonce } from "@/lib/nonce";

export const metadata: Metadata = { title: "booqi-yə dəvət", robots: { index: false } };

/**
 * https://getbooqi.tech/invite?ref=CODE. With the app installed (and the verified app link set up) the OS opens the app
 * directly. Otherwise this page tries booqi://invite?ref=CODE and, if nothing opens within ~1.5s, shows the web sign-up with the code.
 */
export default async function Invite({ searchParams }: { searchParams: Promise<{ ref?: string }> }) {
  const nonce = await cspNonce();
  const ref = ((await searchParams).ref ?? "").replace(/[^A-Za-z0-9_-]/g, "").slice(0, 40).toUpperCase();
  const web = `/signin?mode=up${ref ? `&ref=${encodeURIComponent(ref)}` : ""}`;
  const app = `booqi://invite${ref ? `?ref=${encodeURIComponent(ref)}` : ""}`;
  const js = `(function(){var ua=navigator.userAgent||"";if(!/Android|iPhone|iPad/i.test(ua))return location.replace(${JSON.stringify(web)});var t=setTimeout(function(){location.replace(${JSON.stringify(web)})},1500);document.addEventListener("visibilitychange",function(){if(document.hidden)clearTimeout(t)});location.href=${JSON.stringify(app)};})();`;
  return (
    <main style={{ minHeight: "60vh", display: "grid", placeItems: "center", textAlign: "center", padding: 24 }}>
      <div>
        <h1 style={{ fontSize: 24, fontWeight: 800 }}>booqi-yə dəvət olundunuz</h1>
        {ref && <p style={{ marginTop: 8 }}>Tövsiyə kodu: <b>{ref}</b></p>}
        <p style={{ marginTop: 16 }}><a href={app} style={{ fontWeight: 700 }}>Tətbiqdə aç</a> · <a href={web} style={{ fontWeight: 700 }}>Qeydiyyat</a></p>
        <script nonce={nonce} dangerouslySetInnerHTML={{ __html: js }} />
      </div>
    </main>
  );
}

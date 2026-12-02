"use client";

import { useRouter } from "next/navigation";
import { useEffect, type ReactNode } from "react";

import { soonText } from "@/lib/features";
import { useFeatures } from "@/lib/useFeatures";

/** The ONE placeholder: soft card + "Tezliklə" badge + one line. Only for justified cases (maintenance, closed sign-up page). */
export function SoonCard({ title, text, badge, children }: { title: string; text?: string; badge?: string; children?: ReactNode }) {
  return (
    <div data-soon role="status" className="card" style={{ padding: 28, maxWidth: 440, margin: "48px auto", textAlign: "center" }}>
      <span style={{ display: "inline-block", marginBottom: 10, padding: "3px 12px", borderRadius: 999, background: "var(--vsoft)", color: "var(--vtext)", fontSize: 12, fontWeight: 800 }}>{badge ?? soonText("badge")}</span>
      <div><b style={{ fontSize: 20 }}>{title}</b></div>
      <div className="sm t-m" style={{ marginTop: 8 }}>{text ?? soonText("feat")}</div>
      {children ? <div style={{ marginTop: 16 }}>{children}</div> : null}
    </div>
  );
}

/** Route guard: `data-flag` hides the content while the switch is off (CSS, before paint); once the flags are known a deep link is sent `to`. */
export function RouteGate({ flag, to = "/", children }: { flag: string; to?: string; children: ReactNode }) {
  const f = useFeatures(); const router = useRouter();
  const off = !!f && !f.flag(flag);
  useEffect(() => { if (off) router.replace(to); }, [off, router, to]);
  return <div data-flag={flag} className="contents">{off ? null : children}</div>;
}

type Rule = { flag: string; re: RegExp; up: string };
/** Static spec frames carry hard-coded sample text; these rows/cards are hidden by label while their switch is off. `up` = the nearest block to hide. */
const RULES: Rule[] = [
  { flag: "ilk100_home", re: /^İlk 100$/, up: ".card" },
  { flag: "gift_cards", re: /^Hədiyyə kartı indi salon səhifəsində/, up: ".row.gap12" },
  { flag: "gift_cards", re: /^(Hədiyyə kartları|Hədiyyə kartlarım|Kart al|Bu salonun hədiyyə kartı)$/, up: "li, a, .row, [data-go]" },
  { flag: "loyalty_cards", re: /^Sadiqlik$/, up: "li, a, .row, [data-go]" },
  { flag: "platform_referral", re: /^Dəvət et$/, up: "li, a, .row, [data-go]" },
  { flag: "dark_mode", re: /^Qaranlıq$/, up: "label, button, [data-act], .row" },
];

function sweep(on: (k: string) => boolean) {
  document.querySelectorAll<HTMLElement>("[data-fh]").forEach((e) => { if (on(e.dataset.fh!)) { e.style.display = ""; e.removeAttribute("data-fh"); } });
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    const t = (n.textContent ?? "").trim(); if (!t || t.length > 90) continue;
    for (const r of RULES) {
      if (on(r.flag) || !r.re.test(t)) continue;
      const el = (n.parentElement?.closest(r.up) ?? n.parentElement) as HTMLElement | null;
      if (el && !el.dataset.fh) { el.style.display = "none"; el.dataset.fh = r.flag; }
    }
  }
}

/** Mounted once in the root layout: keeps <html data-off> in sync, sweeps spec frames, shows the announcement and the maintenance screen. */
export function FlagsRoot() {
  const f = useFeatures();
  useEffect(() => {
    if (!f) return;
    let raf = 0;
    const run = () => { raf = 0; sweep(f.flag); };
    run();
    const mo = new MutationObserver(() => { if (!raf) raf = requestAnimationFrame(run); });
    mo.observe(document.body, { childList: true, subtree: true });
    return () => { mo.disconnect(); if (raf) cancelAnimationFrame(raf); };
  }, [f]);
  if (!f) return null;
  if (f.webMaintenance) return (
    <div role="alert" style={{ position: "fixed", inset: 0, zIndex: 9999, background: "var(--bg, #fbf7f2)", display: "grid", placeItems: "center", padding: 16 }}>
      <SoonCard badge="Texniki işlər" title="Qısa fasilə" text={f.webMaintenanceMessage || "Xidməti yeniləyirik. Bir azdan yenidən yoxlayın."} />
    </div>
  );
  if (!f.announcement) return null;
  return <div data-announcement role="status" style={{ background: "var(--vsoft)", color: "var(--vtext)", padding: "10px 16px", textAlign: "center", fontSize: 14, fontWeight: 700 }}>{f.announcement}</div>;
}

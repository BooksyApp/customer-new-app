"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";

import { request } from "@/lib/api";
import { messagingApi } from "@/lib/api-messaging";
import { useSession } from "@/lib/session";

const Ic = ({ n }: { n: string }) => <svg className="ic" aria-hidden="true"><use href={`#i-${n}`} /></svg>;
const on = (p: string, h: string) => p === h || p.startsWith(`${h}/`);
const count = (n: number) => (n > 9 ? "9+" : String(n));

/* ---- unread store: one poller (HeaderChrome), many readers (every header variant) ---- */
type Unread = { bell: number; chat: number };
let state: Unread = { bell: 0, chat: 0 };
const subs = new Set<() => void>();
const setUnread = (next: Unread) => { if (next.bell === state.bell && next.chat === state.chat) return; state = next; subs.forEach((f) => f()); };
const useUnread = () => useSyncExternalStore((f) => { subs.add(f); return () => { subs.delete(f); }; }, () => state, () => state);

/** Notifications + chat unread counts of the signed-in customer: on mount, on every route change, on focus and each minute while the tab is visible. 0 when signed out. */
function usePoller(token: string | null) {
  const p = usePathname();
  useEffect(() => {
    if (!token) { setUnread({ bell: 0, chat: 0 }); return; }
    let dead = false;
    const load = () => {
      if (document.visibilityState !== "visible") return;
      request<{ unread?: number }>("/api/notifications/inbox/unread-count", "GET", undefined, token).then((r) => { if (!dead) setUnread({ ...state, bell: Number(r?.unread) || 0 }); }).catch(() => undefined);
      messagingApi.unread(token).then((r) => { if (!dead) setUnread({ ...state, chat: Number(r?.unread) || 0 }); }).catch(() => undefined);
    };
    load();
    const t = setInterval(load, 60000);
    document.addEventListener("visibilitychange", load);
    window.addEventListener("focus", load);
    return () => { dead = true; clearInterval(t); document.removeEventListener("visibilitychange", load); window.removeEventListener("focus", load); };
  }, [token, p]);
}

/* ---- pieces ---- */
function IconLink({ href, icon, label, n, size }: { href: string; icon: string; label: string; n: number; size: number }) {
  return (
    <Link href={href} className="circ hdr-ic" style={{ width: size, height: size }} aria-label={n ? `${label}, ${n} oxunmamış` : label} title={label}>
      <Ic n={icon} />
      {n > 0 && <span className="hdr-badge" aria-hidden="true">{count(n)}</span>}
    </Link>
  );
}

/** Generic small dropdown: button + menu. Esc closes (focus back to the button), arrows move, outside click / route change / Tab close. */
function Dropdown({ button, label, children, className = "" }: { button: (p: { open: boolean }) => React.ReactNode; label: string; children: (close: () => void) => React.ReactNode; className?: string }) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const btn = useRef<HTMLButtonElement>(null);
  const p = usePathname();
  const close = useCallback((refocus = false) => { setOpen(false); if (refocus) btn.current?.focus(); }, []);
  useEffect(() => { setOpen(false); }, [p]);
  useEffect(() => {
    if (!open) return;
    root.current?.querySelector<HTMLElement>("[role=menuitem]")?.focus();
    const down = (e: PointerEvent) => { if (!root.current?.contains(e.target as Node)) setOpen(false); };
    document.addEventListener("pointerdown", down);
    return () => document.removeEventListener("pointerdown", down);
  }, [open]);
  const onKey = (e: React.KeyboardEvent) => {
    if (!open) { if (e.key === "ArrowDown" && e.target === btn.current) { e.preventDefault(); setOpen(true); } return; }
    const items = Array.from(root.current?.querySelectorAll<HTMLElement>("[role=menuitem]") ?? []);
    const i = items.indexOf(document.activeElement as HTMLElement);
    if (e.key === "Escape") { e.preventDefault(); close(true); }
    else if (e.key === "Tab") setOpen(false);
    else if (e.key === "ArrowDown") { e.preventDefault(); items[(i + 1) % items.length]?.focus(); }
    else if (e.key === "ArrowUp") { e.preventDefault(); items[(i - 1 + items.length) % items.length]?.focus(); }
    else if (e.key === "Home") { e.preventDefault(); items[0]?.focus(); }
    else if (e.key === "End") { e.preventDefault(); items[items.length - 1]?.focus(); }
  };
  return (
    <div className={`hm-wrap ${className}`} ref={root} onKeyDown={onKey}>
      <button ref={btn} type="button" className="hm-btn" aria-haspopup="menu" aria-expanded={open} aria-label={label} title={label} onClick={() => setOpen((o) => !o)}>{button({ open })}</button>
      {open && <div className="hm" role="menu" aria-label={label}>{children(() => close(false))}</div>}
    </div>
  );
}

function MenuLink({ href, icon, children, n = 0, onDone }: { href: string; icon: string; children: React.ReactNode; n?: number; onDone: () => void }) {
  return <Link href={href} role="menuitem" tabIndex={-1} onClick={onDone}><Ic n={icon} /><span>{children}</span>{n > 0 && <i>{count(n)}</i>}</Link>;
}

function AvatarMenu({ name, signOut }: { name: string; signOut: () => void }) {
  const router = useRouter();
  const u = useUnread();
  const here = usePathname().startsWith("/me");
  const first = name.split(" ")[0] || "Mən";
  return (
    <Dropdown label={name || "Hesab"} button={() => <span className={`ring${here ? " v" : ""}`}><span style={{ width: 34, height: 34 }}>{(name || "?").charAt(0).toUpperCase()}</span></span>}>
      {(done) => (
        <>
          <div className="hm-h">{name || first}</div>
          <MenuLink href="/me" icon="user" onDone={done}>Mən</MenuLink>
          <MenuLink href="/bookings" icon="cal" onDone={done}>Rezervlərim</MenuLink>
          <MenuLink href="/me/messages" icon="chat" n={u.chat} onDone={done}>Mesajlar</MenuLink>
          <MenuLink href="/me/notifications" icon="bell" n={u.bell} onDone={done}>Bildirişlər</MenuLink>
          <MenuLink href="/me/settings" icon="gear" onDone={done}>Ayarlar</MenuLink>
          <hr />
          <button type="button" role="menuitem" tabIndex={-1} onClick={() => { done(); signOut(); router.push("/"); }}><Ic n="out" /><span>Çıxış</span></button>
        </>
      )}
    </Dropdown>
  );
}

/** The right side of every desktop header (.hd .rt): "Biznes üçün", then bell, chat, avatar menu (or "Daxil ol"). */
export function HeaderRight() {
  const t = useTranslations("n.nav");
  const p = usePathname();
  const { token, name, ready, signOut } = useSession();
  const u = useUnread();
  if (!ready) return null;
  const biz = <Link href="/for-business" style={on(p, "/for-business") ? { color: "var(--vtext)", fontWeight: 700, whiteSpace: "nowrap" } : { whiteSpace: "nowrap" }}>{t("forBusiness")}</Link>;
  if (!token) return <>{biz}<Link href="/signin" className="btn btn-ol s">{t("signIn")}</Link></>;
  return <>{biz}<IconLink href="/me/notifications" icon="bell" label="Bildirişlər" n={u.bell} size={40} /><IconLink href="/me/messages" icon="chat" label="Mesajlar" n={u.chat} size={40} /><AvatarMenu name={name} signOut={signOut} /></>;
}

/** Phone top header (.mhd): bell + chat when signed in; "Daxil ol" when signed out. */
export function MobileRight() {
  const t = useTranslations("n.nav");
  const { token, ready } = useSession();
  const u = useUnread();
  if (!ready) return null;
  if (!token) return <><Link href="/signin" className="btn btn-ol s">{t("signIn")}</Link></>;
  return <><IconLink href="/me/notifications" icon="bell" label="Bildirişlər" n={u.bell} size={38} /><IconLink href="/me/messages" icon="chat" label="Mesajlar" n={u.chat} size={38} /></>;
}

/** Full-screen flows with their own top controls (salon hero, booking steps, search bar, sign-in): no floating bell there. */
const NO_FLOAT = /^\/(salon|booking|search|signin|signup|forgot-password|reset-password|unsubscribe|delete-account|business|me\/messages\/thread)(\/|$)/;
const shown = (el: Element | null) => !!el && (el as HTMLElement).getBoundingClientRect().width > 0;
/**
 * Where the phone bell goes on a page without a visible .mhd: px from the right edge, or null for none.
 * A control the page already has in the top-right corner (the gear on /me) keeps its place; the bell sits to its left.
 */
function floatSpot(signedIn: boolean, path: string): number | null {
  if (!signedIn || NO_FLOAT.test(path) || !window.matchMedia("(max-width: 899px)").matches) return null;
  if (Array.from(document.querySelectorAll(".mhd")).some(shown)) return null;
  let right = 16;
  const top = -window.scrollY;
  for (const el of Array.from(document.querySelectorAll<HTMLElement>("a,button,[role=button],.circ"))) {
    if (el.closest("[data-hdr-float],.tabs,[role=dialog]")) continue;
    const r = el.getBoundingClientRect();
    if (!r.width || r.top - top > 52 || r.bottom - top < 4 || r.right < window.innerWidth - 64) continue;
    right = Math.max(right, Math.round(window.innerWidth - r.left + 8));
  }
  return right;
}

/** Mounted once in the layout: runs the poller, replaces the right side of the spec frames' own (plain HTML) headers with the same React pieces, and puts an unread dot on the "Mən" tab. */
export function HeaderChrome() {
  const { token } = useSession();
  usePoller(token);
  const u = useUnread();
  const p = usePathname();
  const [mounts, setMounts] = useState<{ el: HTMLElement; kind: "d" | "m" }[]>([]);
  /** Phone width, signed in, and the page has no .mhd of its own: the same bell + chat pinned to the top right of the page (right offset in px), or null. */
  const [float, setFloat] = useState<number | null>(null);
  const dot = u.bell + u.chat > 0;
  useEffect(() => {
    const scan = () => {
      let changed = false;
      const next = mounts.filter((m) => m.el.isConnected);
      if (next.length !== mounts.length) changed = true;
      document.querySelectorAll<HTMLElement>(".hd .rt").forEach((rt) => {
        if (rt.closest("[data-chrome]") || rt.hasAttribute("data-hdr")) return;
        const biz = Array.from(rt.children).some((c) => c.tagName === "A" && (c.textContent ?? "").trim() === "Biznes üçün");
        if (!biz && !rt.querySelector(".me, .circ")) return;
        const el = document.createElement("span"); el.setAttribute("data-hdr-mount", ""); rt.setAttribute("data-hdr", ""); rt.append(el);
        next.push({ el, kind: "d" }); changed = true;
      });
      document.querySelectorAll<HTMLElement>(".hd .nav a").forEach((a) => { if (a.querySelector("use[href='#i-user']")) a.setAttribute("data-nav-me", ""); });
      document.querySelectorAll<HTMLElement>(".mhd").forEach((h) => {
        if (h.hasAttribute("data-hdr")) return;
        const el = document.createElement("span"); el.setAttribute("data-hdr-mount", ""); h.setAttribute("data-hdr", ""); h.append(el);
        next.push({ el, kind: "m" }); changed = true;
      });
      document.querySelectorAll<HTMLElement>(".tabs .tab").forEach((t) => { if (t.querySelector("use[href='#i-user']")) { if (dot) t.setAttribute("data-unread", ""); else t.removeAttribute("data-unread"); } });
      if (changed) setMounts(next);
      setFloat((cur) => { const f = floatSpot(!!token, p); return cur === f ? cur : f; });
    };
    scan();
    const t = setInterval(scan, 700); // the frames hydrate (and re-render) after a route change
    return () => clearInterval(t);
  }, [mounts, dot, p, token]);
  return (
    <>
      {mounts.map((m, i) => createPortal(m.kind === "d" ? <HeaderRight /> : <MobileRight />, m.el, String(i)))}
      {float !== null && (
        <div className="hdr-float" data-hdr-float="" style={{ right: float }}>
          <style>{`.hdr-float{position:absolute;top:max(7px,env(safe-area-inset-top));z-index:60;display:flex;align-items:center;gap:8px}@media(min-width:900px){.hdr-float{display:none}}`}</style>
          <MobileRight />
        </div>
      )}
    </>
  );
}

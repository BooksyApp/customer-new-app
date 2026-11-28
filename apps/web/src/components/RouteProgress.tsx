"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useRef } from "react";

/** Slim brand bar at the top: starts on an internal link click, finishes when the pathname/search changes. No dependency. */
function Bar() {
  const ref = useRef<HTMLDivElement>(null);
  const fill = useRef<HTMLElement | null>(null);
  const timers = useRef<{ tick?: number; hide?: number; safety?: number }>({});
  const pathname = usePathname();
  const search = useSearchParams().toString();
  const progress = useRef(0);

  const clear = () => { const t = timers.current; window.clearInterval(t.tick); window.clearTimeout(t.hide); window.clearTimeout(t.safety); };
  const set = (p: number) => { progress.current = p; if (fill.current) fill.current.style.transform = `scaleX(${p})`; };

  const finish = () => {
    clear();
    if (ref.current?.dataset.on !== "1") return;
    set(1);
    timers.current.hide = window.setTimeout(() => { ref.current?.removeAttribute("data-on"); window.setTimeout(() => set(0), 300); }, 180);
  };

  useEffect(() => {
    fill.current = ref.current?.firstElementChild as HTMLElement | null;
    const start = () => {
      clear();
      ref.current?.setAttribute("data-on", "1");
      set(0.12);
      timers.current.tick = window.setInterval(() => set(progress.current + (0.9 - progress.current) * 0.08), 200);
      timers.current.safety = window.setTimeout(finish, 15000);
    };
    const onClick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = (e.target as Element | null)?.closest?.("a");
      if (!a || a.target === "_blank" || a.hasAttribute("download")) return;
      const u = new URL(a.href, location.href);
      if (u.origin !== location.origin) return;
      if (u.pathname === location.pathname && u.search === location.search) return;
      start();
    };
    document.addEventListener("click", onClick, true);
    return () => { document.removeEventListener("click", onClick, true); clear(); };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // route committed -> complete
  useEffect(() => { finish(); // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pathname, search]);

  return <div ref={ref} className="route-bar" role="progressbar" aria-hidden><i /></div>;
}

export function RouteProgress() {
  return <Suspense fallback={null}><Bar /></Suspense>;
}

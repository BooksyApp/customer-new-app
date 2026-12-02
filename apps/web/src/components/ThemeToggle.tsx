"use client";

import { useEffect, useState } from "react";

import { Icon } from "./Icon";

export function ThemeToggle({ label }: { label: string }) {
  const [dark, setDark] = useState(false);
  useEffect(() => setDark(document.documentElement.dataset.theme === "dark"), []);
  const flip = () => {
    const next = dark ? "light" : "dark";
    document.documentElement.dataset.theme = next;
    try { localStorage.setItem("booqi.theme", next); } catch {}
    setDark(!dark);
  };
  return <button type="button" data-flag="dark_mode" onClick={flip} aria-label={label} className="flex h-10 w-10 items-center justify-center rounded-full text-ink hover:bg-fill"><Icon n={dark ? "sun" : "moon"} s={19} /></button>;
}

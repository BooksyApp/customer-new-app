"use client";

import { useState } from "react";

import { apiBase } from "@/lib/api";
import { COPY, type Lang } from "./copy";

export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Optional email-request form. Never auto-submits; the API answers 204 whatever the address. */
export function AndroidTestForm({ lang, initialEmail, app }: { lang: Lang; initialEmail: string; app: "CUSTOMER" }) {
  const c = COPY[lang];
  const [email, setEmail] = useState(initialEmail);
  const [state, setState] = useState<"idle" | "busy" | "done">("idle");
  const [err, setErr] = useState("");

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const v = email.trim();
    if (state === "busy") return;
    if (!EMAIL_RE.test(v)) { setErr(c.bad); return; }
    setErr(""); setState("busy");
    try {
      const r = await fetch(`${apiBase()}/api/public/android-tester`, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: v, app, source: "OTHER" }),
      });
      if (!r.ok) throw new Error(String(r.status));
      setState("done");
    } catch { setErr(c.fail); setState("idle"); }
  };

  if (state === "done") return <p role="status" className="rounded-card bg-vsoft p-5 text-[16px] font-bold text-vtext">{c.done}</p>;
  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-3">
      <label className="text-[14px] font-bold" htmlFor="at-email">{c.label}</label>
      <input id="at-email" type="email" autoComplete="email" value={email} placeholder={c.placeholder}
        onChange={(e) => setEmail(e.target.value)}
        className="h-12 rounded-full bg-surface px-5 text-[16px] shadow-[inset_0_0_0_1px_var(--line)] outline-none focus:shadow-[inset_0_0_0_2px_var(--violet)]" />
      {err && <div role="alert" className="text-[13.5px] font-bold" style={{ color: "#e83e63" }}>{err}</div>}
      <button type="submit" disabled={state === "busy"} className="inline-flex h-[52px] items-center justify-center rounded-full bg-violet px-7 text-[16px] font-bold text-white shadow-cta transition hover:brightness-110 active:scale-[.98] disabled:opacity-50">
        {state === "busy" ? c.sending : c.submit}
      </button>
    </form>
  );
}

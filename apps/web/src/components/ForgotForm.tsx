"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

import { api, ApiError } from "@/lib/api";
import { useSession } from "@/lib/session";
import { esc } from "@/lib/spec/h";
import d18 from "@/spec-html/W18.desktop.html";
import m18 from "@/spec-html/W18.mobile.html";
import m18b from "@/spec-html/W18.mobile2.html";
import { EmailCodeForm } from "./EmailCodeForm";
import { SpecPage } from "./SpecPage";

/**
 * W18 password recovery (exact frame HTML). Sends a six-digit code (email OTP) and switches to the
 * code + new password step; the older emailed link still works on /reset-password.
 */
export function ForgotForm() {
  const router = useRouter();
  const { signIn } = useSession();
  const [codeStep, setCodeStep] = useState<number | null>(null);
  const [email, setEmail] = useState(""), [sent, setSent] = useState(false), [busy, setBusy] = useState(false), [wait, setWait] = useState(0);
  useEffect(() => { if (wait <= 0) return; const t = setTimeout(() => setWait(wait - 1), 1000); return () => clearTimeout(t); }, [wait]);
  const send = async () => {
    if (busy || !email.trim() || wait > 0) return;
    setBusy(true);
    try {
      // never reveals whether the address exists: the answer is the same either way
      setCodeStep(await api.forgotPasswordCode(email.trim()));
    } catch (x) {
      if (x instanceof ApiError && x.code === "OTP_RESEND_COOLDOWN") setCodeStep(Number((x.data as { retryAfterSeconds?: number })?.retryAfterSeconds ?? 60));
      else { setSent(true); setWait(45); }
    } finally { setBusy(false); }
  };
  useEffect(() => {
    if (codeStep !== null) return;
    for (const r of Array.from(document.querySelectorAll<HTMLElement>('[data-spec="W18"]'))) {
      const act = (b: Element, a: string) => { b.setAttribute("data-act", a); (b as HTMLElement).style.cursor = "pointer"; };
      r.querySelectorAll<HTMLElement>(".btn, .vt, .circ").forEach((b) => {
        const t = (b.textContent ?? "").trim();
        if (t === "Link göndər") { act(b, "send"); b.textContent = "Kod göndər"; } else if (t === "Kod göndər") act(b, "send"); else if (t.startsWith("Yenidən göndər")) { act(b, "send"); b.textContent = wait > 0 ? `Yenidən göndər · 0:${String(wait).padStart(2, "0")}` : "Yenidən göndər"; b.style.opacity = wait > 0 ? ".55" : ""; } else if (t === "Daxil olmağa qayıt") act(b, "back"); else if (b.querySelector("use[href='#i-back']")) act(b, "back");
      });
      const b = r.querySelector<HTMLElement>("label.fld b");
      if (b && !b.querySelector("input")) { b.innerHTML = `<input type="email" autocomplete="email" data-k="email" value="" style="width:100%;background:transparent;font:inherit;color:inherit;border:0;outline:0">`; }
      if (!sent) r.querySelectorAll(".t-m").forEach((e) => { if (/bərpa linki göndərək/.test(e.textContent ?? "")) e.textContent = "E-poçtunuzu yazın, şifrəni yeniləmək üçün 6 rəqəmli kod göndərək."; });
      if (sent) {
        r.querySelectorAll(".t-m").forEach((e) => { if (/bərpa linki göndərək|ünvanına bərpa/.test(e.textContent ?? "")) e.textContent = `${email} ünvanına bərpa linki göndərdik. Gəlməyibsə, «Spam» qovluğuna baxın.`; });
        const h = r.querySelector(".h1, .ttl"); if (h) h.textContent = "E-poçtunuzu yoxlayın";
        r.querySelector("label.fld")?.setAttribute("style", "display:none");
      }
    }
  });
  useEffect(() => {
    if (codeStep !== null) return;
    const click = (e: Event) => { const el = (e.target as Element | null)?.closest<HTMLElement>("[data-act]"); if (!el) return; if (el.dataset.act === "send") void send(); else router.push("/signin"); };
    const input = (e: Event) => { const t = e.target as HTMLInputElement; if (t.dataset?.k === "email") setEmail(t.value); };
    document.addEventListener("click", click); document.addEventListener("input", input);
    return () => { document.removeEventListener("click", click); document.removeEventListener("input", input); };
  });
  void esc;
  if (codeStep !== null) {
    return <EmailCodeForm email={email.trim()} mode="reset" resendAfter={codeStep}
      onDone={(r) => { signIn(r); router.replace("/"); }} onChangeEmail={() => setCodeStep(null)} />;
  }
  return <SpecPage plain key={sent ? "s" : "f"} id="W18" desktop={d18} mobile={sent ? m18b : m18} />;
}

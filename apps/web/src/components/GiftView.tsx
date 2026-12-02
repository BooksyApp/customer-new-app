"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useState } from "react";

import { api, ApiError, type OnlineSales, type PublicSalon } from "@/lib/api";
import { giftBuyOn } from "@/lib/payments";
import { useSession } from "@/lib/session";
import { Icon } from "./Icon";
import { SignInGate } from "./SignInGate";

/** W15: send a salon gift card. Online checkout (the one thing paid on the site); needs an account. */
export function GiftView() {
  const t = useTranslations("n.gift");
  const locale = useLocale();
  const sp = useSearchParams();
  const { token, ready } = useSession();
  const [salons, setSalons] = useState<PublicSalon[]>([]);
  const [salonId, setSalonId] = useState(sp.get("salon") ?? "");
  const [sales, setSales] = useState<OnlineSales | null>(null);
  const [amount, setAmount] = useState(0), [name, setName] = useState(""), [email, setEmail] = useState(""), [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false), [err, setErr] = useState("");
  const router = useRouter(); const [payOn, setPayOn] = useState<boolean | null>(null);
  useEffect(() => { if (payOn === false) router.replace("/"); }, [payOn, router]); // online payments off: gift cards cannot be bought here, so the page is not offered
  useEffect(() => { api.salons().then(setSalons).catch(() => {}); void giftBuyOn().then(setPayOn); }, []);
  useEffect(() => {
    setSales(null);
    if (salonId) api.salonOnlineSales(salonId).then((s) => { setSales(s); setAmount(s.giftCards.presets?.[1] ?? s.giftCards.presets?.[0] ?? s.giftCards.min ?? 50); }).catch(() => setSales({ enabled: false, currency: "", giftCards: { enabled: false }, wallet: { enabled: false }, shop: { enabled: false, products: [] } }));
  }, [salonId]);
  if (!ready || payOn === false) return null;
  if (!token) return <SignInGate title={t("gateTitle")} body={t("gateBody")} />;
  const gc = sales?.giftCards;
  const pay = async (e: React.FormEvent) => {
    e.preventDefault(); if (!payOn) return; setBusy(true); setErr("");
    try {
      const o = window.location.origin;
      const r = await api.giftCardCheckout(token, salonId, { amount, recipientName: name.trim(), recipientEmail: email.trim(), message: msg.trim() || undefined, locale, successUrl: `${o}/gift?done=1`, cancelUrl: `${o}/gift?salon=${salonId}` });
      window.location.href = r.checkoutUrl;
    } catch (x) { setErr(x instanceof ApiError && x.message ? x.message : t("failed")); setBusy(false); }
  };
  const field = "h-[52px] w-full rounded-2xl bg-surface px-4 text-[16px] shadow-[inset_0_0_0_1px_var(--line)] outline-none focus:shadow-[inset_0_0_0_2px_var(--violet)]";
  if (sp.get("done")) return <div className="wrap max-w-md py-16 text-center"><span className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-oksoft text-ok"><Icon n="check" s={30} /></span><h1 className="h2 mt-5">{t("done")}</h1><p className="sub mt-2">{t("doneBody")}</p></div>;
  return (
    <div className="wrap max-w-xl py-5 md:py-8">
      <h1 className="h1">{t("title")}</h1><p className="sub mt-1">{t("sub")}</p>
      <label className="mt-6 block"><span className="mb-1 block text-[13px] font-bold text-muted">{t("salon")}</span>
        <select value={salonId} onChange={(e) => setSalonId(e.target.value)} className={field}><option value="">{t("pickSalon")}</option>{salons.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select></label>
      {salonId && sales && !gc?.enabled && <p className="mt-4 rounded-2xl bg-fill p-4 text-[14px]">{t("notAvailable")}</p>}
      {gc?.enabled && (
        <form onSubmit={pay} className="mt-5 space-y-3">
          <div className="flex flex-wrap gap-2" role="group" aria-label={t("amount")}>{(gc.presets ?? []).map((p) => <button type="button" key={p} onClick={() => setAmount(p)} aria-pressed={amount === p} className={`h-11 rounded-full px-5 font-bold ${amount === p ? "bg-ink text-canvas" : "bg-surface shadow-[inset_0_0_0_1px_var(--line)]"}`}>{p} {sales?.currency}</button>)}</div>
          <input type="number" min={gc.min} max={gc.max} required value={amount || ""} onChange={(e) => setAmount(Number(e.target.value))} aria-label={t("amount")} className={field} />
          <input required value={name} onChange={(e) => setName(e.target.value)} placeholder={t("recipient")} aria-label={t("recipient")} className={field} />
          <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder={t("recipientEmail")} aria-label={t("recipientEmail")} className={field} />
          <textarea value={msg} onChange={(e) => setMsg(e.target.value)} rows={3} maxLength={300} placeholder={t("message")} aria-label={t("message")} className="w-full rounded-2xl bg-surface p-4 text-[16px] shadow-[inset_0_0_0_1px_var(--line)] outline-none focus:shadow-[inset_0_0_0_2px_var(--violet)]" />
          {err && <p role="alert" className="rounded-2xl bg-gsoft p-3.5 text-[14px] font-bold text-gink">{err}</p>}
          <button disabled={busy || !payOn} aria-disabled={!payOn} className="h-[52px] w-full rounded-full bg-violet text-[16px] font-bold text-white shadow-cta disabled:cursor-not-allowed disabled:opacity-60">{t("pay", { n: amount, c: sales?.currency ?? "" })}</button>
          <p className="text-center text-[12px] text-muted">{t("note")}</p>
        </form>
      )}
    </div>
  );
}

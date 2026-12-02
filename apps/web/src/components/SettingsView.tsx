"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";

import { api, ApiError } from "@/lib/api";
import { accountApi, type NotifChannels, type NotifPrefs } from "@/lib/api-account";
import { useSession } from "@/lib/session";
import { useAccountSummary } from "@/lib/useAccountSummary";
import { AccountShell } from "./account/AccountShell";
import { Icon } from "./Icon";
import { Sheet } from "./Sheet";

type Consent = { allowMarketingEmails: boolean; allowSmsNotifications: boolean; salonCount: number };
type Key = keyof NotifPrefs;

const TYPES: [Key, string, string][] = [
  ["BOOKING_REMINDER", "Rezerv xatırlatmaları", "Görüşdən əvvəl xatırlatma"],
  ["BOOKING_CHANGE", "Rezerv dəyişiklikləri", "Təsdiq, vaxt dəyişikliyi və ləğv barədə xəbər"],
  ["SALON_NEWS", "Salon yenilikləri", "Saxladığınız salonlardan xəbərlər və təkliflər"],
  ["MESSAGES", "Mesajlar", "Salon yazışmada cavab verəndə"],
  ["LOOKS_STORIES", "Görünüşlər və hekayələr", "Salonların yeni işləri"],
  ["SUPPORT_REPLY", "Dəstək cavabları", "Müraciətinizə cavab gələndə"],
];
const LANGS: [string, string][] = [["az", "Azərbaycan"], ["en", "English"], ["ru", "Русский"]];
const THEMES: [string, string][] = [["", "Sistem"], ["light", "Açıq"], ["dark", "Qaranlıq"]];
const RED = "#e83e63";

const store = (k: string, v?: string | null) => { try { if (v === undefined) return localStorage.getItem(k); if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch { /* ignore */ } return null; };
const systemDark = () => { try { return matchMedia("(prefers-color-scheme: dark)").matches; } catch { return false; } };
const errText = (x: unknown, d: string) => (x instanceof ApiError && x.message ? x.message : d);

function Section({ title, hint, children }: { title: string; hint?: string; children: ReactNode }) {
  return (
    <section className="mb-7">
      <h2 className="mb-2 px-1 text-[12.5px] font-extrabold uppercase tracking-[.06em] text-muted">{title}</h2>
      {children}
      {hint && <p className="mt-2 px-1 text-[12.5px] leading-[1.45] text-muted">{hint}</p>}
    </section>
  );
}
const Card = ({ children, danger }: { children: ReactNode; danger?: boolean }) => (
  <div className={`overflow-hidden rounded-[20px] bg-surface shadow-card [&>*+*]:border-t [&>*+*]:border-line ${danger ? "ring-1 ring-[color:rgba(232,62,99,.28)]" : ""}`}>{children}</div>
);
const RowBody = ({ icon, label, sub, danger, right }: { icon?: string; label: string; sub?: string; danger?: boolean; right?: ReactNode }) => (
  <>
    {icon && <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-vsoft text-vtext" style={danger ? { background: "rgba(232,62,99,.12)", color: RED } : undefined}><Icon n={icon} s={18} /></span>}
    <span className="min-w-0 flex-1">
      <span className="block text-[15px] font-bold" style={danger ? { color: RED } : undefined}>{label}</span>
      {sub && <span className="mt-0.5 block text-[13px] leading-[1.4] text-muted">{sub}</span>}
    </span>
    {right}
  </>
);
const rowCls = "flex w-full items-center gap-3 px-4 py-3.5 text-left";
const Chev = () => <Icon n="chev" s={16} className="shrink-0 text-muted" />;

function Switch({ on, onChange, label, disabled }: { on: boolean; onChange: (v: boolean) => void; label: string; disabled?: boolean }) {
  return (
    <button type="button" role="switch" aria-checked={on} aria-label={label} disabled={disabled} onClick={() => onChange(!on)}
      className={`relative h-[28px] w-[48px] shrink-0 rounded-full transition-colors disabled:opacity-45 ${on ? "bg-violet" : "bg-fill2"}`}>
      <span className={`absolute top-[3px] h-[22px] w-[22px] rounded-full bg-white shadow transition-all ${on ? "left-[23px]" : "left-[3px]"}`} />
    </button>
  );
}

function Segmented({ value, options, onChange, label }: { value: string; options: [string, string][]; onChange: (v: string) => void; label: string }) {
  return (
    <div role="radiogroup" aria-label={label} className="flex rounded-full bg-fill p-1">
      {options.map(([k, n]) => (
        <button key={k} type="button" role="radio" aria-checked={value === k} onClick={() => onChange(k)}
          className={`h-10 flex-1 rounded-full px-3 text-[13.5px] font-bold transition ${value === k ? "bg-surface text-ink shadow-card" : "text-muted hover:text-ink"}`}>{n}</button>
      ))}
    </div>
  );
}

/** /me/settings: Hesab, Bildirişlər, Görünüş və dil, Məxfilik və hüquqi, Kömək, then the danger zone. */
export function SettingsView() {
  const router = useRouter();
  const { token, name, email, signOut } = useSession();
  const sum = useAccountSummary(token);
  const [prefs, setPrefs] = useState<NotifPrefs | null>(null);
  const [cons, setCons] = useState<Consent | null>(null);
  const [loadErr, setLoadErr] = useState(false);
  const [saveErr, setSaveErr] = useState("");
  const [lang, setLang] = useState("az");
  const [theme, setTheme] = useState("");
  const [sheet, setSheet] = useState<null | "pw" | "erase" | "del" | "out">(null);
  const [cur, setCur] = useState(""); const [nw, setNw] = useState("");
  const [pw, setPw] = useState("");
  const [msg, setMsg] = useState<{ ok: boolean; t: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [exp, setExp] = useState<{ ok: boolean; t: string } | null>(null);

  useEffect(() => {
    setLang(document.cookie.match(/NEXT_LOCALE=(\w+)/)?.[1] ?? "az");
    const t = store("booqi.theme"); setTheme(t === "dark" || t === "light" ? t : "");
  }, []);
  const load = () => {
    if (!token) return;
    setLoadErr(false);
    accountApi.notificationPrefs(token).then(setPrefs).catch(() => setLoadErr(true));
    api.getConsent(token).then(setCons).catch(() => setLoadErr(true));
  };
  useEffect(load, [token]); // eslint-disable-line react-hooks/exhaustive-deps

  const failed = () => { setSaveErr("Dəyişiklik saxlanmadı. Yenidən cəhd edin."); load(); };
  const setCh = (k: Key, ch: keyof NotifChannels, v: boolean) => {
    if (!token || !prefs) return;
    setSaveErr("");
    setPrefs({ ...prefs, [k]: { ...prefs[k], [ch]: v } });
    accountApi.updateNotificationPrefs(token, { [k]: { [ch]: v } }).then(setPrefs).catch(failed);
  };
  // The offers switches are the salon-side consent; the same switch also drives the per-type choice the senders read.
  const setOffer = (field: "allowMarketingEmails" | "allowSmsNotifications", v: boolean) => {
    if (!token || !cons || !prefs) return;
    setSaveErr("");
    setCons({ ...cons, [field]: v });
    const mirror: Parameters<typeof accountApi.updateNotificationPrefs>[1] = field === "allowMarketingEmails" ? { SALON_NEWS: { email: v } } : { BOOKING_REMINDER: { sms: v }, SALON_NEWS: { sms: v } };
    setPrefs({ ...prefs, ...(field === "allowMarketingEmails" ? { SALON_NEWS: { ...prefs.SALON_NEWS, email: v } } : { BOOKING_REMINDER: { ...prefs.BOOKING_REMINDER, sms: v }, SALON_NEWS: { ...prefs.SALON_NEWS, sms: v } }) });
    api.updateConsent(token, { [field]: v }).then(setCons).catch(failed);
    void accountApi.updateNotificationPrefs(token, mirror).catch(() => undefined);
  };
  const pickLang = (l: string) => {
    if (l === lang || !token) return;
    document.cookie = `NEXT_LOCALE=${l}; path=/; max-age=31536000`;
    void accountApi.updateProfile(token, { preferredLocale: l }).catch(() => undefined).finally(() => location.reload());
  };
  const pickTheme = (k: string) => { setTheme(k); store("booqi.theme", k || null); document.body.classList.toggle("dk", k ? k === "dark" : systemDark()); };

  const run = async (fn: () => Promise<void>) => { setBusy(true); setMsg(null); try { await fn(); } finally { setBusy(false); } };
  const changePw = () => run(async () => {
    try { await accountApi.changePassword(token!, cur, nw); setMsg({ ok: true, t: "Şifrə dəyişdirildi." }); setCur(""); setNw(""); }
    catch (x) { setMsg({ ok: false, t: errText(x, "Şifrə dəyişmədi. Cari şifrəni yoxlayın.") }); }
  });
  const erase = () => run(async () => {
    try { await accountApi.eraseMyData(token!); signOut(); router.push("/"); }
    catch (x) { setMsg({ ok: false, t: errText(x, "Məlumatlar silinmədi. Yenidən cəhd edin.") }); }
  });
  const del = () => run(async () => {
    try { await accountApi.deleteAccount(token!, pw); signOut(); router.push("/"); }
    catch (x) { setMsg({ ok: false, t: errText(x, "Hesab silinmədi. Şifrəni yoxlayın.") }); }
  });
  const doExport = async () => { setExp(null); try { await accountApi.exportMyData(token!); setExp({ ok: true, t: "Fayl yükləndi." }); } catch { setExp({ ok: false, t: "Məlumatlar yüklənmədi. Yenidən cəhd edin." }); } };

  const shown = sum.fullName || name || email;
  const close = () => { setSheet(null); setMsg(null); setPw(""); };
  const note = msg && <p role={msg.ok ? "status" : "alert"} className="mt-3 text-[13.5px] font-semibold" style={{ color: msg.ok ? "var(--ok,#1a8f5a)" : RED }}>{msg.t}</p>;
  const field = "mt-1 h-12 w-full rounded-2xl border border-line bg-fill px-4 text-[15px] outline-none focus:border-violet";
  const btn = "mt-4 inline-flex h-12 w-full items-center justify-center rounded-full text-[15px] font-bold disabled:opacity-45";

  return (
    <AccountShell active="/me/settings" title="Ayarlar">
      <Section title="Hesab">
        <Card>
          <Link href="/me/profile" className={`${rowCls} min-h-[72px]`}>
            <span className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-full bg-vsoft text-[19px] font-extrabold text-vtext">
              {sum.photoUrl ? <img src={`${sum.photoUrl}${sum.photoUrl.includes("?") ? "&" : "?"}w=160`} alt="" className="h-full w-full object-cover" /> : (shown || "?").trim().charAt(0).toUpperCase()}
            </span>
            <span className="min-w-0 flex-1"><b className="block truncate text-[15.5px]">{shown || "Şəxsi məlumatlar"}</b>{email && <span className="block truncate text-[13px] text-muted">{email}</span>}</span>
            <Chev />
          </Link>
          <button type="button" className={rowCls} onClick={() => { setCur(""); setNw(""); setMsg(null); setSheet("pw"); }}><RowBody icon="lock" label="Şifrəni dəyiş" right={<Chev />} /></button>
        </Card>
      </Section>

      <Section title="Bildirişlər" hint="Rezerv təsdiqi və ləğvi barədə vacib xəbərlər həmişə göndərilir.">
        {saveErr && <p role="alert" className="mb-2 px-1 text-[13.5px] font-semibold" style={{ color: RED }}>{saveErr}</p>}
        {loadErr && !prefs && <p role="alert" className="mb-2 px-1 text-[13.5px] font-semibold" style={{ color: RED }}>Bildiriş ayarları yüklənmədi. <button type="button" className="underline" onClick={load}>Yenidən cəhd et</button></p>}
        <Card>
          {TYPES.map(([k, label, sub]) => (
            <div key={k} className="flex flex-col gap-3 px-4 py-3.5 sm:flex-row sm:items-center">
              <span className="min-w-0 flex-1"><b className="block text-[15px]">{label}</b><span className="mt-0.5 block text-[13px] leading-[1.4] text-muted">{sub}</span></span>
              <span className="flex shrink-0 items-center gap-5">
                {([["email", "E-poçt"], ["sms", "SMS"]] as const).map(([ch, cl]) => (
                  <label key={ch} className="flex items-center gap-2 text-[13px] font-bold text-muted">{cl}<Switch on={!!prefs?.[k]?.[ch]} disabled={!prefs} label={`${label}: ${cl}`} onChange={(v) => setCh(k, ch, v)} /></label>
                ))}
              </span>
            </div>
          ))}
        </Card>
        <h2 className="mb-2 mt-5 px-1 text-[12.5px] font-extrabold uppercase tracking-[.06em] text-muted">Təkliflər</h2>
        <Card>
          <div className={rowCls}><RowBody icon="mail" label="E-poçtla təkliflər" sub="Salonların endirim və yeniliklərini e-poçtla alın" right={<Switch on={!!cons?.allowMarketingEmails} disabled={!cons || !prefs} label="E-poçtla təkliflər" onChange={(v) => setOffer("allowMarketingEmails", v)} />} /></div>
          <div className={rowCls}><RowBody icon="phone" label="SMS ilə xatırlatma və təkliflər" sub="Görüşdən əvvəl qısa mesaj və xüsusi təkliflər" right={<Switch on={!!cons?.allowSmsNotifications} disabled={!cons || !prefs} label="SMS ilə xatırlatma və təkliflər" onChange={(v) => setOffer("allowSmsNotifications", v)} />} /></div>
        </Card>
      </Section>

      <Section title="Görünüş və dil">
        <Card>
          <div className="px-4 py-3.5"><b className="mb-2 block text-[15px]">Dil</b><Segmented label="Dil" value={lang} options={LANGS} onChange={pickLang} /></div>
          <div data-flag="dark_mode" className="px-4 py-3.5"><b className="mb-2 block text-[15px]">Görünüş</b><Segmented label="Görünüş" value={theme} options={THEMES} onChange={pickTheme} /></div>
        </Card>
      </Section>

      <Section title="Məxfilik və hüquqi">
        <Card>
          <Link href="/legal/terms" className={rowCls}><RowBody icon="paper" label="İstifadə şərtləri" right={<Chev />} /></Link>
          <Link href="/legal/privacy" className={rowCls}><RowBody icon="eye" label="Məxfilik siyasəti" right={<Chev />} /></Link>
          <Link href="/legal/cookies" className={rowCls}><RowBody icon="info" label="Cookie siyasəti" right={<Chev />} /></Link>
          <button type="button" className={rowCls} onClick={() => void doExport()}><RowBody icon="receipt" label="Məlumatlarımı yüklə" sub="Salonların sizin haqqınızda saxladığı məlumatlar JSON faylı kimi" right={<Chev />} /></button>
          <button type="button" className={rowCls} onClick={() => { setMsg(null); setSheet("erase"); }}><RowBody icon="shield" label="Məlumatlarımı sil" sub="Bütün salonlardan şəxsi məlumatlarınız silinir" right={<Chev />} /></button>
        </Card>
        {exp && <p role={exp.ok ? "status" : "alert"} className="mt-2 px-1 text-[13px] font-semibold" style={{ color: exp.ok ? "var(--ok,#1a8f5a)" : RED }}>{exp.t}</p>}
      </Section>

      <Section title="Kömək">
        <Card>
          <Link href="/help" className={rowCls}><RowBody icon="help" label="Tez-tez verilən suallar" right={<Chev />} /></Link>
          <Link href="/me/support" className={rowCls}><RowBody icon="chat" label="Dəstəyə yaz" right={<Chev />} /></Link>
        </Card>
      </Section>

      <Section title="Hesabdan çıxış">
        <Card danger>
          <button type="button" className={rowCls} onClick={() => setSheet("out")}><RowBody icon="out" label="Çıxış" danger /></button>
          <button type="button" className={rowCls} onClick={() => { setPw(""); setMsg(null); setSheet("del"); }}><RowBody icon="trash" label="Hesabı sil" sub="Hesab və bütün məlumatlar birdəfəlik silinir" danger /></button>
        </Card>
      </Section>

      <Sheet open={sheet === "pw"} onClose={close} title="Şifrəni dəyiş">
        <form onSubmit={(e) => { e.preventDefault(); void changePw(); }}>
          <label className="block text-[13px] font-bold text-muted">Cari şifrə<input type="password" autoComplete="current-password" value={cur} onChange={(e) => setCur(e.target.value)} className={field} /></label>
          <label className="mt-3 block text-[13px] font-bold text-muted">Yeni şifrə (ən azı 8 simvol)<input type="password" autoComplete="new-password" value={nw} onChange={(e) => setNw(e.target.value)} className={field} /></label>
          {note}
          <button type="submit" disabled={busy || !cur || nw.length < 8} className={`${btn} bg-violet text-white`}>Yadda saxla</button>
        </form>
      </Sheet>
      <Sheet open={sheet === "erase"} onClose={close} title="Məlumatlarımı sil">
        <p className="text-[14.5px] leading-[1.5] text-muted">Hər salonun sizin haqqınızda saxladığı şəxsi məlumatlar və giriş hesabınız silinir. Bu geri qaytarılmır.</p>
        {note}
        <button type="button" disabled={busy} onClick={() => void erase()} className={`${btn} border-2 text-[#e83e63]`} style={{ borderColor: RED }}>Bəli, sil</button>
        <button type="button" onClick={close} className={`${btn} mt-2 bg-fill text-ink`}>Ləğv et</button>
      </Sheet>
      <Sheet open={sheet === "del"} onClose={close} title="Hesabı sil">
        <p className="text-[14.5px] leading-[1.5] text-muted">Hesabınız birdəfəlik bağlanır. Təsdiq üçün şifrənizi yazın.</p>
        <form onSubmit={(e) => { e.preventDefault(); void del(); }}>
          <label className="mt-3 block text-[13px] font-bold text-muted">Şifrə<input type="password" autoComplete="current-password" value={pw} onChange={(e) => setPw(e.target.value)} className={field} /></label>
          {note}
          <button type="submit" disabled={busy || !pw} className={`${btn} border-2 text-[#e83e63]`} style={{ borderColor: RED }}>Hesabı sil</button>
        </form>
        <button type="button" onClick={close} className={`${btn} mt-2 bg-fill text-ink`}>Ləğv et</button>
      </Sheet>
      <Sheet open={sheet === "out"} onClose={close} title="Çıxmaq istəyirsiniz?">
        <p className="text-[14.5px] leading-[1.5] text-muted">Bu cihazda hesabınızdan çıxacaqsınız. İstədiyiniz vaxt yenidən daxil ola bilərsiniz.</p>
        <button type="button" onClick={() => { signOut(); router.push("/"); }} className={`${btn} bg-ink text-canvas`}>Çıxış</button>
        <button type="button" onClick={close} className={`${btn} mt-2 bg-fill text-ink`}>Ləğv et</button>
      </Sheet>
    </AccountShell>
  );
}

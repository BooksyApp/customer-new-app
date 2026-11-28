"use client";

import Link from "next/link";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";

import { ApiError } from "@/lib/api";
import { messagingApi, MESSAGE_MAX, type MessagingConversation, type MessagingMessage, type MessagingThread } from "@/lib/api-messaging";
import { brandFallback } from "@/lib/brandFallback";
import { useSession } from "@/lib/session";
import { refreshAccountSummary } from "@/lib/useAccountSummary";
import { AccountHeader, AccountShell } from "./account/AccountShell";
import { Icon } from "./Icon";
import { Sk } from "./Skeletons";

const AZM = ["yanvar", "fevral", "mart", "aprel", "may", "iyun", "iyul", "avqust", "sentyabr", "oktyabr", "noyabr", "dekabr"];
const p2 = (n: number) => String(n).padStart(2, "0");
const hm = (iso: string) => { const d = new Date(iso); return Number.isNaN(d.getTime()) ? "" : `${p2(d.getHours())}:${p2(d.getMinutes())}`; };
const when = (iso: string | null) => { if (!iso) return ""; const d = new Date(iso); if (Number.isNaN(d.getTime())) return ""; return d.toDateString() === new Date().toDateString() ? hm(iso) : `${d.getDate()} ${AZM[d.getMonth()]}`; };
const dayLabel = (iso: string) => { const d = new Date(iso); if (Number.isNaN(d.getTime())) return ""; const t = new Date(); const y = new Date(); y.setDate(t.getDate() - 1); return d.toDateString() === t.toDateString() ? "Bu gün" : d.toDateString() === y.toDateString() ? "Dünən" : `${d.getDate()} ${AZM[d.getMonth()]}`; };
const errText = (x: unknown, d: string) => (x instanceof ApiError && x.message ? x.message : d);

const readC = () => { try { return new URLSearchParams(location.search).get("c") ?? ""; } catch { return ""; } };

function Composer({ disabled, sending, error, onSend }: { disabled?: boolean; sending: boolean; error: string; onSend: (body: string) => Promise<boolean> }) {
  const [text, setText] = useState("");
  const ta = useRef<HTMLTextAreaElement>(null);
  const grow = () => { const e = ta.current; if (!e) return; e.style.height = "auto"; e.style.height = `${Math.min(e.scrollHeight, 120)}px`; };
  useLayoutEffect(grow, [text]);
  const submit = async () => {
    const body = text.trim();
    if (!body || sending) return;
    if (await onSend(body)) { setText(""); ta.current?.focus(); }
  };
  if (disabled) return <div className="border-t border-line px-4 py-4 text-center text-[14px] text-muted">Bu salon ilə yazışma bağlıdır.</div>;
  return (
    <form onSubmit={(e) => { e.preventDefault(); void submit(); }} className="shrink-0 border-t border-line bg-surface px-3 pt-3 md:px-4" style={{ paddingBottom: "max(12px, env(safe-area-inset-bottom))" }}>
      {error && <p role="alert" className="mb-2 px-1 text-[13px] font-semibold" style={{ color: "#e83e63" }}>{error}</p>}
      <div className="flex items-end gap-2">
        <textarea ref={ta} value={text} rows={1} maxLength={MESSAGE_MAX} aria-label="Mesaj" placeholder="Mesaj yazın…" autoComplete="off" disabled={sending}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); void submit(); } }}
          className="max-h-[120px] min-h-[44px] flex-1 resize-none rounded-[22px] border border-line bg-fill px-4 py-[11px] text-[15px] leading-[22px] text-ink outline-none placeholder:text-muted focus:border-violet disabled:opacity-60" />
        <button type="submit" disabled={sending || !text.trim()} aria-label="Göndər" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-violet text-white shadow-cta transition disabled:opacity-45">
          {sending ? <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" /> : <Icon n="send" s={19} />}
        </button>
      </div>
      {text.length > MESSAGE_MAX - 150 && <p className="mt-1 px-2 text-right text-[11.5px] text-muted">{text.length} / {MESSAGE_MAX}</p>}
    </form>
  );
}

function Bubble({ m }: { m: MessagingMessage }) {
  const me = !m.fromSalon;
  return (
    <div className={`flex max-w-[82%] flex-col md:max-w-[70%] ${me ? "ml-auto items-end" : "items-start"}`}>
      <div className={`whitespace-pre-wrap break-words rounded-[18px] px-3.5 py-2.5 text-[14.5px] font-medium leading-[1.45] ${me ? "rounded-br-md bg-violet text-white" : "rounded-bl-md bg-fill text-ink"} ${m.status === "sending" ? "opacity-60" : ""}`}>{m.body}</div>
      <span className="mx-1.5 mt-1 text-[11.5px] text-muted">{m.status === "sending" ? "göndərilir…" : hm(m.sentAt)}</span>
    </div>
  );
}

function ThreadPane({ token, id, name, onBack, onRead }: { token: string; id: string; name: string; onBack: () => void; onRead: () => void }) {
  const [thread, setThread] = useState<MessagingThread | null>(null);
  const [failed, setFailed] = useState(false);
  const [pending, setPending] = useState<MessagingMessage[]>([]);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [report, setReport] = useState("");
  const box = useRef<HTMLDivElement>(null);
  const stick = useRef(true);
  const lastN = useRef(0);

  useEffect(() => {
    let live = true; setThread(null); setFailed(false); setPending([]); setError(""); setReport(""); stick.current = true; lastN.current = 0;
    const load = (first: boolean) => messagingApi.get(token, id).then((t) => { if (!live) return; setThread(t); if (first) { void messagingApi.markRead(token, id).then(() => { onRead(); refreshAccountSummary(token); }, () => undefined); } }).catch(() => { if (live && first) setFailed(true); });
    void load(true);
    const t = window.setInterval(() => { if (document.visibilityState === "visible") void load(false); }, 15000);
    return () => { live = false; window.clearInterval(t); };
  }, [token, id, onRead]);

  const msgs = [...(thread?.messages ?? []), ...pending];
  useLayoutEffect(() => {
    const el = box.current; if (!el) return;
    if (stick.current || msgs.length !== lastN.current) { if (stick.current) el.scrollTop = el.scrollHeight; }
    lastN.current = msgs.length;
  }, [msgs.length]);
  const onScroll = () => { const el = box.current; if (el) stick.current = el.scrollHeight - el.scrollTop - el.clientHeight < 80; };

  const send = async (body: string) => {
    setError(""); setSending(true); stick.current = true;
    const tmp: MessagingMessage = { messageId: `tmp-${Date.now()}`, fromSalon: false, body, sentAt: new Date().toISOString(), status: "sending" };
    setPending([tmp]);
    try {
      const m = await messagingApi.send(token, id, body);
      setThread((t) => (t ? { ...t, messages: [...t.messages, m] } : t)); setPending([]);
      return true;
    } catch (x) { setPending([]); setError(errText(x, "Göndərilmədi. Yenidən cəhd edin.")); return false; }
    finally { setSending(false); }
  };
  const doReport = async () => {
    const why = window.prompt("Şikayətin səbəbi?"); if (!why?.trim()) return;
    try { await messagingApi.report(token, id, why.trim()); setReport("Şikayət göndərildi."); } catch (x) { setReport(errText(x, "Şikayət göndərilmədi.")); }
  };

  const title = thread?.salonName || name;
  let lastDay = "";
  return (
    <section className="flex min-h-0 min-w-0 flex-1 flex-col" aria-label={`${title} ilə yazışma`}>
      <header className="flex shrink-0 items-center gap-3 border-b border-line bg-surface px-3 py-3 md:px-5">
        <button type="button" onClick={onBack} aria-label="Geri" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-fill text-ink md:hidden"><Icon n="back" s={18} /></button>
        <img src={brandFallback(title, true)} alt="" className="h-10 w-10 shrink-0 rounded-full object-cover" />
        <b className="min-w-0 flex-1 truncate text-[16px]">{title}</b>
        <button type="button" onClick={() => void doReport()} className="shrink-0 text-[13px] font-bold text-muted hover:text-ink">Şikayət et</button>
      </header>
      {report && <p role="status" className="shrink-0 bg-fill px-4 py-2 text-[13px] font-semibold text-muted">{report}</p>}
      <div ref={box} onScroll={onScroll} className="flex min-h-0 flex-1 flex-col gap-2.5 overflow-y-auto overscroll-contain px-3 py-4 md:px-5">
        {failed ? <p className="m-auto text-center text-[14px] text-muted">Yazışma yüklənmədi. Səhifəni yeniləyin.</p>
          : !thread ? <p className="m-auto text-[14px] text-muted">Yüklənir…</p>
          : msgs.length === 0 ? <p className="m-auto max-w-[260px] text-center text-[14px] text-muted">Salona ilk mesajı yazın.</p>
          : msgs.map((m) => { const d = dayLabel(m.sentAt); const head = d && d !== lastDay ? (lastDay = d) : ""; return (
            <div key={m.messageId} className="contents">
              {head && <span className="mx-auto my-1 rounded-full bg-fill px-3 py-1 text-[11.5px] font-bold text-muted">{head}</span>}
              <Bubble m={m} />
            </div>); })}
      </div>
      <Composer disabled={thread ? !thread.canSend : false} sending={sending} error={error} onSend={send} />
    </section>
  );
}

/** /me/messages: conversation list + thread with a pinned composer. Phone: two screens (list, thread) with a back arrow. */
export function MessagesView() {
  const { token } = useSession();
  const [convs, setConvs] = useState<MessagingConversation[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [sel, setSel] = useState("");
  const [wide, setWide] = useState(false);
  const pushed = useRef(false);

  useEffect(() => { setSel(readC()); const h = () => setSel(readC()); window.addEventListener("popstate", h); return () => window.removeEventListener("popstate", h); }, []);
  useEffect(() => { const mq = window.matchMedia("(min-width:768px)"); const h = () => setWide(mq.matches); h(); mq.addEventListener("change", h); return () => mq.removeEventListener("change", h); }, []);
  const loadList = useCallback(() => { if (!token) return; messagingApi.list(token).then((l) => { setConvs(l); setFailed(false); }).catch(() => { setFailed(true); setConvs((c) => c ?? []); }); }, [token]);
  useEffect(() => { loadList(); const t = window.setInterval(() => { if (document.visibilityState === "visible") loadList(); }, 30000); return () => window.clearInterval(t); }, [loadList]);

  const current = sel || (wide ? convs?.[0]?.conversationId ?? "" : "");
  const open = (id: string) => { try { history.pushState(null, "", `/me/messages?c=${encodeURIComponent(id)}`); pushed.current = true; } catch { /* ignore */ } setSel(id); };
  const back = () => { if (pushed.current) { pushed.current = false; history.back(); } else { try { history.replaceState(null, "", "/me/messages"); } catch { /* ignore */ } setSel(""); } };
  const onRead = useCallback(() => setConvs((l) => (l ? l.map((c) => (c.conversationId === sel || (!sel && c.conversationId === l[0]?.conversationId) ? { ...c, unread: 0 } : c)) : l)), [sel]);
  const threadOpen = !!current && !(!wide && !sel);

  useEffect(() => { document.body.classList.toggle("chat-open", !!sel && !wide); return () => document.body.classList.remove("chat-open"); }, [sel, wide]);

  const name = convs?.find((c) => c.conversationId === current)?.salonName ?? "";
  return (
    <AccountShell active="/me/messages" bare>
      <AccountHeader title="Mesajlar" sub="Rezerv etdiyiniz salonlarla yazışma." className={sel ? "hidden md:block" : ""} />
      <div className={sel ? "fixed inset-0 z-[60] flex flex-col bg-canvas md:static md:z-auto md:block md:bg-transparent" : ""}>
        <div className={`card flex h-[calc(100dvh-260px)] min-h-[440px] max-h-[720px] overflow-hidden !rounded-[20px] max-md:h-auto max-md:max-h-none max-md:min-h-0 max-md:min-h-0 max-md:!rounded-none max-md:!shadow-none max-md:bg-transparent ${sel ? "max-md:h-auto max-md:flex-1" : ""}`}>
          <aside className={`${sel ? "hidden md:flex" : "flex"} w-full shrink-0 flex-col overflow-y-auto border-line md:w-[320px] md:border-r`} aria-label="Söhbətlər">
            <div className="flex flex-col gap-0.5 p-2.5">
              {convs === null && [0, 1, 2, 3].map((i) => <div key={i} className="flex h-[72px] items-center gap-3 px-3"><Sk className="h-11 w-11 !rounded-full" /><div className="flex-1 space-y-2"><Sk className="h-3.5 w-1/2" /><Sk className="h-3 w-4/5" /></div></div>)}
              {failed && <p role="alert" className="px-3 py-4 text-[14px] text-muted">Söhbətlər yüklənmədi.</p>}
              {convs?.length === 0 && !failed && (
                <div className="px-4 py-10 text-center">
                  <b className="text-[16px]">Hələ yazışmanız yoxdur</b>
                  <p className="sub mt-1.5">Salon səhifəsində «Salona yaz» düyməsi ilə söhbət başladın.</p>
                  <Link href="/search" className="mt-4 inline-flex h-11 items-center rounded-full bg-violet px-6 text-[14.5px] font-bold text-white">Salon tap</Link>
                </div>)}
              {convs?.map((c) => {
                const on = c.conversationId === current && wide;
                return (
                  <button key={c.conversationId} type="button" onClick={() => open(c.conversationId)} aria-current={on ? "true" : undefined} className={`flex w-full items-center gap-3 rounded-[14px] p-3 text-left transition ${on ? "bg-vsoft" : "hover:bg-fill"}`}>
                    <img src={brandFallback(c.salonName, true)} alt="" className="h-[46px] w-[46px] shrink-0 rounded-full object-cover" />
                    <span className="min-w-0 flex-1">
                      <span className="flex items-baseline justify-between gap-2"><b className="truncate text-[15px]">{c.salonName}</b><span className="shrink-0 text-[12px] text-muted">{when(c.lastMessageAt)}</span></span>
                      <span className="flex items-center justify-between gap-2"><span className={`truncate text-[13px] ${c.unread ? "font-bold text-ink" : "text-muted"}`}>{c.unread ? `${c.unread} yeni mesaj` : "Söhbətə bax"}</span>{c.unread > 0 && <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-violet px-1.5 text-[11px] font-extrabold text-white">{c.unread}</span>}</span>
                    </span>
                  </button>);
              })}
            </div>
          </aside>
          {threadOpen && token && current ? <ThreadPane key={current} token={token} id={current} name={name} onBack={back} onRead={onRead} /> : (
            <div className="hidden min-w-0 flex-1 items-center justify-center p-8 text-center text-[14px] text-muted md:flex">{convs && convs.length ? "Söhbət seçin." : ""}</div>
          )}
        </div>
      </div>
    </AccountShell>
  );
}

"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { useCallback, useEffect, useState } from "react";

import { supportApi, type TicketThread } from "@/lib/api-support";
import { useSession } from "@/lib/session";

/** Thread of one support ticket (old site: /support/ticket/[ref]); the API decides what the viewer may read. */
export function SupportTicketView({ ref_ }: { ref_: string }) {
  const t = useTranslations("support");
  const sig = useSearchParams().get("t");
  const { token, ready } = useSession();
  const [thread, setThread] = useState<TicketThread | null>(null);
  const [missing, setMissing] = useState(false);
  const [body, setBody] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    const call = sig ? supportApi.guestGet(ref_, sig) : token ? supportApi.get(token, ref_) : null;
    if (!call) return;
    call.then(setThread).catch(() => setMissing(true));
  }, [ref_, sig, token]);

  useEffect(() => {
    if (ready) load();
  }, [ready, load]);

  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    const text = body.trim();
    if (!text || busy) return;
    setBusy(true);
    try {
      const next = sig ? await supportApi.guestReply(ref_, sig, text) : await supportApi.reply(token!, ref_, text);
      setThread(next);
      setBody("");
    } catch {
      setMissing(true);
    } finally {
      setBusy(false);
    }
  };

  if (!ready) return null;

  if (!sig && !token) {
    return (
      <div className="wrap max-w-2xl py-10">
        <p className="text-muted">{t("signInToView")}</p>
        <Link href={`/signin?next=/support/ticket/${encodeURIComponent(ref_)}`} className="mt-4 inline-block font-bold text-violet">{t("signIn")}</Link>
      </div>
    );
  }

  if (missing) {
    return (
      <div className="wrap max-w-2xl py-10">
        <p className="text-muted">{t("notFound")}</p>
        <Link href="/help" className="mt-4 inline-block font-bold text-violet">{t("back")}</Link>
      </div>
    );
  }

  if (!thread) return <div className="wrap max-w-2xl py-10 text-muted">{t("loading")}</div>;

  const closed = thread.ticket.status === "CLOSED" || thread.ticket.status === "RESOLVED";
  return (
    <div className="wrap max-w-2xl py-8 md:py-12">
      <h1 className="text-[24px] font-extrabold text-ink">{thread.ticket.subject}</h1>
      <p className="mt-1 text-[13px] text-muted">{thread.ticket.ref} · {t("status")}: {thread.ticket.status}</p>
      <ul className="mt-6 space-y-3">
        {thread.messages.map((m) => (
          <li key={m.id} className={`rounded-2xl p-4 text-[15px] leading-relaxed ${m.authorType === "USER" ? "ml-10 bg-violet text-white" : "mr-10 bg-fill text-ink"}`}>
            <p className="mb-1 text-[12px] font-semibold opacity-70">{m.authorType === "USER" ? t("you") : m.authorName || t("team")}</p>
            <p className="whitespace-pre-line">{m.body}</p>
          </li>
        ))}
      </ul>
      {closed ? (
        <p className="mt-6 text-[14px] text-muted">{t("closedNote")}</p>
      ) : (
        <form onSubmit={send} className="mt-6 space-y-3">
          <textarea value={body} onChange={(e) => setBody(e.target.value)} rows={4} maxLength={5000} required
            placeholder={t("typeReply")} className="w-full rounded-2xl border border-lineStrong bg-surface p-4 text-[15px] text-ink outline-none focus:border-violet" />
          <button disabled={busy || !body.trim()}
            className="h-12 rounded-full bg-violet px-6 text-[15px] font-bold text-white shadow-cta hover:brightness-110 disabled:opacity-50">
            {t("send")}
          </button>
        </form>
      )}
    </div>
  );
}

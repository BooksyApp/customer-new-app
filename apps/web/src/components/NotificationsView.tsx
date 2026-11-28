"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

import { notificationsApi, type InboxItem } from "@/lib/api-notifications";
import { useSession } from "@/lib/session";
import { SignInGate } from "./SignInGate";
import { Sk } from "./Skeletons";

/** Relative time from an ISO instant, in the browser's local zone: indi, N dəq/saat əvvəl, dünən, else a date. */
function ago(iso: string | null): string {
  const d = iso ? new Date(iso) : null;
  if (!d || isNaN(d.getTime())) return "";
  const now = new Date(); const min = Math.floor((now.getTime() - d.getTime()) / 60000);
  if (min < 1) return "indi";
  if (min < 60) return `${min} dəq əvvəl`;
  const day = (x: Date) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const days = Math.round((day(now) - day(d)) / 86400000);
  if (days === 0) return `${Math.floor(min / 60)} saat əvvəl`;
  if (days === 1) return "dünən";
  const p = (n: number) => String(n).padStart(2, "0");
  return `${p(d.getDate())}.${p(d.getMonth() + 1)}.${d.getFullYear()}`;
}
const target = (n: InboxItem): string | null =>
  n.route && n.route.startsWith("/") ? n.route : n.bookingId ? `/bookings/${n.bookingId}` : n.conversationId ? `/me/messages?c=${encodeURIComponent(n.conversationId)}` : null;

export function NotificationsView() {
  const router = useRouter();
  const { token, ready } = useSession();
  const [items, setItems] = useState<InboxItem[] | null>(null);
  useEffect(() => { if (token) notificationsApi.inbox(token).then(setItems).catch(() => setItems([])); }, [token]);
  if (!ready) return null;
  if (!token) return <SignInGate title="Bildirişlər" body="Bildirişlərinizi görmək üçün daxil olun." />;
  const unread = (items ?? []).filter((n) => !n.read).length;
  const open = (n: InboxItem) => {
    if (!n.read) { void notificationsApi.read(token, n.id); setItems((l) => (l ?? []).map((x) => (x.id === n.id ? { ...x, read: true } : x))); }
    const to = target(n); if (to) router.push(to);
  };
  const readAll = () => { void notificationsApi.readAll(token); setItems((l) => (l ?? []).map((x) => ({ ...x, read: true }))); };
  return (
    <div>
      <div className="flex items-center justify-between gap-3">
        <h1 className="h1 !text-[26px] md:!text-[34px]">Bildirişlər</h1>
        {unread > 0 && <button type="button" onClick={readAll} className="text-[13px] font-bold text-vtext">Hamısını oxundu et</button>}
      </div>
      {items && items.length === 0 && <p className="sub mt-10 text-center">Hələ bildiriş yoxdur. Rezervlərinizin və salonların mesajları burada görünəcək.</p>}
      {items === null && <div className="mt-5 flex flex-col gap-2">{[0, 1, 2, 3].map((i) => <div key={i} className="flex gap-3 rounded-2xl border border-line bg-surface p-4"><Sk className="mt-1.5 h-2 w-2 !rounded-full" /><div className="flex-1 space-y-2"><Sk className="h-4 w-2/5" /><Sk className="h-3.5 w-4/5" /></div></div>)}</div>}
      <ul className="mt-5 flex flex-col gap-2">
        {items?.map((n) => (
          <li key={n.id}>
            <button type="button" data-unread={n.read ? undefined : "1"} onClick={() => open(n)} className="flex w-full gap-3 rounded-2xl border border-line bg-surface p-4 text-left">
              <span className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${n.read ? "bg-transparent" : "bg-violet"}`} />
              <span className="min-w-0 flex-1">
                <span className="flex items-baseline justify-between gap-3">
                  <span className={`truncate text-[15px] text-ink ${n.read ? "font-semibold" : "font-extrabold"}`}>{n.title}</span>
                  <span className="shrink-0 text-[12px] text-muted">{ago(n.at)}</span>
                </span>
                {n.body && <span className={`mt-0.5 line-clamp-2 text-[14px] text-muted ${n.read ? "" : "font-semibold"}`}>{n.body}</span>}
              </span>
            </button>
          </li>
        ))}
      </ul>
      <div className="mt-6 text-center"><Link href="/me/settings" className="text-[14px] font-bold text-vtext">Bildiriş ayarları</Link></div>
    </div>
  );
}

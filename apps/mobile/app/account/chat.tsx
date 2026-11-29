import React, { useCallback, useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Text } from '@/components/Text';
import { Ring } from '@/components/ui';
import { BackCircle } from '@/components/booking-ui';
import { Bubbles, Composer, Kav } from '@/components/chat';
import { Empty, SignedOut, useSession } from '@/components/acct';
import { useTheme } from '@/theme/ThemeContext';
import { useI18n } from '@/i18n';
import { font } from '@/theme/tokens';
import * as A from '@/lib/api-account';
import { Pressable } from '@/components/Pressable';
import { Icon } from '@/components/Icon';
import { moderate, onBlocks } from '@/lib/moderation';
import { useLive } from '@/lib/live';

const hm = (iso: string) => { const d = new Date(iso); return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; };

/** F40 Salonla çat: thread by conversation id or by salon id (creates it on first use), optimistic send, read receipt, 12 s refresh. */
export default function Chat() {
  const { t } = useTheme(); const { t: tr } = useI18n(); const s = useSession(); const ins = useSafeAreaInsets();
  const { id: idP, c, salon } = useLocalSearchParams<{ id?: string; c?: string; salon?: string }>();
  const id = c || idP;
  const [th, setTh] = useState<A.Thread | null>(null); const [err, setErr] = useState(false); const [text, setText] = useState('');
  const [pending, setPending] = useState<A.Message[]>([]); const cid = useRef<string | null>(id ?? null);
  const tk = s?.token;
  const load = useCallback(async () => {
    if (!tk || (!cid.current && !salon)) return;
    try {
      const r = cid.current ? await A.msg.get(tk, cid.current) : await A.msg.open(tk, salon!);
      cid.current = r.conversationId; setTh(r); setErr(false); A.msg.read(tk, r.conversationId).catch(() => {});
    } catch { if (!th) setErr(true); }
  }, [tk]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { load(); const i = setInterval(load, 12000); return () => clearInterval(i); }, [load]);
  // Block / unblock from this screen's menu: reload so canSend and the notice follow at once.
  useEffect(() => onBlocks(() => { load(); }), [load]);
  // A salon message push or the app returning to the foreground: show it now instead of waiting for the next 12 s tick.
  useLive(['chat'], load);
  if (!s) return <SignedOut title={tr('acMessages')} next={id ? `/account/chat?c=${encodeURIComponent(id)}` : salon ? `/account/chat?salon=${encodeURIComponent(salon)}` : undefined} />;
  if (!id && !salon) return <Empty icon="chat" title={tr('acMsgEmpty')} text={tr('acMsgEmptyS')} cta={tr('acBrowse')} onCta={() => router.replace('/(tabs)/search' as any)} />;
  const send = async (body: string, tmp?: string) => {
    if (!cid.current) return;
    const key = tmp ?? `tmp-${Date.now()}`;
    setPending((p) => [...p.filter((m) => m.messageId !== key), { messageId: key, fromSalon: false, body, sentAt: new Date().toISOString(), status: 'sending' }]);
    try { const m = await A.msg.send(s.token, cid.current, body); setTh((x) => x && { ...x, messages: [...x.messages, m] }); setPending((p) => p.filter((q) => q.messageId !== key)); }
    catch { setPending((p) => p.map((q) => (q.messageId === key ? { ...q, status: 'failed' } : q))); }
  };
  const go = () => { const b = text.trim(); if (!b) return; setText(''); send(b.slice(0, A.MESSAGE_MAX)); };
  const items = [...(th?.messages ?? []), ...pending].map((m) => ({ id: m.messageId, out: !m.fromSalon, body: m.body, time: hm(m.sentAtInstant ?? m.sentAt), status: m.status, onRetry: () => send(m.body, m.messageId) }));
  const name = th?.salonName ?? '';
  return (
    <View style={{ flex: 1, backgroundColor: t.canvas, paddingTop: ins.top }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 16, height: 56 }}>
        <BackCircle />
        <Ring size={34} name={name} />
        <Text style={{ flex: 1, fontFamily: font.x, fontSize: 15, color: t.ink }} numberOfLines={1}>{name}</Text>
        {th ? (
          <Pressable onPress={() => moderate({ type: 'CONVERSATION', id: th.conversationId, salonId: th.salonId ?? null, salonName: th.salonName, blocked: th.blockedByMe === true })}
            accessibilityRole="button" accessibilityLabel={tr('mdReport')} style={{ width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' }}>
            <Icon name="dots" size={22} color={t.ink} />
          </Pressable>
        ) : null}
      </View>
      {err ? <Empty icon="chat" title={tr('acLoadFail')} cta={tr('acRetry')} onCta={load} /> : (
        <Kav>
          {items.length === 0 && th ? <View style={{ flex: 1, justifyContent: 'center' }}><Text style={{ textAlign: 'center', fontFamily: font.s, fontSize: 14, color: t.muted }}>{th.blockedByMe ? tr('mdChatBlocked') : tr('acNoMessagesYet')}</Text></View> : <Bubbles items={items} sys={th && !th.canSend ? tr(th.blockedByMe ? 'mdChatBlocked' : 'acMsgBlocked') : undefined} />}
          <Composer value={text} onChange={setText} onSend={go} placeholder={tr('acMsgPh')} disabled={!!th && !th.canSend} max={A.MESSAGE_MAX} />
        </Kav>)}
    </View>
  );
}

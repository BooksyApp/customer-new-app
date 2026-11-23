import React, { useEffect, useState } from 'react';
import { View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Text } from '@/components/Text';
import { BackCircle } from '@/components/booking-ui';
import { Bubbles, Composer, Kav } from '@/components/chat';
import { Empty, SignedOut, Tag, useSession } from '@/components/acct';
import { statusKind } from './support';
import { useTheme } from '@/theme/ThemeContext';
import { useI18n } from '@/i18n';
import { font } from '@/theme/tokens';
import * as A from '@/lib/api-account';

/** F38 Dəstək yazışması: ticket number and status on top, chat below, reply composer. */
export default function Ticket() {
  const { t } = useTheme(); const { t: tr } = useI18n(); const s = useSession(); const ins = useSafeAreaInsets(); const { ref } = useLocalSearchParams<{ ref: string }>();
  const [th, setTh] = useState<{ ticket: A.Ticket; messages: A.TicketMsg[] } | null>(null); const [err, setErr] = useState(false); const [text, setText] = useState(''); const [busy, setBusy] = useState(false);
  useEffect(() => { if (s?.token && ref) A.support.get(s.token, ref).then(setTh).catch(() => setErr(true)); }, [s?.token, ref]);
  if (!s) return <SignedOut title={tr('acSupport')} />;
  const send = async () => { const b = text.trim(); if (!b || busy) return; setBusy(true); try { setTh(await A.support.reply(s.token, ref!, b)); setText(''); } catch {} setBusy(false); };
  const closed = th?.ticket.status === 'CLOSED';
  const items = (th?.messages ?? []).map((m) => ({ id: String(m.id), out: m.authorType === 'USER', body: m.body, time: m.createdAt.slice(11, 16), who: m.authorType === 'USER' ? undefined : m.authorName ?? 'booqi' }));
  return (
    <View style={{ flex: 1, backgroundColor: t.canvas, paddingTop: ins.top }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 16, height: 56 }}>
        <BackCircle />
        <View style={{ flex: 1 }}><Text style={{ fontFamily: font.x, fontSize: 15, color: t.ink }} numberOfLines={1}>{th ? `${th.ticket.subject} · #${th.ticket.ref}` : `#${ref}`}</Text></View>
        {th ? <Tag kind={statusKind(th.ticket.status)} label={tr(`acSt${th.ticket.status}`)} /> : null}
      </View>
      {err ? <Empty icon="chat" title={tr('acLoadFail')} /> : <Kav><Bubbles items={items} /><Composer value={text} onChange={setText} onSend={send} placeholder={tr('acMsgPh')} disabled={closed || busy} max={2000} /></Kav>}
    </View>
  );
}

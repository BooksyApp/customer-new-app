import React, { useEffect, useMemo, useState } from 'react';
import { TextInput, View } from 'react-native';
import { router } from 'expo-router';
import { Pressable } from '@/components/Pressable';
import { Text } from '@/components/Text';
import { Icon } from '@/components/Icon';
import { Button, MeshBg, Skeleton } from '@/components/ui';
import { Card, Chip, Field, HSec, Page, Tag, useSession } from '@/components/acct';
import { useTheme } from '@/theme/ThemeContext';
import { useI18n } from '@/i18n';
import { font } from '@/theme/tokens';
import * as A from '@/lib/api-account';

const TOPICS: [A.TicketCategory, string, string, string][] = [['BOOKING', 'cal', '#ece6ff', '#5b3fd6'], ['PAYMENT', 'store', '#ffe4ea', '#c4294f'], ['ACCOUNT', 'user', '#fbecd6', '#8a5a00'], ['BUG', 'info', '#e2f1e9', '#12704b']];
export const statusKind = (st: A.TicketStatus) => (st === 'WAITING_ON_USER' ? 'v' : st === 'RESOLVED' || st === 'CLOSED' ? 'ok' : 's') as 'v' | 'ok' | 's';

/** F37 Dəstək: search, topic cards, FAQ accordion, "Bizə yaz" form, my tickets with status. */
export default function Support() {
  const { t } = useTheme(); const { t: tr, lang } = useI18n(); const s = useSession(); const tk = s?.token;
  const [q, setQ] = useState(''); const [faq, setFaq] = useState<{ title: string; body: string }[] | null>(null); const [open, setOpen] = useState<number | null>(null);
  const [tickets, setTickets] = useState<A.Ticket[] | null | 'err'>(null);
  const [cat, setCat] = useState<A.TicketCategory>('BOOKING'); const [subj, setSubj] = useState(''); const [body, setBody] = useState(''); const [busy, setBusy] = useState(false); const [note, setNote] = useState<{ ok: boolean; t: string } | null>(null);
  useEffect(() => { A.support.faq(lang).then(setFaq); }, [lang]);
  const loadT = () => { if (tk) A.support.list(tk).then(setTickets).catch(() => setTickets('err')); };
  useEffect(loadT, [tk]); // eslint-disable-line react-hooks/exhaustive-deps
  const rows = useMemo(() => (faq ?? []).filter((f) => !q.trim() || (f.title + f.body).toLowerCase().includes(q.trim().toLowerCase())), [faq, q]);
  const send = async () => {
    if (!tk) return; setBusy(true); setNote(null);
    try { const tkt = await A.support.create(tk, { category: cat, subject: subj.trim(), message: body.trim(), locale: lang }); setSubj(''); setBody(''); setNote({ ok: true, t: tr('acTSent') }); loadT(); router.push(`/account/ticket?ref=${encodeURIComponent(tkt.ref)}` as any); } catch { setNote({ ok: false, t: tr('error') }); }
    setBusy(false);
  };
  return (
    <Page title={tr('acSupport')} mesh>
      <Text style={{ fontFamily: font.x, fontSize: 34, letterSpacing: -1, color: t.ink, paddingTop: 2, paddingBottom: 12 }}>{tr('acSupHow')}</Text>
      <View style={{ height: 52, borderRadius: 26, backgroundColor: t.surface, borderWidth: 1, borderColor: t.line, flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 16 }}>
        <Icon name="search" size={20} color={t.muted} />
        <TextInput value={q} onChangeText={setQ} placeholder={tr('acSupSearch')} placeholderTextColor={t.muted} accessibilityLabel={tr('acSupSearch')} style={{ flex: 1, height: 50, fontFamily: font.s, fontSize: 15, color: t.ink, outlineStyle: 'none' } as any} />
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 14 }}>
        {TOPICS.map(([k, ic, bg, fg]) => (
          <Pressable key={k} onPress={() => { setCat(k); }} accessibilityRole="button" accessibilityLabel={tr(`acCat${k}`)} style={{ width: '48.7%', minHeight: 96, borderRadius: 18, padding: 12, justifyContent: 'space-between', backgroundColor: t.dark ? t.surface : bg, borderWidth: cat === k ? 2 : 0, borderColor: t.violet }}>
            <Icon name={ic} size={24} color={t.dark ? t.vtext : fg} />
            <View><Text style={{ fontFamily: font.b, fontSize: 14.5, color: t.dark ? t.ink : '#1d1730' }}>{tr(`acCat${k}`)}</Text><Text style={{ fontFamily: font.s, fontSize: 12, lineHeight: 15.6, color: t.dark ? t.muted : '#6b6158' }}>{tr(`acCat${k}s`)}</Text></View>
          </Pressable>))}
      </View>

      <HSec title={tr('acFaq')} style={{ marginTop: 20 }} />
      {faq === null ? <Skeleton w="100%" h={50} r={14} /> : rows.length === 0 ? <Text style={{ fontFamily: font.s, fontSize: 13.5, color: t.muted }}>{tr('acFaqEmpty')}</Text>
        : <View style={{ backgroundColor: t.surface, borderRadius: 16, paddingHorizontal: 14, borderWidth: 0.5, borderColor: t.line }}>{rows.slice(0, 12).map((f, i) => (
          <View key={i} style={{ borderBottomWidth: i === Math.min(rows.length, 12) - 1 ? 0 : 1, borderBottomColor: t.line }}>
            <Pressable onPress={() => setOpen(open === i ? null : i)} accessibilityRole="button" accessibilityState={{ expanded: open === i }} noScale style={{ flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 52 }}>
              <Text style={{ flex: 1, fontFamily: font.b, fontSize: 14.5, color: t.ink }}>{f.title}</Text>
              <View style={{ transform: [{ rotate: open === i ? '90deg' : '0deg' }] }}><Icon name="chev" size={16} color={t.ink3} /></View>
            </Pressable>
            {open === i ? <Text style={{ fontFamily: font.m, fontSize: 14, lineHeight: 21, color: t.muted, paddingBottom: 14 }}>{f.body}</Text> : null}
          </View>))}</View>}

      <HSec title={tr('acWriteUs')} style={{ marginTop: 22, marginBottom: 4 }} />
      {tk ? (
        <>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 6 }}>{(['BOOKING', 'PAYMENT', 'ACCOUNT', 'BUG', 'FEEDBACK', 'OTHER'] as A.TicketCategory[]).map((k) => <Chip key={k} label={tr(`acCat${k}`)} on={cat === k} onPress={() => setCat(k)} />)}</View>
          <Field label={tr('acSubject')} value={subj} onChangeText={setSubj} maxLength={120} />
          <Field label={tr('acMessage')} value={body} onChangeText={setBody} multiline maxLength={2000} style={{ minHeight: 96, textAlignVertical: 'top' }} />
          {note ? <Text style={{ fontFamily: font.s, fontSize: 12, color: note.ok ? t.ok : '#b42318', marginTop: 6 }}>{note.t}</Text> : null}
          <Button label={tr('sendLbl')} onPress={send} disabled={busy || subj.trim().length < 3 || body.trim().length < 5} style={{ marginTop: 12, width: '100%' }} />
          <HSec title={tr('acTickets')} style={{ marginTop: 22 }} />
          {tickets === null ? <Skeleton w="100%" h={64} r={16} /> : tickets === 'err' ? <Text style={{ fontFamily: font.s, fontSize: 13.5, color: t.muted }}>{tr('acLoadFail')}</Text>
            : tickets.length === 0 ? <Text style={{ fontFamily: font.s, fontSize: 13.5, color: t.muted }}>{tr('acNoTickets')}</Text>
            : tickets.map((k) => (
              <Pressable key={k.ref} onPress={() => router.push(`/account/ticket?ref=${encodeURIComponent(k.ref)}` as any)} accessibilityRole="button" accessibilityLabel={k.subject} noScale>
                <Card style={{ flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 8 }}>
                  <View style={{ width: 42, height: 42, borderRadius: 14, backgroundColor: t.vsoft, alignItems: 'center', justifyContent: 'center' }}><Icon name={statusKind(k.status) === 'ok' ? 'check' : 'chat'} size={18} color={t.vtext} /></View>
                  <View style={{ flex: 1 }}><Text style={{ fontFamily: font.b, fontSize: 14, color: t.ink }} numberOfLines={1}>{k.subject} · #{k.ref}</Text><Text style={{ fontFamily: font.s, fontSize: 12.5, color: t.muted }}>{k.lastMessageAt.slice(0, 10)}</Text></View>
                  <Tag kind={statusKind(k.status)} label={tr(`acSt${k.status}`)} />
                </Card>
              </Pressable>))}
        </>
      ) : <Card><Text style={{ fontFamily: font.s, fontSize: 13.5, color: t.muted, marginBottom: 10 }}>{tr('acNeedSignIn')}</Text><Button label={tr('signIn')} size="md" onPress={() => router.push('/auth' as any)} /></Card>}
    </Page>
  );
}

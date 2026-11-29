import React, { useCallback, useState } from 'react';
import { useLive } from '@/lib/live';
import { FlatList, RefreshControl, TextInput, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Pressable } from '@/components/Pressable';
import { Text } from '@/components/Text';
import { Ring, Skeleton } from '@/components/ui';
import { Icon } from '@/components/Icon';
import { Empty, Page, SignedOut, Title, useSession } from '@/components/acct';
import { ChatEmptyBody, useShowcase } from '@/components/acct-hero';
import { BackCircle } from '@/components/booking-ui';
import { useTheme } from '@/theme/ThemeContext';
import { useI18n } from '@/i18n';
import { font } from '@/theme/tokens';
import * as A from '@/lib/api-account';
import { fill } from '@/components/booking-ui';

export const stamp = (iso: string | null, yest: string) => {
  if (!iso) return '';
  const d = new Date(iso); const n = new Date();
  if (d.toDateString() === n.toDateString()) return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  if (new Date(n.getTime() - 864e5).toDateString() === d.toDateString()) return yest;
  return `${String(d.getDate()).padStart(2, '0')}.${String(d.getMonth() + 1).padStart(2, '0')}`;
};

/** F39 Mesajlar: conversations, unread bold with a violet dot. */
export default function Messages() {
  const { t } = useTheme(); const { t: tr } = useI18n(); const s = useSession(); const ins = useSafeAreaInsets();
  const [rows, setRows] = useState<A.Conversation[] | null | 'err'>(null); const [q, setQ] = useState(''); const [ref, setRef] = useState(false);
  const load = useCallback(() => { if (!s?.token) return Promise.resolve(); return A.msg.list(s.token).then(setRows).catch(() => setRows('err')); }, [s?.token]);
  useFocusEffect(useCallback(() => { load(); }, [load]));
  // New message push, app foreground, or a salon blocked/unblocked: the inbox follows while it is open.
  useLive(['chat', 'feed'], load);
  const none = Array.isArray(rows) && rows.length === 0;
  const salons = useShowcase(6, none);
  if (!s) return <SignedOut kind="chat" title={tr('acMsgTitle')} icon="chat" h={tr('acSoMsgH')} p={tr('acSoMsgS')} />;
  if (none) return <Page title={tr('acMsgTitle')} mesh><ChatEmptyBody salons={salons} onBrowse={() => router.push('/(tabs)/search' as any)} /></Page>;
  const list = Array.isArray(rows) ? rows.filter((r) => r.salonName.toLowerCase().includes(q.trim().toLowerCase())) : [];
  return (
    <View style={{ flex: 1, backgroundColor: t.canvas, paddingTop: ins.top }}>
      <View style={{ paddingHorizontal: 16 }}>
        <View style={{ height: 48, justifyContent: 'center' }}><View style={{ alignSelf: 'flex-start' }}><BackCircle /></View></View>
        <Title title={tr('acMsgTitle')} />
        <View style={{ height: 52, borderRadius: 26, backgroundColor: t.surface, borderWidth: 1, borderColor: t.line, flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 16 }}><Icon name="search" size={20} color={t.muted} /><TextInput value={q} onChangeText={setQ} placeholder={tr('acMsgSearch')} placeholderTextColor={t.muted} accessibilityLabel={tr('acMsgSearch')} style={{ flex: 1, height: 50, fontFamily: font.s, fontSize: 15, color: t.ink, outlineStyle: 'none' } as any} /></View>
      </View>
      {rows === null ? <View style={{ padding: 16, gap: 12 }}>{[0, 1, 2, 3].map((i) => <Skeleton key={i} w="100%" h={60} r={16} />)}</View>
        : rows === 'err' ? <Empty icon="chat" title={tr('acLoadFail')} cta={tr('acRetry')} onCta={load} />
        : list.length === 0 ? <Empty icon="chat" title={tr('acMsgEmpty')} text={tr('acMsgEmptyS')} cta={tr('acBrowse')} onCta={() => router.push('/(tabs)/search' as any)} />
        : <FlatList data={list} keyExtractor={(r) => r.conversationId} contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 40 }} refreshControl={<RefreshControl refreshing={ref} onRefresh={async () => { setRef(true); await load(); setRef(false); }} />}
            renderItem={({ item: r }) => (
              <Pressable onPress={() => router.push(`/account/chat?id=${encodeURIComponent(r.conversationId)}` as any)} accessibilityRole="button" accessibilityLabel={r.salonName} noScale style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 11, borderBottomWidth: 1, borderBottomColor: t.line }}>
                <Ring size={50} name={r.salonName} seen={r.unread === 0} />
                <View style={{ flex: 1 }}>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}><Text style={{ flex: 1, fontFamily: font.b, fontSize: 14.5, color: t.ink }} numberOfLines={1}>{r.salonName}</Text><Text style={{ fontFamily: font.s, fontSize: 12, color: t.muted }}>{stamp(r.lastMessageAtInstant ?? r.lastMessageAt, tr('acYesterday'))}</Text></View>
                  <Text style={{ fontFamily: r.unread ? font.s : font.m, fontSize: 13, color: r.unread ? t.ink : t.muted }} numberOfLines={1}>{r.unread ? fill(tr('acNewMsgs'), { n: String(r.unread) }) : tr('acNoNew')}</Text>
                </View>
                {r.unread ? <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: t.violet }} /> : null}
              </Pressable>)} />}
    </View>
  );
}

import React, { useState } from 'react';
import { RefreshControl, ScrollView, View } from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Pressable } from '@/components/Pressable';
import { Text } from '@/components/Text';
import { Icon } from '@/components/Icon';
import { SignedOut, useLoad, useSession } from '@/components/acct';
import { BookNav } from '@/components/booking-ui';
import { EmptyState } from '@/components/EmptyState';
import { MeshBg, Skeleton } from '@/components/ui';
import { useTheme } from '@/theme/ThemeContext';
import { useI18n } from '@/i18n';
import { font } from '@/theme/tokens';
import * as A from '@/lib/api-account';
import { setNavBadges } from '@/lib/nav-badges';
import { useLive } from '@/lib/live';

/** Relative time from an ISO instant, in the device's local zone: indi, N dəq/saat əvvəl, dünən, else a date. */
function ago(iso: string | null, tr: (k: string) => string): string {
  const d = iso ? new Date(iso) : null;
  if (!d || isNaN(d.getTime())) return '';
  const now = new Date(); const min = Math.floor((now.getTime() - d.getTime()) / 60000);
  const sub = (k: string, n: number) => tr(k).replace('{n}', String(n));
  if (min < 1) return tr('acNtNow');
  if (min < 60) return sub('acNtMin', min);
  const day = (x: Date) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const days = Math.round((day(now) - day(d)) / 86400000);
  if (days === 0) return sub('acNtHour', Math.floor(min / 60));
  if (days === 1) return tr('acNtYest');
  const p = (n: number) => String(n).padStart(2, '0');
  return `${p(d.getDate())}.${p(d.getMonth() + 1)}.${d.getFullYear()}`;
}
const target = (n: A.InboxItem): string | null =>
  n.route && n.route.startsWith('/') ? n.route : n.bookingId ? `/booking/${n.bookingId}` : n.conversationId ? `/account/chat?c=${encodeURIComponent(n.conversationId)}` : null;

/** Icon + tint family by notification type: ok = confirmed, bad = declined/cancelled, warn = changed, brand = reminder/message. */
function look(type: string): { icon: string; kind: 'ok' | 'bad' | 'warn' | 'brand' } {
  const k = type.toUpperCase();
  if (k.includes('CONFIRMED')) return { icon: 'check', kind: 'ok' };
  if (k.includes('DECLINED') || k.includes('CANCEL')) return { icon: 'x', kind: 'bad' };
  if (k.includes('CHANGE') || k.includes('RESCHEDULE') || k.includes('UPDATED')) return { icon: 'refresh', kind: 'warn' };
  if (k.includes('REMINDER')) return { icon: 'clock', kind: 'brand' };
  if (k.includes('MESSAGE') || k.includes('REPLY')) return { icon: 'chat', kind: 'brand' };
  return { icon: 'bell', kind: 'brand' };
}

export default function Notifications() {
  const { t } = useTheme(); const { t: tr } = useI18n(); const s = useSession(); const ins = useSafeAreaInsets();
  const L = useLoad((tk) => A.inbox(tk));
  const [refreshing, setRefreshing] = useState(false);
  // New items (a booking confirmed, a message) arrive by push; the list and the badge follow without a pull.
  useLive(['notifications'], () => { const tk = L.token; if (!tk) return; return A.inbox(tk).then((r) => { L.setD(r); setNavBadges({ notif: r.unread }); }).catch(() => {}); });
  if (!s) return <SignedOut title={tr('acNotifs')} icon="bell" />;
  const items = L.d?.items ?? [];
  const unread = items.filter((n) => !n.read).length;
  const tone = { ok: [t.oksoft, t.ok], bad: [t.gsoft, t.gink], warn: [t.dark ? 'rgba(255,181,71,.16)' : '#fff4de', t.dark ? '#ffc874' : '#a35b00'], brand: [t.vsoft, t.vtext] } as const;
  const sync = (list: A.InboxItem[]) => { const u = list.filter((n) => !n.read).length; L.setD({ items: list, unread: u }); setNavBadges({ notif: u }); };
  const open = (n: A.InboxItem) => {
    if (!n.read && L.token) { A.inboxRead(L.token, n.id); sync(items.map((x) => (x.id === n.id ? { ...x, read: true } : x))); }
    const to = target(n); if (to) router.push(to as any);
  };
  const readAll = () => { if (L.token) { A.inboxReadAll(L.token); sync(items.map((x) => ({ ...x, read: true }))); } };
  const onRefresh = () => { setRefreshing(true); const tk = L.token; if (!tk) return setRefreshing(false); A.inbox(tk).then((r) => { L.setD(r); setNavBadges({ notif: r.unread }); }).catch(() => {}).finally(() => setRefreshing(false)); };
  return (
    <View style={{ flex: 1, backgroundColor: t.canvas, paddingTop: ins.top }}>
      <MeshBg height={300} />
      <View style={{ paddingHorizontal: 16 }}><BookNav title={tr('acNotifs')} /></View>
      <ScrollView refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={t.violet} colors={[t.violet]} />} showsVerticalScrollIndicator={false} style={{ flex: 1 }} contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 28 + ins.bottom }}>
        {unread > 0 && (
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, paddingVertical: 8, marginBottom: 4 }}>
            <Text style={{ fontFamily: font.s, fontSize: 13, color: t.muted }}>{tr('ntUnreadN').replace('{n}', String(unread))}</Text>
            <Pressable onPress={readAll} accessibilityRole="button" style={{ minHeight: 36, justifyContent: 'center' }}>
              <Text style={{ fontFamily: font.b, fontSize: 13, color: t.vtext }}>{tr('ntReadAll')}</Text>
            </Pressable>
          </View>
        )}
        {L.loading && (
          <View style={{ gap: 12, paddingTop: 8 }}>
            {[0, 1, 2, 3, 4].map((i) => (
              <View key={i} style={{ flexDirection: 'row', gap: 12, padding: 16, borderRadius: 16, backgroundColor: t.surface, borderWidth: 0.5, borderColor: t.line }}>
                <Skeleton w={40} h={40} r={12} />
                <View style={{ flex: 1, gap: 8 }}><Skeleton w="60%" h={14} r={7} /><Skeleton w="90%" h={12} r={6} /></View>
              </View>
            ))}
          </View>
        )}
        {L.err && !L.d && (
          <EmptyState icon="bell" title={tr('ntLoadFailT')} text={tr('ntLoadFailS')} cta={tr('ntRetry')} onCta={L.reload} style={{ paddingTop: 56 }} />
        )}
        {L.d && items.length === 0 && (
          <EmptyState icon="bell" title={tr('ntEmptyT')} text={tr('ntEmptyS')} cta={tr('ntEmptyCta')} onCta={() => router.push('/(tabs)/search' as any)} style={{ paddingTop: 56 }} />
        )}
        <View style={{ gap: 12 }}>
          {items.map((n) => {
            const lk = look(n.type); const [bg, fg] = tone[lk.kind];
            return (
              <Pressable key={n.id} onPress={() => open(n)} accessibilityRole="button" accessibilityLabel={`${n.title}. ${n.body}`}
                style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 12, padding: 16, borderRadius: 16, backgroundColor: n.read ? t.surface : t.vsoft, borderWidth: 0.5, borderColor: n.read ? t.line : t.violet }}>
                <View style={{ width: 40, height: 40, borderRadius: 12, backgroundColor: n.read ? bg : t.surface, alignItems: 'center', justifyContent: 'center' }}>
                  <Icon name={lk.icon} size={20} color={fg} />
                </View>
                <View style={{ flex: 1 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                    <Text numberOfLines={1} style={{ flex: 1, fontFamily: n.read ? font.s : font.x, fontSize: 15, color: t.ink }}>{n.title}</Text>
                    <Text style={{ fontFamily: font.m, fontSize: 12, color: t.muted }}>{ago(n.at, tr)}</Text>
                    {!n.read ? <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: t.violet }} /> : null}
                  </View>
                  {n.body ? <Text numberOfLines={2} style={{ fontFamily: n.read ? font.m : font.s, fontSize: 13.5, lineHeight: 19, color: t.muted, marginTop: 3 }}>{n.body}</Text> : null}
                </View>
              </Pressable>
            );
          })}
        </View>
        <Pressable onPress={() => router.push('/account/settings' as any)} accessibilityRole="link" style={{ alignSelf: 'center', minHeight: 44, paddingHorizontal: 18, borderRadius: 22, backgroundColor: t.vsoft, alignItems: 'center', justifyContent: 'center', marginTop: 16 }}>
          <Text style={{ fontFamily: font.b, fontSize: 15, color: t.vtext }}>{tr('acNotifSettings')}</Text>
        </Pressable>
      </ScrollView>
    </View>
  );
}

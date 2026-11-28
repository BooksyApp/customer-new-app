import React, { useState } from 'react';
import { RefreshControl, ScrollView, View } from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Pressable } from '@/components/Pressable';
import { Text } from '@/components/Text';
import { SignedOut, useLoad, useSession } from '@/components/acct';
import { BookNav } from '@/components/booking-ui';
import { EmptyState } from '@/components/EmptyState';
import { MeshBg } from '@/components/ui';
import { useTheme } from '@/theme/ThemeContext';
import { useI18n } from '@/i18n';
import { font } from '@/theme/tokens';
import * as A from '@/lib/api-account';
import { setNavBadges } from '@/lib/nav-badges';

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

export default function Notifications() {
  const { t } = useTheme(); const { t: tr } = useI18n(); const s = useSession(); const ins = useSafeAreaInsets();
  const L = useLoad((tk) => A.inbox(tk));
  const [refreshing, setRefreshing] = useState(false);
  if (!s) return <SignedOut title={tr('acNotifs')} icon="bell" />;
  const items = L.d?.items ?? [];
  const unread = items.filter((n) => !n.read).length;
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
          <Pressable onPress={readAll} accessibilityRole="button" style={{ alignSelf: 'flex-end', paddingVertical: 8 }}>
            <Text style={{ fontFamily: font.s, fontSize: 13, color: t.vtext }}>{`${unread} oxunmamış · hamısını oxundu et`}</Text>
          </Pressable>
        )}
        {L.d && items.length === 0 && (
          <EmptyState icon="bell" title={tr('ntEmptyT')} text={tr('ntEmptyS')} cta={tr('ntEmptyCta')} onCta={() => router.push('/(tabs)/search' as any)} style={{ paddingTop: 56 }} />
        )}
        {items.map((n) => (
          <Pressable key={n.id} onPress={() => open(n)} accessibilityRole="button" style={{ flexDirection: 'row', gap: 10, padding: 14, borderRadius: 16, backgroundColor: t.surface, borderWidth: 0.5, borderColor: t.line, marginBottom: 8 }}>
            <View style={{ width: 8, height: 8, borderRadius: 4, marginTop: 6, backgroundColor: n.read ? 'transparent' : t.violet }} />
            <View style={{ flex: 1 }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8 }}>
                <Text numberOfLines={1} style={{ flex: 1, fontFamily: n.read ? font.s : font.x, fontSize: 15, color: t.ink }}>{n.title}</Text>
                <Text style={{ fontFamily: font.m, fontSize: 12, color: t.muted }}>{ago(n.at, tr)}</Text>
              </View>
              {n.body ? <Text numberOfLines={2} style={{ fontFamily: n.read ? font.m : font.s, fontSize: 13.5, lineHeight: 19, color: t.muted, marginTop: 2 }}>{n.body}</Text> : null}
            </View>
          </Pressable>
        ))}
        <Pressable onPress={() => router.push('/account/settings' as any)} accessibilityRole="link" style={{ alignSelf: 'center', minHeight: 44, paddingHorizontal: 18, borderRadius: 22, backgroundColor: t.vsoft, alignItems: 'center', justifyContent: 'center', marginTop: 12 }}>
          <Text style={{ fontFamily: font.b, fontSize: 15, color: t.vtext }}>{tr('acNotifSettings')}</Text>
        </Pressable>
      </ScrollView>
    </View>
  );
}

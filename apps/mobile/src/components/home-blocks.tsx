import React from 'react';
import { FlatList, View } from 'react-native';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { Pressable } from '@/components/Pressable';
import { Text } from '@/components/Text';
import { useTheme } from '@/theme/ThemeContext';
import { useI18n } from '@/i18n';
import { Icon } from './Icon';
import { Button, Photo, Skeleton } from './ui';
import { SalonCard } from './SalonCard';
import type { Booking } from '@/lib/api-booking';
import type { FeaturedReview, Salon } from '@/lib/api';
import { cardShadow, font } from '@/theme/tokens';
import { moderate, useBlocks } from '@/lib/moderation';

const open = (id: string) => router.push({ pathname: '/salon/[id]', params: { id } } as any);
const CARD_H = 240 * 0.62 + 66;

/** One home block: title row with an optional "Hamısı" link. `rows === null` shows a skeleton of the same height; an empty list hides the block (never fake data). */
export function Block({ title, sub, more, onMore, rows, h = CARD_H, children }: { title: string; sub?: string; more?: string; onMore?: () => void; rows: unknown[] | null; h?: number; children: React.ReactNode }) {
  const { t } = useTheme();
  if (rows && rows.length === 0) return null;
  return (
    <View style={{ marginTop: 24 }}>
      <View style={{ flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: 12 }}>
        <Text accessibilityRole="header" style={{ fontFamily: font.x, fontSize: 20, letterSpacing: -0.2, color: t.ink, flexShrink: 1 }}>{title}</Text>
        {more && onMore ? <Text onPress={onMore} accessibilityRole="link" style={{ fontFamily: font.s, fontSize: 13, color: t.vtext }}>{more}</Text> : null}
      </View>
      {sub ? <Text style={{ fontFamily: font.s, fontSize: 13, color: t.muted, marginTop: 2 }}>{sub}</Text> : null}
      <View style={{ marginTop: 12 }}>
        {rows === null ? <View style={{ flexDirection: 'row', gap: 12 }}><Skeleton w={240} h={h} r={20} /><Skeleton w={240} h={h} r={20} /></View> : children}
      </View>
    </View>
  );
}

export function SalonRail({ rows, badge, width }: { rows: Salon[]; badge?: (s: Salon) => string | undefined; width?: number }) {
  const w = width ?? 240;
  return (
    <FlatList horizontal data={rows} keyExtractor={(s) => s.id} snapToInterval={w + 12} snapToAlignment="start" decelerationRate="fast" disableIntervalMomentum
      renderItem={({ item }) => <SalonCard s={item} width={w} badge={badge?.(item)} />} showsHorizontalScrollIndicator={false}
      ItemSeparatorComponent={() => <View style={{ width: 12 }} />} contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 14 }} style={{ marginHorizontal: -16 }} />
  );
}

/** Ranked list (Ən yüksək reytinq, Bu həftə ən çox rezerv edilənlər): rank, photo, name and one proof line. */
export function RankedList({ rows, line }: { rows: Salon[]; line: (s: Salon) => string }) {
  const { t } = useTheme();
  return (
    <View style={[{ borderRadius: 20, backgroundColor: t.surface, paddingVertical: 6 }, cardShadow]}>
      {rows.map((s, i) => (
        <Pressable key={s.id} onPress={() => open(s.id)} accessibilityRole="button" accessibilityLabel={s.name} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14, paddingVertical: 10 }}>
          <Text style={{ width: 22, fontFamily: font.x, fontSize: 18, color: i < 3 ? t.vtext : t.ink3, textAlign: 'center' }}>{i + 1}</Text>
          <Photo uri={s.photos[0] ?? s.coverImageUrl} name={s.name} category={s.category} w={96} style={{ width: 52, height: 52, borderRadius: 14 }} />
          <View style={{ flex: 1, gap: 2 }}>
            <Text numberOfLines={1} style={{ fontFamily: font.b, fontSize: 15, color: t.ink }}>{s.name}</Text>
            <Text numberOfLines={1} style={{ fontFamily: font.s, fontSize: 12.5, color: t.muted }}>{line(s)}</Text>
          </View>
          {s.ratingAverage != null && <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}><Icon name="star" size={14} color={t.star} filled /><Text style={{ fontFamily: font.b, fontSize: 13, color: t.ink }}>{s.ratingAverage.toFixed(1).replace('.', ',')}</Text></View>}
        </Pressable>
      ))}
    </View>
  );
}

export function RankedSkeleton() { return <Skeleton w="100%" h={248} r={20} />; }

/** F22 style: the next upcoming booking. */
export function NextVisit({ b }: { b: Booking }) {
  const { t } = useTheme(); const { t: tr } = useI18n();
  const days = Math.round((new Date(b.date).getTime() - new Date(new Date().toISOString().slice(0, 10)).getTime()) / 86400000);
  const when = days <= 0 ? tr('hToday') : days === 1 ? tr('hTomorrow') : b.date.slice(8, 10) + '.' + b.date.slice(5, 7);
  return (
    <Pressable onPress={() => router.push({ pathname: '/booking/[id]', params: { id: b.id } } as any)} accessibilityRole="button" style={[{ marginTop: 18, borderRadius: 24, padding: 16, backgroundColor: t.vsoft, gap: 10 }, cardShadow]}>
      <Text style={{ fontFamily: font.b, fontSize: 11.5, letterSpacing: 0.6, color: t.vtext }}>{tr('hNextVisit').toLocaleUpperCase('az')}</Text>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <Photo uri={b.coverUrl} name={b.salonName} w={120} style={{ width: 56, height: 56, borderRadius: 28 }} />
        <View style={{ flex: 1, gap: 2 }}>
          <Text numberOfLines={1} style={{ fontFamily: font.x, fontSize: 18, letterSpacing: -0.3, color: t.ink }}>{when} · {b.time}</Text>
          <Text numberOfLines={1} style={{ fontFamily: font.s, fontSize: 13, color: t.muted }}>{[b.serviceName, b.salonName, b.staffName].filter(Boolean).join(' · ')}</Text>
        </View>
      </View>
      <Button size="md" label={tr('hSeeBooking')} onPress={() => router.push({ pathname: '/booking/[id]', params: { id: b.id } } as any)} />
    </Pressable>
  );
}

/** Yenidən rezerv et: salons of the last completed visits (one row per salon). */
export function Rebook({ rows }: { rows: Booking[] }) {
  const { t } = useTheme(); const { t: tr } = useI18n();
  return (
    <Block title={tr('hRebook')} rows={rows}>
      <View style={[{ borderRadius: 20, backgroundColor: t.surface, paddingVertical: 6 }, cardShadow]}>
        {rows.map((b) => (
          <Pressable key={b.salonId} onPress={() => open(b.salonId)} accessibilityRole="button" style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14, paddingVertical: 10 }}>
            <Photo uri={b.coverUrl} name={b.salonName} w={96} style={{ width: 48, height: 48, borderRadius: 24 }} />
            <View style={{ flex: 1 }}><Text numberOfLines={1} style={{ fontFamily: font.b, fontSize: 15, color: t.ink }}>{b.salonName}</Text><Text numberOfLines={1} style={{ fontFamily: font.s, fontSize: 12.5, color: t.muted }}>{b.serviceName}</Text></View>
            <Text style={{ fontFamily: font.b, fontSize: 13, color: t.vtext }}>{tr('bkRebook')}</Text>
          </Pressable>
        ))}
      </View>
    </Block>
  );
}

export function Ilk100({ rows }: { rows: Salon[] | null }) {
  const { t } = useTheme(); const { t: tr } = useI18n();
  return (
    <Block title={tr('hIlk100')} sub={tr('hIlk100Sub')} rows={rows} h={96}>
      <View style={[{ borderRadius: 20, backgroundColor: t.vsoft, padding: 14 }, cardShadow]}>
        <FlatList horizontal data={rows ?? []} keyExtractor={(s) => s.id} showsHorizontalScrollIndicator={false} ItemSeparatorComponent={() => <View style={{ width: 14 }} />}
          renderItem={({ item }) => (
            <Pressable onPress={() => open(item.id)} accessibilityRole="button" accessibilityLabel={item.name} style={{ width: 68, alignItems: 'center', gap: 6 }}>
              <Photo uri={item.logoUrl ?? item.photos[0] ?? item.coverImageUrl} name={item.name} w={120} style={{ width: 60, height: 60, borderRadius: 30, borderWidth: 2, borderColor: t.violet }} />
              <Text numberOfLines={1} style={{ fontFamily: font.s, fontSize: 11.5, color: t.ink, maxWidth: 68 }}>{item.name}</Text>
            </Pressable>)} />
      </View>
    </Block>
  );
}

export function Reviews({ rows }: { rows: FeaturedReview[] | null }) {
  const { t } = useTheme(); const { t: tr } = useI18n();
  const hidden = useBlocks().reviews;
  const shown = rows && hidden.size ? rows.filter((r) => !hidden.has(r.id)) : rows;
  return (
    <Block title={tr('hSay')} rows={shown} h={150}>
      <FlatList horizontal data={shown ?? []} keyExtractor={(r) => r.id} snapToInterval={292} snapToAlignment="start" decelerationRate="fast" disableIntervalMomentum showsHorizontalScrollIndicator={false}
        ItemSeparatorComponent={() => <View style={{ width: 12 }} />} contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 14 }} style={{ marginHorizontal: -16 }}
        renderItem={({ item }) => (
          <View style={[{ width: 280, minHeight: 150, borderRadius: 20, padding: 16, backgroundColor: t.surface, gap: 8 }, cardShadow]}>
            <View style={{ flexDirection: 'row', alignItems: 'center' }}>
              <View style={{ flexDirection: 'row', gap: 2, flex: 1 }}>{[1, 2, 3, 4, 5].map((i) => <Icon key={i} name="star" size={14} color={i <= item.rating ? t.star : t.line} filled />)}</View>
              <Pressable onPress={() => moderate({ type: 'REVIEW', id: item.id, authorName: item.author })} accessibilityRole="button" accessibilityLabel={tr('mdReport')} hitSlop={10}
                style={{ width: 28, height: 22, alignItems: 'flex-end', justifyContent: 'center' }}><Icon name="dots" size={18} color={t.muted} /></Pressable>
            </View>
            <Text numberOfLines={4} style={{ fontFamily: font.s, fontSize: 14, lineHeight: 20, color: t.ink }}>{item.comment}</Text>
            <Text numberOfLines={1} style={{ fontFamily: font.b, fontSize: 12.5, color: t.muted, marginTop: 'auto' }}>{[item.author, item.salonName].filter(Boolean).join(' · ')}</Text>
          </View>)} />
    </Block>
  );
}

/** Closing section of the home: booqi for business card and a short end note. */
export function HomeEnd({ onAll }: { onAll: () => void }) {
  const { t } = useTheme(); const { t: tr } = useI18n();
  return (
    <View style={{ marginTop: 28, gap: 16 }}>
      <View style={{ borderRadius: 24, padding: 20, backgroundColor: t.dark ? '#1f1a30' : '#1d1730', gap: 10 }}>
        <Icon name="spark" size={22} color="#b4a4ff" />
        <Text style={{ fontFamily: font.x, fontSize: 22, letterSpacing: -0.4, color: '#fff' }}>{tr('hBizTitle')}</Text>
        <Text style={{ fontFamily: font.s, fontSize: 14, lineHeight: 20, color: 'rgba(255,255,255,.8)' }}>{tr('hBizText')}</Text>
        <Button kind="white" size="md" label={tr('hBizCta')} onPress={() => { import('react-native').then(({ Linking }) => Linking.openURL('https://getbooqi.tech/for-business').catch(() => {})); }} style={{ alignSelf: 'flex-start', marginTop: 4 }} />
      </View>
      <View style={{ alignItems: 'center', gap: 10, paddingVertical: 8 }}>
        <Text style={{ fontFamily: font.s, fontSize: 13, color: t.muted, textAlign: 'center' }}>{tr('hEndNote')}</Text>
        <Button kind="soft" size="md" label={tr('hSeeAllSalons')} onPress={onAll} />
      </View>
    </View>
  );
}

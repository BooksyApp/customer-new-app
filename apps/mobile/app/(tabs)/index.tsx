import { useDockInset } from '@/lib/dock';
import { noteVisits } from '@/lib/rate';
import React, { useCallback, useEffect, useState } from 'react';
import { FlatList, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { Pressable } from '@/components/Pressable';
import { Text } from '@/components/Text';
import { router } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { Image } from 'expo-image';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '@/theme/ThemeContext';
import { useI18n } from '@/i18n';
import { Icon } from '@/components/Icon';
import { Button, Photo, Ring, Skeleton, AuraBg } from '@/components/ui';
import { SalonCard } from '@/components/SalonCard';
import { api, Look, Salon, StoryRing, FeaturedReview } from '@/lib/api';
import { listBookings, type Booking } from '@/lib/api-booking';
import { Block, SalonRail, RankedList, NextVisit, Rebook, Ilk100, Reviews, HomeEnd } from '@/components/home-blocks';
import { getSession, onSession } from '@/lib/session';
import { inboxUnread, useFeatures } from '@/lib/api-account';
import { Announcement } from '@/components/Soon';
import { setNavBadges, useNavBadges } from '@/lib/nav-badges';
import { circShadow, font, photoShadow } from '@/theme/tokens';
import { PROOF_MIN } from '@/lib/format';
import { useLive } from '@/lib/live';
import { useBlocks } from '@/lib/moderation';

const CATS = [
  { k: 'Saç', c: ['#ece6ff', '#272040'], img: require('../../assets/img/p7755225.jpg'), q: 'hair' },
  { k: 'Dırnaq', c: ['#ffe4ea', '#3a2130'], img: require('../../assets/img/p7755211.jpg'), q: 'nails' },
  { k: 'Kirpik', c: ['#fbecd6', '#342a1d'], img: require('../../assets/img/p7755531.jpg'), q: 'lashes' },
  { k: 'Barber', c: ['#e2f1e9', '#1b3028'], img: require('../../assets/img/p7447142.jpg'), q: 'barber' },
];

export default function Home() {
  const { t } = useTheme(); const { t: tr } = useI18n(); const ins = useSafeAreaInsets(); const dockPad = useDockInset();
  const nb = useNavBadges(); const feat = useFeatures();
  const [sess, setSess] = useState(getSession());
  const [stories, setStories] = useState<StoryRing[] | null>(null);
  const [look, setLook] = useState<Look | null | undefined>(undefined);
  const [top, setTop] = useState<Salon[] | null>(null);
  const [camp, setCamp] = useState<Salon[] | null>(null);
  const [show, setShow] = useState<Salon[] | null>(null);
  const [rec, setRec] = useState<Salon[] | null>(null);
  const [spon, setSpon] = useState<Salon[] | null>(null);
  const [ilk, setIlk] = useState<Salon[] | null>(null);
  const [revs, setRevs] = useState<FeaturedReview[] | null>(null);
  const [books, setBooks] = useState<Booking[] | null>(null);
  useEffect(() => onSession(setSess), []);
  const [refreshing, setRefreshing] = useState(false);
  // Every block fetches on its own and renders as soon as it lands (allSettled; each api call already falls back to []).
  const loadAll = useCallback(() => Promise.allSettled([
    api.stories(sess?.token).then(setStories), api.weeklyTopLook().then(setLook), api.trending(8).then(setTop), api.showcase(60).then(setShow),
    api.campaigns('discount', 8).then(setCamp), api.campaigns('sponsored', 6).then(setSpon), api.campaigns('ilk100', 12).then(setIlk), api.featuredReviews(6).then(setRevs),
    sess?.token ? api.recommendations(sess.token).then(setRec) : Promise.resolve(setRec([])),
    sess?.token ? listBookings(sess.token).then((r) => { setBooks(r); void noteVisits(r); }).catch(() => setBooks([])) : Promise.resolve(setBooks([])),
    sess?.token ? inboxUnread(sess.token).then((n) => setNavBadges({ notif: n })) : Promise.resolve(setNavBadges({ notif: 0 })),
  ]), [sess?.token]);
  useEffect(() => { loadAll(); }, [loadAll]);
  // Upcoming visit + inbox badge follow bookings made, cancelled or confirmed anywhere; a block/unblock reloads the content blocks.
  useLive(['bookings', 'notifications'], () => {
    const tk = getSession()?.token; if (!tk) return;
    return Promise.allSettled([listBookings(tk).then((r) => { setBooks(r); void noteVisits(r); }), inboxUnread(tk).then((n) => setNavBadges({ notif: n }))]);
  });
  useLive(['feed'], loadAll);
  const blocked = useBlocks().salons;
  const onRefresh = useCallback(() => { setRefreshing(true); loadAll().finally(() => setRefreshing(false)); }, [loadAll]);
  const goSearch = useCallback((q?: string, extra?: Record<string, string>) => router.navigate({ pathname: '/search', params: { ...(q ? { q } : {}), ...extra, k: String(Date.now()) } } as any), []);
  // Derived like the web home: one showcase list feeds open-now, rated, new and trending; the campaign endpoints feed the rest.
  const all = React.useMemo(() => (show ?? []).filter((x) => !blocked.has(x.id)), [show, blocked]);
  const hasPhoto = (x: Salon) => !!(x.photos[0] ?? x.coverImageUrl);
  const openNow = React.useMemo(() => (show === null ? null : all.filter((x) => x.openNow === true && hasPhoto(x)).slice(0, 8)), [show]); // eslint-disable-line react-hooks/exhaustive-deps
  const rated = React.useMemo(() => (show === null ? null : all.filter((x) => x.ratingAverage != null).sort((a, b) => (b.ratingScore ?? b.ratingAverage ?? 0) - (a.ratingScore ?? a.ratingAverage ?? 0) || b.reviewCount - a.reviewCount).slice(0, 5)), [show]); // eslint-disable-line react-hooks/exhaustive-deps
  const fresh = React.useMemo(() => (show === null ? null : [...all].filter(hasPhoto).sort((a, b) => (b.createdAt ?? '').localeCompare(a.createdAt ?? '')).slice(0, 6)), [show]); // eslint-disable-line react-hooks/exhaustive-deps
  const trending = React.useMemo(() => (show === null ? null : [...all].filter((x) => x.weeklyBookings > 0).sort((a, b) => b.weeklyBookings - a.weeklyBookings).slice(0, 4)), [show]); // eslint-disable-line react-hooks/exhaustive-deps
  const keep = (l: Salon[]) => (blocked.size ? l.filter((x) => !blocked.has(x.id)) : l);
  const disc = camp === null || show === null ? null : camp.length ? keep(camp) : all.filter((x) => x.discountPercent);
  const sponsored = spon === null || show === null ? null : spon.length ? keep(spon) : all.filter((x) => x.featured);
  const picks = rec === null || top === null ? null : rec.length ? keep(rec) : keep(top ?? []).filter((x) => x.weeklyBookings > 0).slice(0, 6);
  const today = new Date().toISOString().slice(0, 10);
  const upcoming = (books ?? []).filter((b) => !['CANCELLED', 'COMPLETED', 'NO_SHOW'].includes(b.status) && b.date >= today).sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time))[0];
  const rebook = (() => { const seen = new Set<string>(); return (books ?? []).filter((b) => b.status === 'COMPLETED' && !seen.has(b.salonId) && seen.add(b.salonId)).slice(0, 3); })();
  // Story rings: real stories when they exist, otherwise the salons' own cover photos so the rail is never a single ring.
  const rings: StoryRing[] = (stories && stories.length ? stories.filter((x) => !blocked.has(x.salonId)) : all.filter((x) => x.coverImageUrl ?? x.photos[0]).map((x) => ({ salonId: x.id, name: x.name, coverUrl: x.coverImageUrl ?? x.photos[0], seenByMe: false, items: [] })));
  const first = sess?.name?.split(' ')[0];
  return (
    <ScrollView refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={t.violet} colors={[t.violet]} progressViewOffset={ins.top} />} overScrollMode="never" style={{ flex: 1, backgroundColor: t.canvas }} contentContainerStyle={{ paddingTop: ins.top, paddingHorizontal: 16, paddingBottom: dockPad }} showsVerticalScrollIndicator={false}>
      <Announcement />
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingTop: 10, paddingBottom: 14 }}>
        <View style={{ flex: 1 }}>
          <Text style={{ fontFamily: font.s, fontSize: 14, color: t.muted }}>{first ? `${tr('hello')}, ${first}` : tr('hello')}</Text>
          <Text style={{ fontFamily: font.x, fontSize: 28, letterSpacing: -0.8, lineHeight: 32, color: t.ink }}>{tr('today')}</Text>
        </View>
        <Pressable accessibilityLabel="Notifications" onPress={() => router.push((sess ? '/account/notifications' : '/auth') as any)}
          style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: t.surface, alignItems: 'center', justifyContent: 'center', ...circShadow }}>
          <Icon name="bell" size={20} color={t.ink} />
          {nb.notif > 0 && <View style={{ position: 'absolute', top: 9, right: 10, width: 8, height: 8, borderRadius: 4, backgroundColor: t.guava, borderWidth: 2, borderColor: t.surface }} />}
        </Pressable>
      </View>
      <Pressable onPress={() => goSearch()} accessibilityRole="search" style={{ flexDirection: 'row', alignItems: 'center', gap: 10, height: 52, paddingLeft: 16, paddingRight: 6, borderRadius: 999, backgroundColor: t.surface, borderWidth: 1, borderColor: t.line, boxShadow: '0 6px 18px -10px rgba(29,23,48,.18)' } as any}>
        <Icon name="search" size={20} color={t.muted} />
        <Text style={{ fontFamily: font.s, fontSize: 15, color: t.muted, flex: 1 }} numberOfLines={1}>{tr('search')}</Text>
        <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: t.violet, alignItems: 'center', justifyContent: 'center' }}><Icon name="sliders" size={20} color="#fff" /></View>
      </Pressable>

      <FlatList horizontal data={rings} keyExtractor={(s) => s.salonId} decelerationRate="fast" snapToInterval={80} snapToAlignment="start" showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -16, marginTop: 18 }}
        contentContainerStyle={{ paddingHorizontal: 16, gap: 12 }}
        ListHeaderComponent={<Pressable onPress={() => router.navigate('/looks')} style={{ width: 68, alignItems: 'center', marginRight: 12 }}>
          <Ring flat uri={undefined}><View style={{ flex: 1, alignSelf: 'stretch', backgroundColor: t.vsoft, alignItems: 'center', justifyContent: 'center' }}><Icon name="spark" size={26} color={t.violet} /></View></Ring>
          <Text style={{ fontFamily: font.s, fontSize: 11.5, color: t.ink, marginTop: 6 }}>{tr('forYou')}</Text></Pressable>}
        renderItem={({ item }) => <Pressable style={{ width: 68, alignItems: 'center' }} onPress={() => (item.items.length ? router.push({ pathname: '/story', params: { salonId: item.salonId } } as any) : router.push({ pathname: '/salon/[id]', params: { id: item.salonId } } as any))}>
          <Ring uri={item.coverUrl} name={item.name} seen={item.seenByMe} /><Text numberOfLines={1} style={{ fontFamily: font.s, fontSize: 11.5, color: t.ink, marginTop: 6, maxWidth: 68 }}>{item.name}</Text></Pressable>} />

      {sess && upcoming && <NextVisit b={upcoming} />}
      {look === undefined ? <Skeleton w="100%" h={262} r={24} style={{ marginTop: 18 }} /> : look ? (
        <Pressable onPress={() => router.navigate('/looks')} style={[{ marginTop: 18, height: 262, borderRadius: 24, overflow: 'hidden' }, photoShadow]}>
          <Photo uri={look.photoUrl} name={look.salonName} w={390} pos="50% 25%" style={StyleSheet.absoluteFill} />
          <LinearGradient colors={['rgba(29,23,48,0)', 'rgba(29,23,48,.78)']} locations={[0.35, 1]} style={StyleSheet.absoluteFill} />
          <View style={{ position: 'absolute', top: 14, left: 14, flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 12, paddingVertical: 6, borderRadius: 999, backgroundColor: '#fff', transform: [{ rotate: '-4deg' }], boxShadow: '0 6px 14px -6px rgba(0,0,0,.35)' } as any}>
            <Icon name="fire" size={15} color={t.violet} filled /><Text style={{ fontFamily: font.b, fontSize: 12, color: '#1d1730' }}>{tr('lookOfWeek')}</Text>
          </View>
          <View style={{ position: 'absolute', left: 16, right: 16, bottom: 16 }}>
            <Text numberOfLines={1} style={{ fontFamily: font.x, fontSize: 24, letterSpacing: -0.5, lineHeight: 26, color: '#fff' }}>{look.title ?? look.serviceName}</Text>
            <Text numberOfLines={1} style={{ fontFamily: font.s, fontSize: 13, color: 'rgba(255,255,255,.92)', marginTop: 4, marginBottom: 12 }}>{[look.salonName, look.priceFrom != null ? `${look.priceFrom} ${look.currency ?? ''}-dan` : null].filter(Boolean).join(' · ')}</Text>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
              <Button kind="white" size="md" label={tr('wantLook')} onPress={() => router.navigate('/looks')} style={{ height: 44, paddingHorizontal: 18 }} />
              {look.weeklyBookings >= PROOF_MIN && <Text style={{ fontFamily: font.s, fontSize: 12, color: '#fff' }}>+{look.weeklyBookings}</Text>}
            </View>
          </View>
        </Pressable>
      ) : null}

      <View style={{ marginTop: 18 }}>
        <View style={{ flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', marginBottom: 12 }}>
          <Text style={{ fontFamily: font.x, fontSize: 20, letterSpacing: -0.2, color: t.ink }}>{tr('whatDoYouWant')}</Text>
          <Text onPress={() => goSearch()} style={{ fontFamily: font.s, fontSize: 13, color: t.vtext }}>{tr('all')}</Text>
        </View>
        <View style={{ flexDirection: 'row', gap: 10 }}>
          {CATS.map((c) => (
            <Pressable key={c.k} onPress={() => goSearch(c.k)} style={{ flex: 1, borderRadius: 18, paddingVertical: 10, paddingHorizontal: 6, alignItems: 'center', backgroundColor: t.dark ? c.c[1] : c.c[0] }}>
              <Image source={c.img} style={{ width: 52, height: 52, borderRadius: 26, borderWidth: 3, borderColor: t.dark ? '#14111d' : '#fff', marginBottom: 7 }} contentFit="cover" />
              <Text style={{ fontFamily: font.b, fontSize: 12, color: t.ink }}>{c.k}</Text>
            </Pressable>
          ))}
        </View>
      </View>
      {sess && <Rebook rows={rebook} />}
      <Block title={tr('hSponsored')} rows={sponsored}><SalonRail rows={(sponsored ?? []).slice(0, 6)} width={280} badge={() => tr('hSponsored')} /></Block>
      <Block title={tr('hOpenNow')} more={tr('all')} onMore={() => goSearch(undefined, { today: '1' })} rows={openNow}><SalonRail rows={openNow ?? []} /></Block>
      <Block title={tr('hCampaigns')} more={tr('all')} onMore={() => goSearch()} rows={disc}><SalonRail rows={disc ?? []} badge={(x) => (x.discountPercent ? `-${x.discountPercent}%` : undefined)} /></Block>
      <Block title={tr('recommended')} rows={picks}><SalonRail rows={picks ?? []} /></Block>
      <Block title={tr('topRated')} more={tr('all')} onMore={() => goSearch(undefined, { rated: '1' })} rows={rated} h={248}>
        <RankedList rows={rated ?? []} line={(x) => [x.city, `${x.reviewCount}`].filter(Boolean).join(' · ')} /></Block>
      <Block title={tr('hNew')} more={tr('all')} onMore={() => goSearch()} rows={fresh}><SalonRail rows={fresh ?? []} /></Block>
      {feat?.flag('ilk100_home') && <Ilk100 rows={ilk && keep(ilk)} />}
      <Block title={tr('hTrending')} rows={trending} h={200}><RankedList rows={trending ?? []} line={(x) => (x.weeklyBookings >= PROOF_MIN ? `+${x.weeklyBookings} ${tr('hWeekly')}` : '')} /></Block>
      <Reviews rows={revs} />
      <HomeEnd onAll={() => goSearch()} />
    </ScrollView>
  );
}

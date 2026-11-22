import React, { useCallback, useEffect, useState } from 'react';
import { FlatList, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { Image } from 'expo-image';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '@/theme/ThemeContext';
import { useI18n } from '@/i18n';
import { Icon } from '@/components/Icon';
import { Button, Photo, Ring, Skeleton, AuraBg } from '@/components/ui';
import { SalonCard } from '@/components/SalonCard';
import { api, Look, Salon, StoryRing } from '@/lib/api';
import { getSession, onSession } from '@/lib/session';
import { font, photoShadow } from '@/theme/tokens';

const CATS = [
  { k: 'Saç', c: ['#ece6ff', '#272040'], img: require('../../assets/img/p7755225.jpg'), q: 'hair' },
  { k: 'Dırnaq', c: ['#ffe4ea', '#3a2130'], img: require('../../assets/img/p7755211.jpg'), q: 'nails' },
  { k: 'Kirpik', c: ['#fbecd6', '#342a1d'], img: require('../../assets/img/p7755531.jpg'), q: 'lashes' },
  { k: 'Barber', c: ['#e2f1e9', '#1b3028'], img: require('../../assets/img/p7447142.jpg'), q: 'barber' },
];

function Section({ title, more, children }: { title: string; more?: string; children: React.ReactNode }) {
  const { t } = useTheme();
  return (
    <View style={{ marginTop: 22 }}>
      <View style={{ flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', marginBottom: 12 }}>
        <Text style={{ fontFamily: font.x, fontSize: 20, letterSpacing: -0.2, color: t.ink }}>{title}</Text>
        {more ? <Text onPress={() => router.navigate('/search')} style={{ fontFamily: font.s, fontSize: 13, color: t.vtext }}>{more}</Text> : null}
      </View>
      {children}
    </View>
  );
}
const Rail = ({ rows }: { rows: Salon[] }) => (
  <FlatList horizontal data={rows} keyExtractor={(s) => s.id} renderItem={({ item }) => <SalonCard s={item} />} showsHorizontalScrollIndicator={false}
    ItemSeparatorComponent={() => <View style={{ width: 12 }} />} contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 14 }} style={{ marginHorizontal: -16 }} />
);

export default function Home() {
  const { t } = useTheme(); const { t: tr } = useI18n(); const ins = useSafeAreaInsets();
  const [sess, setSess] = useState(getSession());
  const [stories, setStories] = useState<StoryRing[] | null>(null);
  const [look, setLook] = useState<Look | null | undefined>(undefined);
  const [top, setTop] = useState<Salon[] | null>(null);
  const [camp, setCamp] = useState<Salon[]>([]);
  const [rec, setRec] = useState<Salon[]>([]);
  useEffect(() => onSession(setSess), []);
  useEffect(() => {
    api.stories(sess?.token).then(setStories); api.weeklyTopLook().then(setLook); api.trending(8).then(setTop);
    api.campaigns('discount', 8).then(setCamp);
    if (sess?.token) api.recommendations(sess.token).then(setRec); else setRec([]);
  }, [sess?.token]);
  const goSearch = useCallback((q?: string) => router.navigate(q ? { pathname: '/search', params: { category: q } } as any : '/search'), []);
  const first = sess?.name?.split(' ')[0];
  return (
    <ScrollView style={{ flex: 1, backgroundColor: t.canvas }} contentContainerStyle={{ paddingTop: ins.top, paddingHorizontal: 16, paddingBottom: 120 }} showsVerticalScrollIndicator={false}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingTop: 10, paddingBottom: 14 }}>
        <View style={{ flex: 1 }}>
          <Text style={{ fontFamily: font.s, fontSize: 14, color: t.muted }}>{first ? `${tr('hello')}, ${first}` : tr('hello')}</Text>
          <Text style={{ fontFamily: font.x, fontSize: 28, letterSpacing: -0.8, lineHeight: 32, color: t.ink }}>{tr('today')}</Text>
        </View>
        <Pressable accessibilityLabel="Notifications" onPress={() => (sess ? router.push('/auth' as any) : router.push('/auth' as any))}
          style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: t.surface, alignItems: 'center', justifyContent: 'center', shadowColor: '#1d1730', shadowOpacity: 0.2, shadowRadius: 8, shadowOffset: { width: 0, height: 4 }, elevation: 3 }}>
          <Icon name="bell" size={20} color={t.ink} />
        </Pressable>
      </View>
      <Pressable onPress={() => goSearch()} accessibilityRole="search" style={{ flexDirection: 'row', alignItems: 'center', gap: 10, height: 52, paddingLeft: 16, paddingRight: 6, borderRadius: 999, backgroundColor: t.surface, borderWidth: 1, borderColor: t.line }}>
        <Icon name="search" size={20} color={t.muted} />
        <Text style={{ fontFamily: font.s, fontSize: 15, color: t.muted, flex: 1 }} numberOfLines={1}>{tr('search')}</Text>
        <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: t.violet, alignItems: 'center', justifyContent: 'center' }}><Icon name="sliders" size={20} color="#fff" /></View>
      </Pressable>

      <FlatList horizontal data={stories ?? []} keyExtractor={(s) => s.salonId} showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -16, marginTop: 18 }}
        contentContainerStyle={{ paddingHorizontal: 16, gap: 12 }}
        ListHeaderComponent={<Pressable onPress={() => router.navigate('/looks')} style={{ width: 68, alignItems: 'center', marginRight: 12 }}>
          <Ring uri={undefined}><View style={{ flex: 1, alignSelf: 'stretch', backgroundColor: t.vsoft, alignItems: 'center', justifyContent: 'center' }}><Icon name="spark" size={26} color={t.violet} /></View></Ring>
          <Text style={{ fontFamily: font.s, fontSize: 11.5, color: t.ink, marginTop: 6 }}>{tr('forYou')}</Text></Pressable>}
        renderItem={({ item }) => <Pressable style={{ width: 68, alignItems: 'center' }} onPress={() => router.push({ pathname: '/looks', params: { story: item.salonId } } as any)}>
          <Ring uri={item.coverUrl} name={item.name} seen={item.seenByMe} /><Text numberOfLines={1} style={{ fontFamily: font.s, fontSize: 11.5, color: t.ink, marginTop: 6, maxWidth: 68 }}>{item.name}</Text></Pressable>} />

      {look === undefined ? <Skeleton w="100%" h={262} r={24} style={{ marginTop: 18 }} /> : look ? (
        <Pressable onPress={() => router.navigate('/looks')} style={[{ marginTop: 18, height: 262, borderRadius: 24, overflow: 'hidden' }, photoShadow]}>
          <Photo uri={look.photoUrl} name={look.salonName} w={390} pos="50% 25%" style={StyleSheet.absoluteFillObject} />
          <LinearGradient colors={['rgba(29,23,48,0)', 'rgba(29,23,48,.78)']} locations={[0.35, 1]} style={StyleSheet.absoluteFill} />
          <View style={{ position: 'absolute', top: 14, left: 14, flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 12, paddingVertical: 6, borderRadius: 999, backgroundColor: '#fff', transform: [{ rotate: '-4deg' }] }}>
            <Icon name="fire" size={15} color="#6f52ed" filled /><Text style={{ fontFamily: font.b, fontSize: 12, color: '#1d1730' }}>{tr('lookOfWeek')}</Text>
          </View>
          <View style={{ position: 'absolute', left: 16, right: 16, bottom: 16 }}>
            <Text numberOfLines={1} style={{ fontFamily: font.x, fontSize: 24, letterSpacing: -0.5, lineHeight: 26, color: '#fff' }}>{look.title ?? look.serviceName}</Text>
            <Text numberOfLines={1} style={{ fontFamily: font.s, fontSize: 13, color: 'rgba(255,255,255,.92)', marginTop: 4, marginBottom: 12 }}>{[look.salonName, look.priceFrom != null ? `${look.priceFrom} ${look.currency ?? ''}-dan` : null].filter(Boolean).join(' · ')}</Text>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
              <Button kind="white" size="md" label={tr('wantLook')} onPress={() => router.navigate('/looks')} style={{ height: 44, paddingHorizontal: 18 }} />
              {look.weeklyBookings > 0 && <Text style={{ fontFamily: font.s, fontSize: 12, color: '#fff' }}>+{look.weeklyBookings}</Text>}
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
            <Pressable key={c.k} onPress={() => goSearch(c.q)} style={{ flex: 1, borderRadius: 18, paddingVertical: 10, paddingHorizontal: 6, alignItems: 'center', backgroundColor: t.dark ? c.c[1] : c.c[0] }}>
              <Image source={c.img} style={{ width: 52, height: 52, borderRadius: 26, borderWidth: 3, borderColor: t.dark ? '#14111d' : '#fff', marginBottom: 7 }} contentFit="cover" />
              <Text style={{ fontFamily: font.b, fontSize: 12, color: t.ink }}>{c.k}</Text>
            </Pressable>
          ))}
        </View>
      </View>
      {camp.length > 0 && <Section title="%" more={tr('all')}><Rail rows={camp} /></Section>}
      {top === null ? <View style={{ marginTop: 22 }}><Skeleton w="100%" h={200} r={20} /></View> : top.length > 0 && <Section title={tr('topRated')} more={tr('all')}><Rail rows={top} /></Section>}
      {rec.length > 0 && <Section title={tr('recommended')}><Rail rows={rec} /></Section>}
    </ScrollView>
  );
}

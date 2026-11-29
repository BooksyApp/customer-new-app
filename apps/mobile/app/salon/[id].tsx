import React, { useEffect, useState } from 'react';
import { ScrollView, Platform, Share, StyleSheet, View } from 'react-native';
import Animated, { Extrapolation, interpolate, useAnimatedScrollHandler, useAnimatedStyle, useSharedValue } from 'react-native-reanimated';
import { Pressable } from '@/components/Pressable';
import * as Haptics from 'expo-haptics';
import { Text } from '@/components/Text';
import { router, useLocalSearchParams } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '@/theme/ThemeContext';
import { useI18n } from '@/i18n';
import { font } from '@/theme/tokens';
import { Icon } from '@/components/Icon';
import { Button, Photo, Ring, Skeleton } from '@/components/ui';
import { ServicesTab } from '@/components/salon/ServicesTab';
import { TeamTab } from '@/components/salon/TeamTab';
import { ReviewsTab } from '@/components/salon/ReviewsTab';
import { moderate } from '@/lib/moderation';
import { useLive } from '@/lib/live';
import { AboutTab } from '@/components/salon/AboutTab';
import { GalleryTab } from '@/components/salon/GalleryTab';
import { getSalon, getHours, getHighlights, getGallery, type SalonDetail, type HoursDay, type Highlight, type GalleryItem } from '@/lib/api-salon';
import { prefetchSlots } from '@/lib/api-booking';
import { isInexact } from '@/components/booking-ui';
import { salonUrl } from '@/lib/referral';
import { openSalonChat } from '@/lib/chat-link';
import { myRefCode } from '@/lib/ref-links';
import { favoriteIds, setFavorite } from '@/lib/api-account';
import { getSession, onSession } from '@/lib/session';
import { bakuDow, bakuMinutes, addressLine, duration, money, PROOF_MIN } from '@/lib/format';

type Tab = 'services' | 'team' | 'reviews' | 'about' | 'gallery';
const TABS: { k: Tab; label: string }[] = [
  { k: 'services', label: 'Xidmətlər' }, { k: 'team', label: 'Komanda' }, { k: 'reviews', label: 'Rəylər' }, { k: 'about', label: 'Haqqında' }, { k: 'gallery', label: 'İşlər' },
];
const DAYS = ['MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY', 'SUNDAY'];

/** Round 40px header button with a 44px touch target. */
function CircleBtn({ icon, label, onPress, filled, color }: { icon: string; label: string; onPress: () => void; filled?: boolean; color?: string }) {
  const { t } = useTheme();
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={label} hitSlop={2} style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}>
      <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: t.surface, alignItems: 'center', justifyContent: 'center', boxShadow: `0px 2px 16px rgba(29,23,48,${0.2})` }}>
        <Icon name={icon} size={20} color={color ?? t.ink} filled={filled} />
      </View>
    </Pressable>
  );
}

/** Artifact F05 hero and sheet, then the five tabs F13-F16 (+ İşlər grid), with the sticky book bar. */
export default function SalonPage() {
  const { id: rawId } = useLocalSearchParams<{ id: string }>();
  const id = String(rawId ?? '');
  const { t } = useTheme(); const { t: tr } = useI18n(); const ins = useSafeAreaInsets();
  const [salon, setSalon] = useState<SalonDetail | null | undefined>(undefined);
  const [hours, setHours] = useState<HoursDay[]>([]);
  const [highlights, setHighlights] = useState<Highlight[]>([]);
  const [gallery, setGallery] = useState<GalleryItem[]>([]);
  const [tab, setTab] = useState<Tab>('services');
  const [fav, setFav] = useState(false);
  const [tk, setTk] = useState<string | null>(getSession()?.token ?? null);
  useEffect(() => onSession((s) => setTk(s?.token ?? null)), []);
  useEffect(() => {
    if (!tk) { setFav(false); return; }
    let alive = true;
    favoriteIds(tk).then((ids) => { if (alive) setFav(ids.has(id)); }).catch(() => {});
    return () => { alive = false; };
  }, [tk, id]);
  const toggleFav = () => {
    if (!tk) { router.push('/auth' as any); return; }
    const next = !fav; setFav(next);
    setFavorite(tk, id, next).catch(() => setFav(!next));
  };
  const [attempt, setAttempt] = useState(0);
  const [picked, setPicked] = useState<Record<string, boolean>>({});
  const scrollY = useSharedValue(0);
  const onScroll = useAnimatedScrollHandler((e) => { scrollY.value = e.contentOffset.y; });
  const coverSt = useAnimatedStyle(() => ({ transform: [{ translateY: interpolate(scrollY.value, [-300, 0, 300], [-150, 0, 120], Extrapolation.CLAMP) }, { scale: interpolate(scrollY.value, [-300, 0], [1.9, 1], Extrapolation.CLAMP) }] }));
  const barSt = useAnimatedStyle(() => ({ opacity: interpolate(scrollY.value, [150, 225], [0, 1], Extrapolation.CLAMP), transform: [{ translateY: interpolate(scrollY.value, [150, 225], [-8, 0], Extrapolation.CLAMP) }] }));

  useEffect(() => {
    let alive = true;
    setSalon(undefined);
    getSalon(id).then((s) => { if (alive) setSalon(s); }).catch(() => { if (alive) setSalon(null); });
    getHours(id).then((h) => { if (alive) setHours(h); });
    getHighlights(id).then((h) => { if (alive) setHighlights(h); });
    getGallery(id).then((g) => { if (alive) setGallery(g); });
    return () => { alive = false; };
  }, [id, attempt]);
  // Hiding a review author: the card goes at once (ReviewsTab), then the server's filtered list replaces it (their other reviews too).
  // Any block change that reached the server (hide or unhide a review author, block or unblock a salon), and app foreground: reload,
  // so unhidden reviews come back too. The card itself goes at once through useBlocks() in ReviewsTab.
  const [blockRev, setBlockRev] = useState(0);
  useLive(['feed'], () => setBlockRev((n) => n + 1));
  useEffect(() => {
    if (!blockRev) return;
    let alive = true;
    getSalon(id).then((s) => { if (alive) setSalon(s); }).catch(() => {});
    return () => { alive = false; };
  }, [blockRev]); // eslint-disable-line react-hooks/exhaustive-deps

  if (salon === undefined) {
    return (
      <View style={{ flex: 1, backgroundColor: t.canvas, paddingTop: ins.top + 8, paddingHorizontal: 16 }}>
        <Skeleton w="100%" h={318} r={0} style={{ marginHorizontal: -16 }} />
      </View>
    );
  }
  if (salon === null) {
    return (
      <View style={{ flex: 1, backgroundColor: t.canvas, paddingTop: ins.top + 8, paddingHorizontal: 16 }}>
        <CircleBtn icon="back" label="Geri" onPress={() => { if (router.canGoBack()) router.back(); }} color={t.ink} />
        <View style={{ paddingVertical: 40, alignItems: 'center' }}>
          <Text style={{ fontFamily: font.s, fontSize: 15, color: t.muted, textAlign: 'center' }}>{tr('error')}</Text>
          <Pressable onPress={() => setAttempt((n) => n + 1)} accessibilityRole="button" accessibilityLabel="Yenidən cəhd et" style={{ marginTop: 12, height: 44, paddingHorizontal: 18, justifyContent: 'center' }}>
            <Text style={{ fontFamily: font.b, fontSize: 15, color: t.vtext }}>Yenidən cəhd et</Text>
          </Pressable>
        </View>
      </View>
    );
  }

  const priced = salon.services.filter((s) => s.price > 0);
  const fromPrice = priced.length ? Math.min(...priced.map((s) => s.price)) : null;
  const where = addressLine(salon.address, salon.city);
  const sel = salon.services.filter((x) => picked[x.id]);
  const selTotal = sel.reduce((a, x) => a + (x.price ?? 0), 0); const selMins = sel.reduce((a, x) => a + x.durationMinutes, 0);
  const todayH = hours.find((h) => h.day === DAYS[bakuDow()]);
  const now = bakuMinutes();
  const toMin = (hm: string) => Number(hm.slice(0, 2)) * 60 + Number(hm.slice(3, 5));
  const openUntil = todayH?.enabled && todayH.start && todayH.end && now >= toMin(todayH.start) && now < toMin(todayH.end) ? todayH.end : null;

  return (
    <View style={{ flex: 1, backgroundColor: t.canvas }}>
      <Animated.View style={[StyleSheet.absoluteFill, { height: 318, transformOrigin: 'top' } as any, coverSt]} pointerEvents="none">
        <Photo uri={salon.coverUrl} name={salon.name} category={salon.category} w={390} style={StyleSheet.absoluteFill} pos="50% 35%" />
        <LinearGradient colors={['rgba(0,0,0,.35)', 'rgba(0,0,0,0)']} locations={[0, 0.35]} style={StyleSheet.absoluteFill} />
      </Animated.View>

      <Animated.ScrollView style={{ flex: 1, backgroundColor: 'transparent' }} contentContainerStyle={{ paddingTop: 282, paddingBottom: 150 }} showsVerticalScrollIndicator={false}
        scrollEventThrottle={16} onScroll={onScroll}>
        <View style={{ backgroundColor: t.canvas, borderTopLeftRadius: 24, borderTopRightRadius: 24, paddingHorizontal: 16, minHeight: 600 }}>
          <View style={{ position: 'absolute', top: -40, left: 16 }}>
            <Ring size={72} uri={salon.logoUrl} name={salon.name} />
          </View>
          {openUntil && (
            <View style={{ position: 'absolute', top: 12, right: 16, flexDirection: 'row', alignItems: 'center', gap: 6, height: 28, paddingHorizontal: 10, borderRadius: 999, backgroundColor: t.oksoft }}>
              <View style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: t.ok }} />
              <Text style={{ fontFamily: font.b, fontSize: 12, color: t.ok }}>{`Açıqdır, ${openUntil}-dək`}</Text>
            </View>
          )}
          <Text numberOfLines={3} style={{ paddingTop: 44, fontFamily: font.x, fontSize: 28, letterSpacing: -0.8, lineHeight: 31, color: t.ink }}>{salon.name}</Text>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 6, flexWrap: 'wrap' }}>
            {salon.ratingAverage != null && (
              <>
                <Icon name="star" size={15} color={t.star} filled />
                <Text style={{ fontFamily: font.b, fontSize: 13.5, color: t.ink }}>{salon.ratingAverage.toFixed(1).replace('.', ',')}</Text>
              </>
            )}
            {salon.ratingAverage != null && <Text style={{ fontFamily: font.s, fontSize: 13.5, color: t.muted }}>{`${salon.reviewCount} rəy`}</Text>}
          </View>
          {!!where && (
            <Pressable onPress={() => setTab('about')} accessibilityRole="button" accessibilityLabel={where} style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 6, marginTop: 6 }}>
              <View style={{ marginTop: 2 }}><Icon name="pin" size={14} color={t.muted} /></View>
              <Text numberOfLines={2} ellipsizeMode="tail" style={{ flex: 1, minWidth: 0, fontFamily: font.s, fontSize: 13.5, lineHeight: 19, color: t.muted }}>{where}</Text>
            </Pressable>
          )}
          {salon.weekBookings >= PROOF_MIN && (
            <View style={{ marginTop: 10, flexDirection: 'row', alignItems: 'center', gap: 7, alignSelf: 'flex-start', height: 28, paddingHorizontal: 12, borderRadius: 999, backgroundColor: t.gsoft }}>
              <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: t.guava }} />
              <Text style={{ fontFamily: font.x, fontSize: 12.5, color: t.gink }}>{`Bu həftə ${salon.weekBookings} nəfər yazılıb`}</Text>
            </View>
          )}

          {highlights.length > 0 && (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -16, marginTop: 16 }} contentContainerStyle={{ gap: 12, paddingHorizontal: 16 }}>
              {highlights.map((h) => (
                <View key={h.id} style={{ width: 62, alignItems: 'center' }}>
                  <Ring size={56} uri={h.coverUrl} name={h.title} />
                  <Text numberOfLines={1} style={{ fontFamily: font.s, fontSize: 11.5, color: t.ink, marginTop: 6, maxWidth: 62 }}>{h.title}</Text>
                </View>
              ))}
            </ScrollView>
          )}

          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -16, marginTop: 16 }} contentContainerStyle={{ gap: 22, paddingHorizontal: 16, borderBottomWidth: 1, borderBottomColor: t.line }}>
            {TABS.map((x) => {
              const on = tab === x.k;
              return (
                <Pressable key={x.k} onPress={() => setTab(x.k)} accessibilityRole="tab" accessibilityState={{ selected: on }} style={{ paddingBottom: 10, marginBottom: -1, borderBottomWidth: on ? 2 : 0, borderBottomColor: t.ink }}>
                  <Text style={{ fontFamily: font.s, fontSize: 14.5, color: on ? t.ink : t.muted }}>{x.label}</Text>
                </Pressable>
              );
            })}
          </ScrollView>

          {tab === 'services' && <ServicesTab services={salon.services} staff={salon.staff} currency={salon.currency} picked={picked}
            onToggle={(sid) => setPicked((p) => ({ ...p, [sid]: !p[sid] }))} />}
          {tab === 'team' && <TeamTab staff={salon.staff} />}
          {tab === 'reviews' && <ReviewsTab reviews={salon.reviews} salonName={salon.name} ratingAverage={salon.ratingAverage} reviewCount={salon.reviewCount} />}
          {tab === 'about' && <AboutTab salon={salon} hours={hours} />}
          {tab === 'gallery' && <GalleryTab items={gallery} name={salon.name} onOpen={(i) => router.push({ pathname: '/salon/[id]/gallery', params: { id: salon.id, index: String(i) } } as any)} />}
        </View>
      </Animated.ScrollView>

      <Animated.View pointerEvents="none" style={[{ position: 'absolute', top: 0, left: 0, right: 0, height: ins.top + 56, backgroundColor: t.canvas, borderBottomWidth: 1, borderBottomColor: t.line, justifyContent: 'flex-end' }, barSt]}>
        <View style={{ height: 52, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 112, gap: 8 }}>
          <Text numberOfLines={1} style={{ fontFamily: font.x, fontSize: 17, letterSpacing: -0.3, color: t.ink, flexShrink: 1, minWidth: 0 }}>{salon.name}</Text>
          {salon.ratingAverage != null && <><Icon name="star" size={13} color={t.star} filled /><Text style={{ fontFamily: font.b, fontSize: 13, color: t.ink }}>{salon.ratingAverage.toFixed(1).replace('.', ',')}</Text></>}
        </View>
      </Animated.View>
      <View style={{ position: 'absolute', top: ins.top + 4, left: 16, right: 16, flexDirection: 'row', justifyContent: 'space-between' }}>
        <CircleBtn icon="back" label="Geri" onPress={() => { if (router.canGoBack()) router.back(); }} />
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <CircleBtn icon="share" label="Paylaş" onPress={async () => { const c = await myRefCode(); Share.share({ message: `${salon.name}-ni booqi-də gör: ${salonUrl(id, c)}` }).catch(() => {}); }} />
          <CircleBtn icon="heart" label="Sevimli" filled={fav} color={fav ? t.guava : t.ink} onPress={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {}); toggleFav(); }} />
          <CircleBtn icon="dots" label="Şikayət et" onPress={() => moderate({ type: 'SALON', id: salon.id, salonId: salon.id, salonName: salon.name })} />
        </View>
      </View>


      <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0, paddingTop: 12, paddingBottom: Math.max(ins.bottom, 12), paddingHorizontal: 16, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', backgroundColor: Platform.OS === 'android' ? (t.dark ? '#14111d' : '#fbf7f2') : t.tabBg, borderTopWidth: 1, borderTopColor: t.line }}>
        <View>
          {sel.length > 0 ? (
            <>
              <Text style={{ fontFamily: font.s, fontSize: 12.5, color: t.muted }}>{`${sel.length} xidmət · ${duration(selMins)}`}</Text>
              <Text style={{ fontFamily: font.x, fontSize: 19, color: t.ink }}>{`${money(selTotal, salon.currency)}${isInexact(sel) ? '-dan' : ''}`}</Text>
            </>
          ) : (
            <>
              <Text style={{ fontFamily: font.s, fontSize: 12.5, color: t.muted }}>{salon.name}</Text>
              {fromPrice != null && <Text style={{ fontFamily: font.x, fontSize: 19, color: t.ink }}>{`${money(fromPrice, salon.currency)}-dan`}</Text>}
            </>
          )}
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <Pressable onPress={() => openSalonChat(salon.id)} accessibilityRole="button" accessibilityLabel="Salona yaz" style={{ width: 52, height: 52, borderRadius: 26, alignItems: 'center', justifyContent: 'center', backgroundColor: t.surface, borderWidth: 1, borderColor: t.line }}>
          <Icon name="chat" size={22} color={t.vtext} />
        </Pressable>
        <Button label="Vaxt seç" size="lg" disabled={!salon.onlineBookingEnabled} onPress={() => {
          // With services picked, go straight to master / time (the time step seeds the basket); Back returns here.
          const svc = sel.map((x) => x.id);
          if (svc.length) prefetchSlots(salon.id, svc);
          router.push((svc.length ? `/book/${salon.id}/time?serviceIds=${svc.join(',')}` : `/book/${salon.id}`) as any);
        }} />
        </View>
      </View>
    </View>
  );
}

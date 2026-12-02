import React, { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BackHandler, FlatList, Platform, ScrollView, Share, StyleSheet, View, useWindowDimensions } from 'react-native';
import { Image } from 'expo-image';
import { FlashList } from '@shopify/flash-list';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { SharedValue, interpolate, Extrapolation, runOnJS, useAnimatedScrollHandler, useAnimatedStyle, useSharedValue, withDelay, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import { router } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import * as Haptics from 'expo-haptics';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Pressable } from '@/components/Pressable';
import { Text } from '@/components/Text';
import { Icon } from '@/components/Icon';
import { PhotoFallback } from '@/components/PhotoFallback';
import { EmptyState } from '@/components/EmptyState';
import { useI18n } from '@/i18n';
import { api, Look, Salon, StoryRing, thumb } from '@/lib/api';
import { getSession } from '@/lib/session';
import { blockedNow, moderate, useBlocks } from '@/lib/moderation';
import { onInvalidate } from '@/lib/live';
import { font } from '@/theme/tokens';

const MODES = ['forYou', 'nearby', 'trend'] as const;
const SEGS = ['stSeg1', 'stSeg2', 'stSeg3'];
const shadow = { textShadowColor: 'rgba(0,0,0,.35)', textShadowRadius: 6, textShadowOffset: { width: 0, height: 1 } } as const;

const PAGE = 24;
const VIEWABILITY = { itemVisiblePercentThreshold: 60, minimumViewTime: 40 } as const; // stable object: FlashList needs it
import { dockTop } from '@/lib/dock';
import { PROOF_MIN, money } from '@/lib/format';
import { fmtPrice } from '@/components/booking-ui';
const AnimatedFlashList: any = Animated.createAnimatedComponent(FlashList as any);

type Rx = { liked: boolean; saved: boolean };
type RowProps = { look: Look; h: number; index: number; active: boolean; near: boolean; sy: SharedValue<number>; rx: Rx; onLike: (l: Look, on?: boolean) => void; onSave: (l: Look) => void; tr: (k: string) => string };

/** Instagram-style double-tap heart: pops in with a spring at the tap point, floats up and fades. */
function Burst({ x, y, k }: { x: number; y: number; k: number }) {
  const sc = useSharedValue(0); const op = useSharedValue(0);
  useEffect(() => {
    if (!k) return;
    sc.value = 0.4; op.value = 1;
    sc.value = withSequence(withSpring(1.25, { damping: 9, stiffness: 260 }), withDelay(260, withTiming(1.5, { duration: 260 })));
    op.value = withDelay(420, withTiming(0, { duration: 260 }));
  }, [k, sc, op]);
  const st = useAnimatedStyle(() => ({ opacity: op.value, transform: [{ scale: sc.value }, { rotate: '-8deg' }] }));
  return <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: x - 48, top: y - 48 }, st]}><Icon name="heart" size={96} color="#ff5c82" filled /></Animated.View>;
}

const Row = memo(function Row({ look, h, index, active, near, sy, rx, onLike, onSave, tr }: RowProps) {
  const { lang } = useI18n();
  const [burst, setBurst] = useState({ x: 0, y: 0, k: 0 });
  const [bad, setBad] = useState(false);
  const clean = useSharedValue(0);
  const heart = useCallback((x: number, y: number) => { setBurst((b) => ({ x, y, k: b.k + 1 })); onLike(look, true); }, [look, onLike]);
  // Double tap = heart, single tap = hide/show the info block. Exclusive, and both are Taps, so the list's pan is never blocked.
  const gesture = useMemo(() => {
    const dbl = Gesture.Tap().numberOfTaps(2).maxDelay(250).onEnd((e, ok) => { if (ok) runOnJS(heart)(e.x, e.y); });
    const one = Gesture.Tap().numberOfTaps(1).maxDuration(250).onEnd((_e, ok) => { if (ok) clean.value = withTiming(clean.value ? 0 : 1, { duration: 180 }); });
    return Gesture.Exclusive(dbl, one);
  }, [heart, clean]);
  const lift = dockTop(useSafeAreaInsets().bottom);
  const pulse = useSharedValue(1);
  const pst = useAnimatedStyle(() => ({ transform: [{ scale: pulse.value }] }));
  // scroll-linked effects live on the UI thread: gentle parallax on the photo, content fades while the row leaves
  const photoSt = useAnimatedStyle(() => {
    const d = sy.value - index * h;
    return { transform: [{ translateY: interpolate(d, [-h, h], [-h * 0.07, h * 0.07], Extrapolation.CLAMP) }, { scale: 1.1 }] };
  });
  const uiSt = useAnimatedStyle(() => ({ opacity: interpolate(Math.abs(sy.value - index * h), [0, h * 0.55], [1, 0], Extrapolation.CLAMP) }));
  const infoSt = useAnimatedStyle(() => ({ opacity: 1 - clean.value }));
  const like = () => { pulse.value = withSequence(withSpring(1.3, { damping: 8, stiffness: 400 }), withSpring(1)); onLike(look); };
  const save = () => onSave(look);
  const meta = [look.serviceName, look.staffName].filter(Boolean) as string[];
  const price = [look.serviceName ?? look.title, look.priceFrom != null ? fmtPrice(look.priceFrom, 'FROM', null, lang, look.currency) : null].filter(Boolean).join(' · ');
  const want = () => router.push({ pathname: '/book/[salonId]', params: { salonId: look.salonId, look: look.id, lookTitle: look.title ?? look.serviceName ?? '', lookPhoto: look.photoUrl } } as any);
  const salon = () => router.push({ pathname: '/salon/[id]', params: { id: look.salonId } } as any);
  const uri = thumb(look.photoUrl, 800);
  return (
    <View style={{ height: h, backgroundColor: '#0f081e', overflow: 'hidden' }}>
      <GestureDetector gesture={gesture}>
        <View style={StyleSheet.absoluteFill} collapsable={false}>
          <Animated.View style={[StyleSheet.absoluteFill, photoSt]}>
            {!uri || bad ? <PhotoFallback name={look.salonName} /> : (
              <Image source={{ uri }} style={StyleSheet.absoluteFill} contentFit="cover" contentPosition={{ left: '45%', top: '30%' }} cachePolicy="memory-disk"
                priority={active ? 'high' : 'normal'} recyclingKey={look.id} transition={0} onError={() => setBad(true)} />
            )}
          </Animated.View>
          <LinearGradient pointerEvents="none" colors={['rgba(15,8,30,0)', 'rgba(15,8,30,.78)', 'rgba(15,8,30,.94)']} locations={[0, 0.45, 1]} style={{ position: 'absolute', bottom: 0, left: 0, right: 0, height: 420 }} />
          {near && <Burst {...burst} />}
        </View>
      </GestureDetector>

      <Animated.View style={[StyleSheet.absoluteFill, uiSt]} pointerEvents="box-none" renderToHardwareTextureAndroid>
        <View style={{ position: 'absolute', right: 12, bottom: 218 + lift, alignItems: 'center', gap: 18 }}>
          <Pressable onPress={salon} accessibilityLabel={look.salonName} style={{ width: 46, height: 46 }}>
            <View style={{ width: 46, height: 46, borderRadius: 23, borderWidth: 2, borderColor: '#fff', overflow: 'hidden' }}><PhotoFallback name={look.salonName} compact /></View>
            <View style={{ position: 'absolute', bottom: -8, left: 13, width: 20, height: 20, borderRadius: 10, backgroundColor: '#e83e63', alignItems: 'center', justifyContent: 'center' }}><Icon name="plus" size={13} color="#fff" /></View>
          </Pressable>
          <Pressable onPress={like} noScale accessibilityLabel="Like" accessibilityState={{ selected: rx.liked }} style={{ alignItems: 'center', marginTop: 6 }}>
            <Animated.View style={pst}><Icon name="heart" size={30} color={rx.liked ? '#ff5c82' : '#fff'} filled={rx.liked} /></Animated.View>
          </Pressable>
          <Pressable onPress={save} accessibilityLabel={tr('saveLbl')} accessibilityState={{ selected: rx.saved }} style={{ alignItems: 'center' }}>
            <Icon name="bookmark" size={30} color="#fff" filled={rx.saved} /><Text style={[{ fontFamily: font.s, fontSize: 11.5, color: '#fff', marginTop: 2 }, shadow]}>{tr('saveLbl')}</Text>
          </Pressable>
          <Pressable onPress={() => Share.share({ message: `${look.title ?? look.salonName} · ${look.salonName}` }).catch(() => {})} accessibilityLabel={tr('sendLbl')} style={{ alignItems: 'center' }}>
            <Icon name="send" size={30} color="#fff" /><Text style={[{ fontFamily: font.s, fontSize: 11.5, color: '#fff', marginTop: 2 }, shadow]}>{tr('sendLbl')}</Text>
          </Pressable>
          {/* Guideline 1.2: report the post or block the salon that posted it */}
          <Pressable onPress={() => moderate({ type: 'LOOK', id: look.id, salonId: look.salonId, salonName: look.salonName })} accessibilityRole="button" accessibilityLabel={tr('mdReport')} style={{ alignItems: 'center' }}>
            <Icon name="dots" size={28} color="#fff" />
          </Pressable>
        </View>

        <Animated.View style={[{ position: 'absolute', left: 16, right: 76, bottom: 96 + lift }, infoSt]} pointerEvents="box-none">
          {meta.length > 0 && <View style={{ flexDirection: 'row', gap: 6, marginBottom: 10 }}>{meta.map((m) => <View key={m} style={{ height: 24, paddingHorizontal: 10, borderRadius: 12, backgroundColor: 'rgba(255,255,255,.18)', justifyContent: 'center' }}><Text style={{ fontFamily: font.s, fontSize: 11.5, color: '#fff' }}>{m}</Text></View>)}</View>}
          <Text numberOfLines={2} style={{ fontFamily: font.x, fontSize: 28, letterSpacing: -0.85, lineHeight: 30, color: '#fff' }}>{look.title ?? look.serviceName}</Text>
          <Pressable onPress={salon} style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 10 }}>
            <View style={{ width: 26, height: 26, borderRadius: 13, borderWidth: 1.5, borderColor: '#fff', overflow: 'hidden' }}><PhotoFallback name={look.salonName} compact /></View>
            <Text numberOfLines={1} style={{ fontFamily: font.s, fontSize: 13.5, color: '#fff', flexShrink: 1 }}>{look.salonName}</Text>
          </Pressable>
          {!!price && <Text numberOfLines={1} style={{ marginTop: 6, fontFamily: font.s, fontSize: 13, color: 'rgba(255,255,255,.9)' }}>{price}</Text>}
        </Animated.View>
        {look.weeklyBookings >= PROOF_MIN && (
          <Animated.View style={[{ position: 'absolute', left: 16, bottom: 62 + lift, height: 28, paddingHorizontal: 12, borderRadius: 14, backgroundColor: 'rgba(255,255,255,.16)', flexDirection: 'row', alignItems: 'center', gap: 7 }, infoSt]} pointerEvents="none">
            <View style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: '#ff7a98' }} />
            <Text style={{ fontFamily: font.s, fontSize: 12, color: '#fff' }}>{tr('proofWeek').replace('{n}', String(look.weeklyBookings))}</Text>
          </Animated.View>
        )}
        <View style={{ position: 'absolute', left: 16, right: 16, bottom: 10 + lift, flexDirection: 'row', gap: 10 }}>
          <Pressable onPress={want} accessibilityRole="button" style={{ flex: 1, height: 50, borderRadius: 25, backgroundColor: '#6f52ed', alignItems: 'center', justifyContent: 'center', boxShadow: '0 10px 24px -8px rgba(91,63,214,.6)' } as any}>
            <Text style={{ fontFamily: font.b, fontSize: 16, color: '#fff' }}>{tr('wantLook')}</Text>
          </Pressable>
          <Pressable onPress={salon} accessibilityLabel={look.salonName} style={{ width: 50, height: 50, borderRadius: 25, backgroundColor: 'rgba(255,255,255,.2)', alignItems: 'center', justifyContent: 'center' }}><Icon name="chev" size={22} color="#fff" /></Pressable>
        </View>
      </Animated.View>
    </View>
  );
}, (a, b) => a.look === b.look && a.h === b.h && a.index === b.index && a.active === b.active && a.near === b.near && a.rx.liked === b.rx.liked && a.rx.saved === b.rx.saved && a.tr === b.tr && a.onLike === b.onLike && a.onSave === b.onSave && a.sy === b.sy);

/** One progress dot: scale/opacity follow the live scroll position on the UI thread. */
function Dot({ i, sy, h }: { i: number; sy: SharedValue<number>; h: number }) {
  const st = useAnimatedStyle(() => { const k = 1 - Math.min(1, Math.abs(sy.value / h - i)); return { opacity: 0.4 + 0.6 * k, transform: [{ scaleY: 1 + 3 * k }] }; });
  return <Animated.View style={[{ width: 3, height: 6, borderRadius: 2, backgroundColor: '#fff' }, st]} />;
}

function Msg({ icon, title, sub, cta, onPress, top }: { icon: 'search' | 'heart'; title: string; sub: string; cta: string; onPress: () => void; top: number }) {
  return (
    <View style={[StyleSheet.absoluteFill, { alignItems: 'center', justifyContent: 'center', paddingHorizontal: 36, paddingTop: top, backgroundColor: '#0f081e' }]}>
      <View style={{ width: 72, height: 72, borderRadius: 36, backgroundColor: 'rgba(160,138,255,.16)', alignItems: 'center', justifyContent: 'center' }}><Icon name={icon} size={30} color="#d9cffd" /></View>
      <Text style={{ fontFamily: font.x, fontSize: 22, letterSpacing: -0.5, color: '#fff', marginTop: 18, textAlign: 'center' }}>{title}</Text>
      <Text style={{ fontFamily: font.m, fontSize: 14, lineHeight: 20, color: 'rgba(255,255,255,.7)', marginTop: 8, textAlign: 'center' }}>{sub}</Text>
      <Pressable onPress={onPress} accessibilityRole="button" style={{ marginTop: 22, height: 48, paddingHorizontal: 26, borderRadius: 24, backgroundColor: '#6f52ed', alignItems: 'center', justifyContent: 'center' }}><Text style={{ fontFamily: font.b, fontSize: 15, color: '#fff' }}>{cta}</Text></Pressable>
    </View>
  );
}

/** Empty feed: the message plus real salons (showcase, else trending) so the tab is never bare. */
function EmptyFeed({ top, tr }: { top: number; tr: (k: string) => string }) {
  const ins = useSafeAreaInsets(); const [salons, setSalons] = useState<Salon[]>([]);
  useEffect(() => { let live = true; api.showcase(8).then((r) => (r.length ? r : api.trending(8))).then((r) => live && setSalons(r)).catch(() => {}); return () => { live = false; }; }, []);
  const blocked = useBlocks().salons;
  const cards = salons.filter((x) => (x.coverImageUrl || x.photos[0]) && !blocked.has(x.id)).slice(0, 8);
  return (
    <ScrollView style={[StyleSheet.absoluteFill, { backgroundColor: '#0f081e' }]} showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingTop: top + 52, paddingBottom: dockTop(ins.bottom) + 24, paddingHorizontal: 16 }}>
      <EmptyState dark icon="heart" title={tr('noLooks')} text={tr('lkEmptySub')} cta={tr('lkDiscover')} onCta={() => router.navigate('/search')} style={{ paddingTop: 12, paddingBottom: 28 }} />
      {cards.length > 0 && (
        <>
          <Text style={{ fontFamily: font.x, fontSize: 19, letterSpacing: -0.4, color: '#fff', marginBottom: 12 }}>{tr('lkInspo')}</Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
            {cards.map((x, i) => (
              <Pressable key={x.id} onPress={() => router.push({ pathname: '/salon/[id]', params: { id: x.id } } as any)} accessibilityRole="button" accessibilityLabel={x.name} noScale style={{ width: cards.length === 1 ? '100%' : '48.5%', height: cards.length === 1 ? 220 : i % 3 === 0 ? 250 : 200, borderRadius: 18, overflow: 'hidden', backgroundColor: '#1d1730' }}>
                <Image source={{ uri: thumb(x.photos[0] ?? x.coverImageUrl, 480)! }} style={StyleSheet.absoluteFill} contentFit="cover" cachePolicy="memory-disk" />
                <LinearGradient pointerEvents="none" colors={['rgba(15,8,30,0)', 'rgba(15,8,30,.85)']} locations={[0.4, 1]} style={StyleSheet.absoluteFill} />
                <View style={{ position: 'absolute', left: 10, right: 10, bottom: 10 }}>
                  <Text numberOfLines={1} style={{ fontFamily: font.b, fontSize: 14, color: '#fff' }}>{x.name}</Text>
                  {x.city ? <Text numberOfLines={1} style={{ fontFamily: font.s, fontSize: 12, color: 'rgba(255,255,255,.8)', marginTop: 1 }}>{x.city}</Text> : null}
                  {x.minPrice != null ? <Text numberOfLines={1} style={{ fontFamily: font.s, fontSize: 12, color: '#d9cffd', marginTop: 2 }}>{tr('lkMinPrice').replace('{p}', money(x.minPrice, x.currency))}</Text> : null}
                </View>
              </Pressable>
            ))}
          </View>
        </>
      )}
    </ScrollView>
  );
}

export default function Looks() {
  const { t: tr } = useI18n(); const ins = useSafeAreaInsets(); const { height: winH, width: winW } = useWindowDimensions();
  const itemH = Math.max(1, Math.round(winH)); // full-bleed: the floating dock sits over the photo (F62), overlays are lifted by dockTop()
  const top = ins.top + 8;
  const [mode, setMode] = useState(0);
  const [rows, setRows] = useState<Look[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [err, setErr] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [active, setActive] = useState(0);
  const [openAt, setOpenAt] = useState<number | null>(null); // null = the grid, a number = the full-screen feed starting at that look
  const [stories, setStories] = useState<StoryRing[]>([]);
  const [rx, setRx] = useState<Record<string, Rx>>({});
  const rxRef = useRef(rx); rxRef.current = rx;
  const rowsRef = useRef<Look[]>([]); rowsRef.current = rows;
  const activeRef = useRef(0); const modeRef = useRef(0); const req = useRef(0);
  const more = useRef({ busy: false, can: true });
  const list = useRef<any>(null);
  const sy = useSharedValue(0); const fade = useSharedValue(1);
  // A salon blocked from any screen leaves the grid, the open feed and the stories rail at once; the server drops it on the next load.
  const blocks = useBlocks();
  useEffect(() => {
    if (!blocks.salons.size) return;
    setRows((c) => { const n = c.filter((l) => !blocks.salons.has(l.salonId)); if (n.length === c.length) return c; rowsRef.current = n; if (!n.length) setOpenAt(null); return n; });
    setStories((c) => c.filter((s) => !blocks.salons.has(s.salonId)));
  }, [blocks]);

  const merge = useCallback((r: Look[]) => setRx((c) => { const n = { ...c }; r.forEach((l) => { if (!n[l.id]) n[l.id] = { liked: false, saved: l.savedByMe }; }); return n; }), []);
  const toTop = useCallback(() => { list.current?.scrollToOffset?.({ offset: 0, animated: false }); sy.value = 0; activeRef.current = 0; setActive(0); }, [sy]);

  /** kind: init (first paint), switch (segment crossfade, no flash), refresh (pull-to-refresh). Stale responses are dropped. */
  const fetchFresh = useCallback((m: number, kind: 'init' | 'switch' | 'refresh' | 'quiet') => {
    const id = ++req.current;
    if (kind === 'switch') fade.value = withTiming(0, { duration: 120 });
    if (kind === 'refresh') setRefreshing(true);
    if (kind !== 'refresh' && rowsRef.current.length === 0) setLoaded(false);
    more.current = { busy: false, can: true };
    const wait = kind === 'switch' ? new Promise((r) => setTimeout(r, 130)) : Promise.resolve();
    Promise.all([api.looks(MODES[m], PAGE, true), wait]).then(([r]) => {
      if (id !== req.current) return;
      setRows(r); rowsRef.current = r; merge(r); setErr(false); more.current.can = r.length >= PAGE;
      if (kind !== 'refresh' && kind !== 'quiet') toTop();
      fade.value = withTiming(1, { duration: 180 });
    }).catch(() => { if (id === req.current) { setErr(true); fade.value = withTiming(1, { duration: 180 }); } })
      .finally(() => { if (id === req.current) { setLoaded(true); setRefreshing(false); } });
  }, [fade, merge, toTop]);

  useEffect(() => { fetchFresh(0, 'init'); api.stories(getSession()?.token).then((r) => setStories(r.filter((x) => x.items.length))).catch(() => {}); }, [fetchFresh]);
  // After a block or unblock (from any screen) has reached the server, its filtered feed replaces the local one, so an unblocked
  // salon's looks and stories come back without a restart. Quiet: no spinner, no jump to the top.
  useEffect(() => onInvalidate((t) => {
    if (!t.has('blocks')) return;
    fetchFresh(modeRef.current, 'quiet');
    api.stories(getSession()?.token).then((r) => setStories(r.filter((x) => x.items.length && !blockedNow().salons.has(x.salonId)))).catch(() => {});
  }), [fetchFresh]);
  const pick = useCallback((i: number) => {
    if (i === modeRef.current) { list.current?.scrollToOffset?.({ offset: 0, animated: true }); return; }
    modeRef.current = i; setMode(i); fetchFresh(i, 'switch');
  }, [fetchFresh]);

  // infinite scroll: the API only takes a limit, so ask for a bigger page and append the unseen ids (keys are stable, so no jump)
  const loadMore = useCallback(() => {
    const m = more.current; const cur = rowsRef.current;
    if (m.busy || !m.can || cur.length === 0) return;
    m.busy = true; const id = req.current;
    api.looks(MODES[modeRef.current], cur.length + PAGE, true).then((r) => {
      if (id !== req.current) return;
      const seen = new Set(rowsRef.current.map((l) => l.id)); const add = r.filter((l) => !seen.has(l.id));
      if (!add.length) { m.can = false; return; }
      merge(add); setRows((c) => { const n = [...c, ...add]; rowsRef.current = n; return n; });
    }).catch(() => {}).finally(() => { m.busy = false; });
  }, [merge]);

  const landed = useCallback((i: number) => {
    const n = Math.max(0, Math.min(rowsRef.current.length - 1, i));
    if (n !== activeRef.current) { activeRef.current = n; setActive(n); Haptics.selectionAsync().catch(() => {}); }
    if (n >= rowsRef.current.length - 4) loadMore();
  }, [loadMore]);

  const onScroll = useAnimatedScrollHandler({
    onScroll: (e) => { sy.value = e.contentOffset.y; },
    onMomentumEnd: (e) => { runOnJS(landed)(Math.round(e.contentOffset.y / itemH)); },
  }, [itemH]);

  // prefetch the next two photos as soon as a look is >=60% visible (stable callback + stable config)
  const onViewable = useRef(({ viewableItems }: { viewableItems: { index: number | null }[] }) => {
    const i = viewableItems.reduce((a, v) => Math.max(a, v.index ?? -1), -1); if (i < 0) return;
    const urls = rowsRef.current.slice(i + 1, i + 3).map((l) => thumb(l.photoUrl, 800)).filter(Boolean) as string[];
    if (urls.length) Image.prefetch(urls, 'memory-disk').catch(() => {});
  }).current;

  const react = useCallback((l: Look, kind: 'like' | 'save', force?: boolean) => {
    const tok = getSession()?.token;
    if (!tok) { router.push('/auth' as any); return; }
    const cur = rxRef.current[l.id] ?? { liked: false, saved: false };
    const key = kind === 'like' ? 'liked' : 'saved';
    const on = force ?? !cur[key];
    if (kind === 'like' && force && cur.liked) { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {}); return; }
    Haptics.impactAsync(on ? Haptics.ImpactFeedbackStyle.Medium : Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    setRx((c) => ({ ...c, [l.id]: { ...(c[l.id] ?? cur), [key]: on } }));
    api.lookReact(tok, l.id, kind, on).catch(() => setRx((c) => ({ ...c, [l.id]: { ...(c[l.id] ?? cur), [key]: !on } })));
  }, []);
  const onLike = useCallback((l: Look, on?: boolean) => react(l, 'like', on), [react]);
  const onSave = useCallback((l: Look) => react(l, 'save'), [react]);

  const renderItem = useCallback(({ item, index }: { item: Look; index: number }) => (
    <Row look={item} h={itemH} index={index} active={index === active} near={Math.abs(index - active) <= 1} sy={sy} rx={rx[item.id] ?? { liked: false, saved: item.savedByMe }} onLike={onLike} onSave={onSave} tr={tr} />
  ), [itemH, active, sy, rx, onLike, onSave, tr]);
  const listSt = useAnimatedStyle(() => ({ opacity: fade.value }));
  const openLook = useCallback((i: number) => { sy.value = i * itemH; activeRef.current = i; setActive(i); setOpenAt(i); }, [sy, itemH]);
  const closeFeed = useCallback(() => setOpenAt(null), []);
  useEffect(() => {
    if (openAt == null || Platform.OS !== 'android') return;
    const h = BackHandler.addEventListener('hardwareBackPress', () => { setOpenAt(null); return true; });
    return () => h.remove();
  }, [openAt]);
  const empty = loaded && rows.length === 0;
  const dotBase = Math.max(0, Math.min(active - 2, rows.length - 5));
  const dots = rows.length > 1 ? Array.from({ length: Math.min(5, rows.length) }, (_, k) => dotBase + k) : [];

  const GAP = 2; const tileW = Math.floor((winW - GAP * 2) / 3); const tileH = Math.round(tileW * 1.25);
  const tile = useCallback(({ item, index }: { item: Look; index: number }) => (
    <Pressable onPress={() => openLook(index)} noScale accessibilityRole="imagebutton" accessibilityLabel={[item.title, item.salonName].filter(Boolean).join(' · ')}
      style={{ width: tileW, height: tileH, marginBottom: GAP, marginRight: index % 3 === 2 ? 0 : GAP, backgroundColor: '#1d1730', overflow: 'hidden' }}>
      <Image source={{ uri: thumb(item.photoUrl, 400)! }} style={StyleSheet.absoluteFill} contentFit="cover" cachePolicy="memory-disk" recyclingKey={item.id} transition={120} />
      {item.likeCount > 0 && (
        <View style={{ position: 'absolute', left: 6, bottom: 6, flexDirection: 'row', alignItems: 'center', gap: 4 }}>
          <Icon name="heart" size={14} color="#fff" filled /><Text style={[{ fontFamily: font.b, fontSize: 12, color: '#fff' }, shadow]}>{item.likeCount}</Text>
        </View>
      )}
    </Pressable>
  ), [openLook, tileW, tileH]);
  const storyRow = stories.length > 0 ? (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 14, gap: 12, alignItems: 'center', paddingVertical: 10 }} nestedScrollEnabled>
      {stories.map((s) => (
        <Pressable key={s.salonId} noScale accessibilityLabel={s.name} onPress={() => router.push({ pathname: '/story', params: { salonId: s.salonId } } as any)} style={{ alignItems: 'center', width: 64 }}>
          <LinearGradient colors={s.seenByMe ? ['rgba(255,255,255,.45)', 'rgba(255,255,255,.45)'] : ['#ff7aa2', '#6f52ed']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ width: 60, height: 60, borderRadius: 30, padding: 2.5, alignItems: 'center', justifyContent: 'center' }}>
            <View style={{ width: 55, height: 55, borderRadius: 28, borderWidth: 2.5, borderColor: '#0f081e', overflow: 'hidden' }}>
              {s.coverUrl ? <Image source={{ uri: thumb(s.coverUrl, 140)! }} style={StyleSheet.absoluteFill} contentFit="cover" cachePolicy="memory-disk" /> : <PhotoFallback name={s.name} compact />}
            </View>
          </LinearGradient>
          <Text numberOfLines={1} style={{ fontFamily: font.s, fontSize: 11.5, color: 'rgba(255,255,255,.85)', marginTop: 5 }}>{s.name}</Text>
        </Pressable>
      ))}
    </ScrollView>
  ) : null;

  return (
    <View style={{ flex: 1, backgroundColor: '#0f081e', paddingBottom: 0 }}>
      {/* the grid: Instagram-style 3 columns, always mounted so closing the feed lands back on the same spot */}
      {!empty && !err && (
        <FlatList
          data={rows}
          keyExtractor={(l) => l.id}
          numColumns={3}
          renderItem={tile}
          ListHeaderComponent={storyRow}
          showsVerticalScrollIndicator={false}
          onEndReached={loadMore}
          onEndReachedThreshold={1.2}
          refreshing={refreshing}
          onRefresh={() => fetchFresh(modeRef.current, 'refresh')}
          progressViewOffset={top + 40}
          initialNumToRender={15}
          windowSize={7}
          contentContainerStyle={{ paddingTop: top + 44, paddingBottom: dockTop(ins.bottom) + 24 }}
        />
      )}
      {!loaded && rows.length === 0 && !err && (
        <View style={{ position: 'absolute', top: top + 44, left: 0, right: 0, flexDirection: 'row', flexWrap: 'wrap', gap: GAP }} pointerEvents="none">
          {Array.from({ length: 12 }, (_, i) => <View key={i} style={{ width: tileW, height: tileH, backgroundColor: '#1d1730' }} />)}
        </View>
      )}
      {err && <Msg top={top} icon="search" title={tr('lkErrT')} sub={tr('lkErrSub')} cta={tr('lkRetry')} onPress={() => fetchFresh(modeRef.current, 'init')} />}
      {empty && !err && <EmptyFeed top={top} tr={tr} />}
      <View style={{ position: 'absolute', top: 0, left: 0, right: 0, height: top + 40, backgroundColor: '#0f081e' }} pointerEvents="none" />
      <View style={{ position: 'absolute', top, left: 0, right: 0, flexDirection: 'row', justifyContent: 'center', gap: 22 }} pointerEvents="box-none">
        {SEGS.map((k, i) => (
          <Pressable key={k} noScale onPress={() => pick(i)} accessibilityRole="tab" accessibilityState={{ selected: mode === i }}>
            <Text style={[{ fontFamily: font.s, fontSize: 15.5, color: mode === i ? '#fff' : 'rgba(255,255,255,.72)' }, shadow]}>{tr(k)}</Text>
            {mode === i && <View style={{ position: 'absolute', left: '20%', right: '20%', bottom: -7, height: 3, borderRadius: 2, backgroundColor: '#fff' }} />}
          </Pressable>
        ))}
      </View>
      <Pressable onPress={() => router.navigate('/search')} accessibilityLabel={tr('search')} style={{ position: 'absolute', top: top - 4, right: 12, width: 40, height: 40, alignItems: 'center', justifyContent: 'center' }}><Icon name="search" size={24} color="#fff" /></Pressable>

      {/* the full-screen vertical feed, opened on the tapped look */}
      {openAt != null && rows.length > 0 && (
        <View style={[StyleSheet.absoluteFill, { backgroundColor: '#0f081e' }]}>
          <Animated.View style={[{ height: itemH, overflow: 'hidden' }, listSt]}>
            <AnimatedFlashList
              ref={list}
              data={rows}
              initialScrollIndex={Math.min(openAt, rows.length - 1)}
              keyExtractor={(l: Look) => l.id}
              getItemType={() => 'look'}
              renderItem={renderItem}
              extraData={renderItem}
              snapToInterval={itemH}
              snapToAlignment="start"
              decelerationRate="fast"
              disableIntervalMomentum
              showsVerticalScrollIndicator={false}
              bounces={Platform.OS === 'ios'}
              overScrollMode="never"
              contentInsetAdjustmentBehavior="never"
              scrollEventThrottle={16}
              onScroll={onScroll}
              drawDistance={itemH}
              removeClippedSubviews
              maintainVisibleContentPosition={{ disabled: true }}
              onEndReached={loadMore}
              onEndReachedThreshold={1.5}
              viewabilityConfig={VIEWABILITY}
              onViewableItemsChanged={onViewable}
            />
          </Animated.View>
          <LinearGradient pointerEvents="none" colors={['rgba(0,0,0,.55)', 'rgba(0,0,0,0)']} style={{ position: 'absolute', top: 0, left: 0, right: 0, height: 140 }} />
          {dots.length > 0 && (
            <View pointerEvents="none" style={{ position: 'absolute', left: 8, top: itemH / 2 - 40, gap: 4, alignItems: 'center' }}>
              {dots.map((i) => <Dot key={i} i={i} sy={sy} h={itemH} />)}
            </View>
          )}
          <Pressable onPress={closeFeed} accessibilityRole="button" accessibilityLabel={tr('lkClose')} style={{ position: 'absolute', top: top - 4, left: 10, width: 44, height: 44, borderRadius: 22, backgroundColor: 'rgba(0,0,0,.35)', alignItems: 'center', justifyContent: 'center' }}>
            <Icon name="back" size={22} color="#fff" />
          </Pressable>
        </View>
      )}
    </View>
  );
}
